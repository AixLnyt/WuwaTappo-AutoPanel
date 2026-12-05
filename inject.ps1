# inject.ps1 -- inject the AUTO panel (and the observer) over CDP.
#   default : one shot (used by WuwaTappoAuto.bat 'run once')
#   -Watch  : stay resident and hidden; whenever Wuwa Tappo is running, (re)inject by itself
#   -Action : menu | install | uninstall | status | find | run  (the Chinese UI used by WuwaTappoAuto.bat)
#           (installed by WuwaTappoAuto.bat 'Install'; log in watch.log; create an empty watch.pause to pause)
param([switch]$Watch, [ValidateSet('menu','install','uninstall','status','find','run')][string]$Action = '')
$ErrorActionPreference = 'Stop'
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$log = Join-Path $dir 'log.txt'

function W($m) {
  $s = (Get-Date).ToString('HH:mm:ss.fff') + '  ' + $m
  Write-Host $s
  try { Add-Content -Path $log -Value $s } catch { }
}
function Clip($s, $n) { if ($null -eq $s) { return '' }; if ($s.Length -gt $n) { return $s.Substring(0, $n) }; return $s }

function Receive-Until($ws, $id, $ms) {
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $buf = New-Object byte[] 262144
  $task = $null
  $acc = ''
  while ($sw.ElapsedMilliseconds -lt $ms) {
    if ($null -eq $task) {
      $task = $ws.ReceiveAsync([ArraySegment[byte]]::new($buf), [Threading.CancellationToken]::None)
    }
    if (-not $task.Wait(250)) { continue }
    $res = $task.Result
    $task = $null
    $acc += [Text.Encoding]::UTF8.GetString($buf, 0, $res.Count)
    if (-not $res.EndOfMessage) { continue }
    $txt = $acc
    $acc = ''
    $o = $null
    try { $o = $txt | ConvertFrom-Json } catch { W ('  unparsable: ' + (Clip $txt 260)); continue }
    if ($null -ne $o -and $o.id -eq $id) { return $o }
  }
  return $null
}

function Send($ws, $obj) {
  $b = [Text.Encoding]::UTF8.GetBytes(($obj | ConvertTo-Json -Depth 6 -Compress))
  return $ws.SendAsync([ArraySegment[byte]]::new($b), [Net.WebSockets.WebSocketMessageType]::Text, $true, [Threading.CancellationToken]::None).Wait(8000)
}

function Eval($ws, $id, $expr, $ms, $byVal) {
  if (-not (Send $ws @{ id = $id; method = 'Runtime.evaluate'; params = @{ expression = $expr; returnByValue = $byVal } })) { return $null }
  return Receive-Until $ws $id $ms
}

function Inject($wsUrl, $js, $checkExpr = 'typeof window.__wt') {
  $c = [Net.WebSockets.ClientWebSocket]::new()
  $c.ConnectAsync([Uri]$wsUrl, [Threading.CancellationToken]::None).Wait(3000) | Out-Null
  if ($c.State -ne 'Open') { W '  connect failed'; $c.Dispose(); return $false }
  W '  connected'

  $ready = $false
  for ($i = 0; $i -lt 60; $i++) {
    $r = Eval $c 900 'document.readyState + ":" + (document.body ? document.body.children.length : -1)' 2000 $true
    if ($r -and $r.result -and $r.result.result) {
      $v = [string]$r.result.result.value
      if ($v -like 'complete:*' -and $v -notlike '*:-1') { $ready = $true; W ('  ready: ' + $v); break }
    }
    Start-Sleep -Milliseconds 400
  }
  if (-not $ready) { W '  never ready'; $c.Dispose(); return $false }

  $probe = $null
  for ($i = 0; $i -lt 5; $i++) {
    $probe = Eval $c 960 '1+1' 3000 $true
    if ($probe -and $probe.result -and ([string]$probe.result.result.value) -eq '2') { W '  probe ok'; break }
    $probe = $null
    Start-Sleep -Milliseconds 500
  }
  if (-not $probe) { W '  probe failed'; $c.Dispose(); return $false }

  [void](Eval $c 970 'window.__wtjs = ""' 3000 $false)

  $size = 1200
  $total = [Math]::Ceiling($js.Length / $size)
  W ('  chunking ' + $js.Length + ' into ' + $total)
  for ($n = 0; $n -lt $total; $n++) {
    $start = $n * $size
    $len = [Math]::Min($size, $js.Length - $start)
    $expr = 'window.__wtjs += ' + (ConvertTo-Json $js.Substring($start, $len) -Compress)
    $okc = $false
    for ($t = 1; $t -le 3; $t++) {
      $r = Eval $c (2000 + $n * 5 + $t) $expr 5000 $false
      if ($r -and $r.result) { $okc = $true; break }
      Start-Sleep -Milliseconds 300
    }
    if (-not $okc) { W ('  chunk ' + ($n + 1) + ' failed'); $c.Dispose(); return $false }
  }
  W '  chunks done'

  $run = Eval $c 3000 'eval(window.__wtjs)' 15000 $true
  if ($run) { W ('  eval resp: ' + (Clip ($run | ConvertTo-Json -Compress -Depth 6) 500)) }

  $chk = Eval $c 3100 $checkExpr 4000 $true
  if ($chk -and $chk.result -and $chk.result.result) { W ('  check: ' + [string]$chk.result.result.value) }
  $c.Dispose()
  return ($chk -and ([string]$chk.result.result.value) -eq 'object')
}

function Find-Port {
  $roots = @("$env:APPDATA\com.kuro.wuwatappo.global", "$env:LOCALAPPDATA\com.kuro.wuwatappo.global")
  $script:best = $null
  $bestT = [datetime]::MinValue
  foreach ($r in $roots) {
    if (-not (Test-Path $r)) { continue }
    Get-ChildItem -Path $r -Recurse -Filter 'DevToolsActivePort' -ErrorAction SilentlyContinue | ForEach-Object {
      if ($_.LastWriteTime -gt $bestT) { $bestT = $_.LastWriteTime; $script:best = $_.FullName }
    }
  }
  if (-not $script:best) { return $null }
  $line = Get-Content $script:best -TotalCount 1 -ErrorAction SilentlyContinue
  if ($line -match '^\d+$') { return $line }
  return $null
}

W 'ps1 started'
# 組裝：src\*.js（依檔名排序）+ src\style.css -> 單一腳本，包進同一個 IIFE
function Build-Bundle {
  $srcDir = Join-Path $dir 'src'
  if (-not (Test-Path $srcDir)) { W 'MISSING src folder'; exit 1 }
  $cssPath = Join-Path $srcDir 'style.css'
  if (-not (Test-Path $cssPath)) { W 'MISSING src\style.css'; exit 1 }
  $css = Get-Content -Raw -Encoding UTF8 $cssPath
  $css = $css.Replace('\', '\\').Replace('`', '\`').Replace('${', '\${')
  $files = @(Get-ChildItem -Path $srcDir -Filter '*.js' | Sort-Object Name)
  if ($files.Count -eq 0) { W 'NO src\*.js'; exit 1 }
  $sb = New-Object System.Text.StringBuilder
  $lc = ''
  try { $lc = Get-SavedLang } catch { }
  if ($lc) { [void]$sb.AppendLine('window.__wtLang0 = ' + [char]39 + $lc + [char]39 + ';') }
  [void]$sb.AppendLine('(function(){')
  [void]$sb.AppendLine('var CSS_TEXT = `' + $css + '`;')
  foreach ($f in $files) { [void]$sb.AppendLine((Get-Content -Raw -Encoding UTF8 $f.FullName)) }
  [void]$sb.AppendLine('})();')
  W ('built ' + $files.Count + ' modules + style.css')
  return $sb.ToString()
}

# ---- -Watch: resident mode ----------------------------------------------------------------
function Get-WtValue($wsUrl, $expr) {
  $c = [Net.WebSockets.ClientWebSocket]::new()
  try {
    $c.ConnectAsync([Uri]$wsUrl, [Threading.CancellationToken]::None).Wait(3000) | Out-Null
    if ($c.State -ne 'Open') { return $null }
    $r = Eval $c 4000 $expr 3000 $true
    if ($r -and $r.result -and $r.result.result) { return [string]$r.result.result.value }
    return $null
  } catch { return $null } finally { $c.Dispose() }
}

function Get-WatchPort {
  if ($script:pf -and (Test-Path -LiteralPath $script:pf)) {
    $l = Get-Content -LiteralPath $script:pf -TotalCount 1 -ErrorAction SilentlyContinue
    if ($l -match '^\d+$') { return $l }
  }
  $p = Find-Port
  if ($p) { $script:pf = $script:best }
  return $p
}

# ---- 選單、安裝、解除安裝、狀態、找 app、更新檢查、語言（WuwaTappoAuto.bat 以 -Action 呼叫）------------
# 為什麼放在這支 .ps1：.bat 必須是純 ASCII（cmd 會把中文讀成亂碼），所以所有介面文字都放在這個有 BOM 的檔案。
# 介面語言：繁體中文、简体中文、English；第一次執行時選，存在專案資料夾的 wuwatappo.lang（選單 [7] 可再改）。
$psExe = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$startupLnk = Join-Path ([Environment]::GetFolderPath('Startup')) 'WuwaTappoAuto.lnk'
$policyKeys = @('HKLM:\SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments',
                'HKCU:\Software\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments')
$policyArgs = '--remote-debugging-port=0 --remote-allow-origins=*'
$RepoSlug = 'AixLnyt/WuwaTappo-AutoPanel'
$langFile = Join-Path $dir 'wuwatappo.lang'
$updFile = Join-Path $dir 'update.json'
$script:Lang = ''
$script:updInfo = $null
$script:curVer = ''
$LangNames = @{ 'zh-TW' = '繁體中文'; 'zh-CN' = '简体中文'; 'en' = 'English' }

$I18N = @{
  'zh-TW' = @{
    'menu.upd' = '★ 有新版本 {0} 可下載（目前 {1}），選 [6] 開啟下載頁面'
    'menu.1a' = '  [1] 安裝（建議）   只要做一次：之後每次開 Tappo 都會自動帶出 AUTO，'
    'menu.1b' = '                     不用再點任何東西'
    'menu.2' = '  [2] 手動執行一次   現在就重啟 Tappo 並注入（不想安裝常駐程式時用）'
    'menu.3' = '  [3] 解除安裝       停止自動注入、移除開機啟動項目'
    'menu.4' = '  [4] 狀態           有沒有安裝、有沒有在執行（排錯用）'
    'menu.5' = '  [5] 找 Tappo       顯示偵測到的 WuwaTappo.exe 位置'
    'menu.6' = '  [6] 檢查更新       看看有沒有新版本'
    'menu.7' = '  [7] 語言           更改介面語言（繁體中文／简体中文／English）'
    'menu.8' = '  [8] 離開'
    'menu.prompt' = '請輸入 1-8，然後按 Enter'
    'enter' = '按 Enter 繼續'
    'need.admin' = '需要系統管理員權限：請關掉視窗，重新雙擊 WuwaTappoAuto.bat 並在 UAC 按「是」。'
    'policy.fail' = '  寫入失敗：{0}（{1}）'
    'i.1' = '[安裝 1/3] 寫入 WebView2 偵錯設定'
    'i.2' = '[安裝 2/3] 建立開機啟動項目'
    'i.3' = '[安裝 3/3] 啟動常駐程式（隱藏視窗）'
    'i.abort' = '  寫入失敗，安裝中止。'
    'i.created' = '  已建立：{0}'
    'i.shortfail' = '  建立失敗：{0}，安裝中止。'
    'i.startfail' = '  啟動失敗：{0}'
    'i.done1' = '安裝完成。之後你照常開 Wuwa Tappo、打開它的面板，AUTO 分頁會在幾秒內自己出現，不用再點任何東西。'
    'i.done2' = '偵錯埠只在 Tappo「啟動」時才會開，所以 Tappo 要重開一次才會生效。'
    'i.restartq' = '要現在重啟 Wuwa Tappo 嗎？'
    'u.stopped' = '已停止常駐程式。'
    'u.removed' = '已移除開機啟動項目。'
    'u.noentry' = '沒有開機啟動項目。'
    'u.rmfail' = '移除失敗：{0}'
    'u.policy' = 'WebView2 偵錯設定還留在登錄檔裡：只要設定在，Tappo 每次啟動都會開偵錯埠。'
    'u.needadmin' = '（要移除這個設定需要系統管理員權限，請重新雙擊 WuwaTappoAuto.bat 後再選「解除安裝」。）'
    'u.removeq' = '不再使用 AUTO 的話建議一併移除，要移除嗎？'
    'u.policyremoved' = '已移除。Tappo 重開一次後生效。'
    'r.1' = '[1/4] 檢查檔案'
    'r.missing' = '  缺少檔案：{0}（請把整個資料夾一起覆蓋）'
    'r.2' = '[2/4] 寫入 WebView2 偵錯設定'
    'r.3' = '[3/4] 找到並重啟 Tappo'
    'r.watcher' = '[4/4] 常駐程式正在執行，它會自己注入，這裡不用再做。'
    'r.4' = '[4/4] 注入：請打開 Tappo 的面板並停在「設定」頁'
    'r.fail' = '注入失敗，詳細原因看專案資料夾的 log.txt。'
    'r.done' = '完成。'
    'rs.invalid' = '  記住的路徑已失效（{0}），改用偵測到的位置。'
    'rs.found' = '  找到 Tappo：{0}（{1}）'
    'rs.notfound' = '  自動偵測找不到 WuwaTappo.exe。'
    'rs.drag' = '  請把 WuwaTappo.exe 拖進這個視窗（或貼上完整路徑），然後按 Enter：'
    'rs.badtyped' = '  這不是有效的 WuwaTappo.exe：{0}（檔名必須是 WuwaTappo.exe）'
    'rs.abort' = '  無法啟動 Tappo。可以先選「找 Tappo」看偵測結果。'
    'rs.remembered' = '  已記住位置（刪除 wuwatappo.path 可重設）。'
    'rs.restarting' = '  關閉舊的 Tappo、重新啟動（約 20 秒）…'
    'rs.died' = '  Tappo 啟動後就結束了，清掉 WebView2 殘留後再試一次。'
    'f.title' = '== 尋找 WuwaTappo.exe =='
    'f.has' = '有'
    'f.none' = '無'
    'f.use' = '會使用：{0}（來源：{1}）'
    'f.notfound' = '找不到。請把 WuwaTappo.exe 的完整路徑寫進專案資料夾的 wuwatappo.path（第一行），或選「手動執行一次」依提示指定。'
    'src.saved' = '先前記住的位置（wuwatappo.path）'
    'src.running' = '正在執行的程式'
    'src.uninstall.loc' = '解除安裝資訊（安裝位置）'
    'src.uninstall.icon' = '解除安裝資訊（圖示）'
    'src.uninstall.folder' = '解除安裝資訊（解除安裝程式所在資料夾）'
    'src.reg' = '安裝程式的登錄值'
    'src.apppaths' = 'App Paths 登錄值'
    'src.shortcut' = '捷徑'
    'src.common' = '常見資料夾'
    's.title' = '== WuwaTappo AUTO 狀態 =='
    's.startup' = '開機啟動項目：{0}'
    's.startup.yes' = '有  {0}'
    's.startup.no' = '沒有（尚未安裝自動注入）'
    's.watcher' = '常駐程式：{0}'
    's.watcher.run' = '執行中（pid {0}）'
    's.watcher.no' = '沒有在執行'
    's.policy' = '偵錯設定 {0}：{1}'
    's.none' = '（沒有）'
    's.tappo' = 'Tappo：{0}'
    's.running' = '執行中'
    's.notrunning' = '沒有在執行'
    's.paused' = '已暫停：{0}'
    's.paused.yes' = '是（有 watch.pause，目前不會注入）'
    's.no' = '否'
    's.noobs' = '不裝觀察器：{0}'
    's.noobs.yes' = '是（有 watch.noobserver）'
    's.lang' = '語言：{0}'
    's.upd' = '更新檢查：{0}'
    's.upd.new' = '有新版本 {0}（目前 {1}）'
    's.upd.cur' = '目前已是最新（{0}）'
    's.upd.off' = '已關閉（有 watch.noupdate）'
    's.upd.unknown' = '尚未檢查'
    's.logtitle' = '--- watch.log 最後幾行 ---'
    's.nolog' = '（還沒有 watch.log）'
    'up.checking' = '正在檢查更新…'
    'up.new' = '有新版本：{0}（目前 {1}）'
    'up.latest' = '目前已是最新版本（{0}）。'
    'up.fail' = '無法連到 GitHub，稍後再試（或直接到 {0} 查看）。'
    'up.openq' = '要開啟下載頁面嗎？'
    'up.off' = '更新檢查已關閉（專案資料夾有 watch.noupdate）。刪除這個檔案就會重新啟用。'
    'up.note' = '（只會連到 api.github.com／raw.githubusercontent.com 讀取最新版本號，不會傳送任何資料；放一個空檔 watch.noupdate 可關閉。）'
    'l.saved' = '已設定為：{0}'
    'l.note' = '（AUTO 面板預設會跟著 Tappo 的語言，也可以在面板裡手動選。）'
    'l.default' = '直接按 Enter 使用 [{0}]'
    'l.pick' = '請輸入 1-3'
    'm.done' = '按 Enter 回到選單'
  }
  'zh-CN' = @{
    'menu.upd' = '★ 有新版本 {0} 可下载（当前 {1}），选 [6] 打开下载页面'
    'menu.1a' = '  [1] 安装（推荐）   只需做一次：之后每次打开 Tappo 都会自动带出 AUTO，'
    'menu.1b' = '                     不用再点任何东西'
    'menu.2' = '  [2] 手动运行一次   现在就重启 Tappo 并注入（不想安装常驻程序时用）'
    'menu.3' = '  [3] 卸载           停止自动注入、移除开机启动项'
    'menu.4' = '  [4] 状态           有没有安装、有没有在运行（排错用）'
    'menu.5' = '  [5] 查找 Tappo     显示检测到的 WuwaTappo.exe 位置'
    'menu.6' = '  [6] 检查更新       看看有没有新版本'
    'menu.7' = '  [7] 语言           更改界面语言（繁體中文／简体中文／English）'
    'menu.8' = '  [8] 退出'
    'menu.prompt' = '请输入 1-8，然后按 Enter'
    'enter' = '按 Enter 继续'
    'need.admin' = '需要管理员权限：请关闭窗口，重新双击 WuwaTappoAuto.bat，并在 UAC 提示中点“是”。'
    'policy.fail' = '  写入失败：{0}（{1}）'
    'i.1' = '[安装 1/3] 写入 WebView2 调试设置'
    'i.2' = '[安装 2/3] 创建开机启动项'
    'i.3' = '[安装 3/3] 启动常驻程序（隐藏窗口）'
    'i.abort' = '  写入失败，安装中止。'
    'i.created' = '  已创建：{0}'
    'i.shortfail' = '  创建失败：{0}，安装中止。'
    'i.startfail' = '  启动失败：{0}'
    'i.done1' = '安装完成。之后你照常打开 Wuwa Tappo 和它的面板，AUTO 标签页会在几秒内自己出现，不用再点任何东西。'
    'i.done2' = '调试端口只在 Tappo“启动”时才会打开，所以 Tappo 需要重启一次才会生效。'
    'i.restartq' = '要现在重启 Wuwa Tappo 吗？'
    'u.stopped' = '已停止常驻程序。'
    'u.removed' = '已移除开机启动项。'
    'u.noentry' = '没有开机启动项。'
    'u.rmfail' = '移除失败：{0}'
    'u.policy' = 'WebView2 调试设置还留在注册表里：只要设置还在，Tappo 每次启动都会打开调试端口。'
    'u.needadmin' = '（移除这个设置需要管理员权限，请重新双击 WuwaTappoAuto.bat 后再选“卸载”。）'
    'u.removeq' = '不再使用 AUTO 的话建议一并移除，要移除吗？'
    'u.policyremoved' = '已移除。Tappo 重启一次后生效。'
    'r.1' = '[1/4] 检查文件'
    'r.missing' = '  缺少文件：{0}（请把整个文件夹一起覆盖）'
    'r.2' = '[2/4] 写入 WebView2 调试设置'
    'r.3' = '[3/4] 找到并重启 Tappo'
    'r.watcher' = '[4/4] 常驻程序正在运行，它会自己注入，这里不用再做。'
    'r.4' = '[4/4] 注入：请打开 Tappo 的面板并停在“设置”页'
    'r.fail' = '注入失败，详细原因见项目文件夹里的 log.txt。'
    'r.done' = '完成。'
    'rs.invalid' = '  记住的路径已失效（{0}），改用检测到的位置。'
    'rs.found' = '  找到 Tappo：{0}（{1}）'
    'rs.notfound' = '  自动检测找不到 WuwaTappo.exe。'
    'rs.drag' = '  请把 WuwaTappo.exe 拖进这个窗口（或粘贴完整路径），然后按 Enter：'
    'rs.badtyped' = '  这不是有效的 WuwaTappo.exe：{0}（文件名必须是 WuwaTappo.exe）'
    'rs.abort' = '  无法启动 Tappo。可以先选“查找 Tappo”查看检测结果。'
    'rs.remembered' = '  已记住位置（删除 wuwatappo.path 可重置）。'
    'rs.restarting' = '  关闭旧的 Tappo、重新启动（约 20 秒）…'
    'rs.died' = '  Tappo 启动后就退出了，清掉 WebView2 残留后再试一次。'
    'f.title' = '== 查找 WuwaTappo.exe =='
    'f.has' = '有'
    'f.none' = '无'
    'f.use' = '将使用：{0}（来源：{1}）'
    'f.notfound' = '找不到。请把 WuwaTappo.exe 的完整路径写进项目文件夹里的 wuwatappo.path（第一行），或选“手动运行一次”按提示指定。'
    'src.saved' = '之前记住的位置（wuwatappo.path）'
    'src.running' = '正在运行的程序'
    'src.uninstall.loc' = '卸载信息（安装位置）'
    'src.uninstall.icon' = '卸载信息（图标）'
    'src.uninstall.folder' = '卸载信息（卸载程序所在文件夹）'
    'src.reg' = '安装程序的注册表值'
    'src.apppaths' = 'App Paths 注册表值'
    'src.shortcut' = '快捷方式'
    'src.common' = '常见文件夹'
    's.title' = '== WuwaTappo AUTO 状态 =='
    's.startup' = '开机启动项：{0}'
    's.startup.yes' = '有  {0}'
    's.startup.no' = '没有（尚未安装自动注入）'
    's.watcher' = '常驻程序：{0}'
    's.watcher.run' = '运行中（pid {0}）'
    's.watcher.no' = '没有在运行'
    's.policy' = '调试设置 {0}：{1}'
    's.none' = '（没有）'
    's.tappo' = 'Tappo：{0}'
    's.running' = '运行中'
    's.notrunning' = '没有在运行'
    's.paused' = '已暂停：{0}'
    's.paused.yes' = '是（有 watch.pause，目前不会注入）'
    's.no' = '否'
    's.noobs' = '不装观察器：{0}'
    's.noobs.yes' = '是（有 watch.noobserver）'
    's.lang' = '语言：{0}'
    's.upd' = '更新检查：{0}'
    's.upd.new' = '有新版本 {0}（当前 {1}）'
    's.upd.cur' = '当前已是最新（{0}）'
    's.upd.off' = '已关闭（有 watch.noupdate）'
    's.upd.unknown' = '尚未检查'
    's.logtitle' = '--- watch.log 最后几行 ---'
    's.nolog' = '（还没有 watch.log）'
    'up.checking' = '正在检查更新…'
    'up.new' = '有新版本：{0}（当前 {1}）'
    'up.latest' = '当前已是最新版本（{0}）。'
    'up.fail' = '无法连接 GitHub，请稍后再试（或直接到 {0} 查看）。'
    'up.openq' = '要打开下载页面吗？'
    'up.off' = '更新检查已关闭（项目文件夹里有 watch.noupdate）。删除这个文件即可重新启用。'
    'up.note' = '（只会连接 api.github.com／raw.githubusercontent.com 读取最新版本号，不会发送任何数据；放一个空文件 watch.noupdate 可关闭。）'
    'l.saved' = '已设置为：{0}'
    'l.note' = '（AUTO 面板默认跟随 Tappo 的语言，也可以在面板里手动选择。）'
    'l.default' = '直接按 Enter 使用 [{0}]'
    'l.pick' = '请输入 1-3'
    'm.done' = '按 Enter 返回菜单'
  }
  'en' = @{
    'menu.upd' = '* New version {0} is available (you have {1}) - choose [6] to open the download page'
    'menu.1a' = '  [1] Install (recommended)   Do it once: AUTO then shows up every time Tappo starts,'
    'menu.1b' = '                      nothing to click ever again'
    'menu.2' = '  [2] Run once   Restart Tappo now and inject (when you do not want the resident helper)'
    'menu.3' = '  [3] Uninstall   Stop the auto-inject and remove the startup entry'
    'menu.4' = '  [4] Status   Installed? Running? (for troubleshooting)'
    'menu.5' = '  [5] Find Tappo   Show where WuwaTappo.exe was found'
    'menu.6' = '  [6] Check for updates   See whether a new version exists'
    'menu.7' = '  [7] Language   Change the interface language (繁體中文 / 简体中文 / English)'
    'menu.8' = '  [8] Quit'
    'menu.prompt' = 'Enter 1-8, then press Enter'
    'enter' = 'Press Enter to continue'
    'need.admin' = 'Administrator rights are required: close this window, double-click WuwaTappoAuto.bat again and answer Yes to the UAC prompt.'
    'policy.fail' = '  Write failed: {0} ({1})'
    'i.1' = '[Install 1/3] Writing the WebView2 debug setting'
    'i.2' = '[Install 2/3] Creating the startup entry'
    'i.3' = '[Install 3/3] Starting the resident helper (hidden window)'
    'i.abort' = '  Write failed, installation aborted.'
    'i.created' = '  Created: {0}'
    'i.shortfail' = '  Could not create it: {0}. Installation aborted.'
    'i.startfail' = '  Could not start it: {0}'
    'i.done1' = 'Installed. From now on just open Wuwa Tappo and its panel as usual; the AUTO tab appears by itself within a few seconds. Nothing to click.'
    'i.done2' = 'The debug port only opens when Tappo STARTS, so Tappo has to be restarted once for this to take effect.'
    'i.restartq' = 'Restart Wuwa Tappo now?'
    'u.stopped' = 'The resident helper was stopped.'
    'u.removed' = 'The startup entry was removed.'
    'u.noentry' = 'There is no startup entry.'
    'u.rmfail' = 'Could not remove it: {0}'
    'u.policy' = 'The WebView2 debug setting is still in the registry: as long as it exists, Tappo opens a debug port every time it starts.'
    'u.needadmin' = '(Removing this setting needs administrator rights: double-click WuwaTappoAuto.bat again and choose Uninstall.)'
    'u.removeq' = 'If you no longer use AUTO it is best to remove it too. Remove it?'
    'u.policyremoved' = 'Removed. It takes effect after Tappo is restarted once.'
    'r.1' = '[1/4] Checking files'
    'r.missing' = '  Missing file: {0} (overwrite the whole folder)'
    'r.2' = '[2/4] Writing the WebView2 debug setting'
    'r.3' = '[3/4] Finding and restarting Tappo'
    'r.watcher' = '[4/4] The resident helper is running and will inject by itself; nothing more to do here.'
    'r.4' = '[4/4] Injecting: open the Tappo panel and stay on the Settings page'
    'r.fail' = 'Injection failed; see log.txt in the project folder for details.'
    'r.done' = 'Done.'
    'rs.invalid' = '  The remembered path is no longer valid ({0}); using the detected one.'
    'rs.found' = '  Found Tappo: {0} ({1})'
    'rs.notfound' = '  WuwaTappo.exe was not found automatically.'
    'rs.drag' = '  Drag WuwaTappo.exe into this window (or paste the full path), then press Enter:'
    'rs.badtyped' = '  Not a valid WuwaTappo.exe: {0} (the file must be named WuwaTappo.exe)'
    'rs.abort' = '  Cannot start Tappo. Choose "Find Tappo" to see what was detected.'
    'rs.remembered' = '  Location remembered (delete wuwatappo.path to reset).'
    'rs.restarting' = '  Closing the old Tappo and starting it again (about 20 seconds)...'
    'rs.died' = '  Tappo exited right after starting; clearing WebView2 leftovers and trying once more.'
    'f.title' = '== Looking for WuwaTappo.exe =='
    'f.has' = 'found'
    'f.none' = 'none '
    'f.use' = 'Will use: {0}  (source: {1})'
    'f.notfound' = 'Not found. Put the full path of WuwaTappo.exe on the first line of wuwatappo.path (in the project folder), or choose "Run once" and follow the prompt.'
    'src.saved' = 'remembered location (wuwatappo.path)'
    'src.running' = 'running process'
    'src.uninstall.loc' = 'uninstall info (install location)'
    'src.uninstall.icon' = 'uninstall info (icon)'
    'src.uninstall.folder' = 'uninstall info (uninstaller folder)'
    'src.reg' = 'installer registry value'
    'src.apppaths' = 'App Paths registry value'
    'src.shortcut' = 'shortcut'
    'src.common' = 'common folder'
    's.title' = '== WuwaTappo AUTO status =='
    's.startup' = 'Startup entry: {0}'
    's.startup.yes' = 'yes  {0}'
    's.startup.no' = 'no (auto-inject is not installed)'
    's.watcher' = 'Resident helper: {0}'
    's.watcher.run' = 'running (pid {0})'
    's.watcher.no' = 'NOT running'
    's.policy' = 'Debug setting {0}: {1}'
    's.none' = '(none)'
    's.tappo' = 'Tappo: {0}'
    's.running' = 'running'
    's.notrunning' = 'not running'
    's.paused' = 'Paused: {0}'
    's.paused.yes' = 'YES (watch.pause exists, nothing is injected)'
    's.no' = 'no'
    's.noobs' = 'No observer: {0}'
    's.noobs.yes' = 'yes (watch.noobserver exists)'
    's.lang' = 'Language: {0}'
    's.upd' = 'Update check: {0}'
    's.upd.new' = 'new version {0} (you have {1})'
    's.upd.cur' = 'up to date ({0})'
    's.upd.off' = 'disabled (watch.noupdate exists)'
    's.upd.unknown' = 'not checked yet'
    's.logtitle' = '--- last lines of watch.log ---'
    's.nolog' = '(no watch.log yet)'
    'up.checking' = 'Checking for updates...'
    'up.new' = 'New version: {0} (you have {1})'
    'up.latest' = 'You are up to date ({0}).'
    'up.fail' = 'Could not reach GitHub; try again later (or look at {0}).'
    'up.openq' = 'Open the download page?'
    'up.off' = 'Update checking is disabled (watch.noupdate exists in the project folder). Delete that file to enable it again.'
    'up.note' = '(It only contacts api.github.com / raw.githubusercontent.com to read the latest version number and sends no data; create an empty watch.noupdate to turn it off.)'
    'l.saved' = 'Language set to: {0}'
    'l.note' = '(The AUTO panel follows the language of Tappo by default; you can also choose it inside the panel.)'
    'l.default' = 'Press Enter alone to use [{0}]'
    'l.pick' = 'Enter 1-3'
    'm.done' = 'Press Enter to return to the menu'
  }
}

function Tl([string]$lang, [string]$k, [object[]]$fa = @()) {
  $s = $null
  if ($I18N.ContainsKey($lang) -and $I18N[$lang].ContainsKey($k)) { $s = $I18N[$lang][$k] }
  elseif ($I18N['en'].ContainsKey($k)) { $s = $I18N['en'][$k] }
  else { $s = $k }
  if ($fa.Count -gt 0) { try { return [string]::Format($s, $fa) } catch { return $s } }
  return $s
}
function T([string]$k) { return (Tl $script:Lang $k $args) }

function Get-SavedLang {
  try {
    if (Test-Path -LiteralPath $langFile) {
      $l = ([string](Get-Content -LiteralPath $langFile -Encoding UTF8 -ErrorAction Stop | Select-Object -First 1)).Trim()
      if (@('zh-TW', 'zh-CN', 'en') -contains $l) { return $l }
    }
  } catch { }
  return ''
}
function Get-DefaultLang {
  $n = ''
  try { $n = [Globalization.CultureInfo]::CurrentUICulture.Name } catch { }
  if ($n -match '^zh') { if ($n -match 'TW|HK|MO|Hant') { return 'zh-TW' } else { return 'zh-CN' } }
  return 'en'
}
function Select-Language {
  $codes = @('zh-TW', 'zh-CN', 'en')
  $def = Get-DefaultLang
  $defIdx = [Array]::IndexOf($codes, $def) + 1
  Write-Host ''
  Write-Host 'Language / 語言 / 语言'
  Write-Host '  [1] 繁體中文'
  Write-Host '  [2] 简体中文'
  Write-Host '  [3] English'
  Write-Host (Tl $def 'l.default' @($defIdx))
  while ($true) {
    $c = ''
    try { $c = ([string](Read-Host 'Select / 請選擇 / 请选择 (1-3)')).Trim() } catch { $c = [string]$defIdx }
    if (-not $c) { $c = [string]$defIdx }
    if ($c -match '^[1-3]$') {
      $script:Lang = $codes[[int]$c - 1]
      try { [IO.File]::WriteAllText($langFile, $script:Lang + "`r`n", (New-Object Text.UTF8Encoding $false)) } catch { }
      Write-Host (T 'l.saved' $LangNames[$script:Lang])
      Write-Host (T 'l.note')
      return
    }
    Write-Host (Tl $def 'l.pick')
  }
}

function Say([string]$msg, [string]$en = '') {
  Write-Host $msg
  if ($en) { try { Add-Content -Path $log -Value ((Get-Date).ToString('HH:mm:ss.fff') + '  ' + $en) } catch { } }
}
function Wait-Enter { try { [void](Read-Host (T 'enter')) } catch { } }
function Confirm-YesNo([string]$q) {
  $a = ''
  try { $a = [string](Read-Host ($q + ' (Y/N)')) } catch { }
  return ($a.Trim() -match '^(y|yes|是|好)$')
}

function Test-IsAdmin {
  try { return ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator) }
  catch { return $false }
}

function Remove-WtPolicy {
  foreach ($k in $policyKeys) {
    try { Remove-ItemProperty -LiteralPath $k -Name 'WuwaTappo.exe' -ErrorAction SilentlyContinue } catch { }
  }
}

function Test-WuwaExe([string]$p) {
  if ([string]::IsNullOrWhiteSpace($p)) { return $false }
  try {
    if (-not (Test-Path -LiteralPath $p -PathType Leaf)) { return $false }
    return ((Split-Path -Leaf $p) -ieq 'WuwaTappo.exe')
  } catch { return $false }
}

function New-WuwaCand([string]$src, [string]$p) {
  return [pscustomobject]@{ Source = $src; Path = $p.Trim().Trim('"') }
}

function Get-WuwaCandidates([string]$Override) {
  $out = @()
  if ($Override) { $out += New-WuwaCand 'wuwatappo.path' $Override }
  # 1. 正在執行的程式
  try {
    foreach ($p in @(Get-CimInstance -ClassName Win32_Process -Filter "Name='WuwaTappo.exe'" -ErrorAction Stop)) {
      if ($p.ExecutablePath) { $out += New-WuwaCand 'running process' ([string]$p.ExecutablePath) }
    }
  } catch { }
  # 2. 解除安裝資訊
  $uk = @('HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall',
          'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall',
          'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall')
  foreach ($r in $uk) {
    try {
      foreach ($k in @(Get-ChildItem -Path $r -ErrorAction Stop)) {
        $pr = $null
        try { $pr = Get-ItemProperty -LiteralPath $k.PSPath -ErrorAction Stop } catch { continue }
        if (([string]$pr.DisplayName -notmatch 'Wuwa\s*Tappo') -and ($k.PSChildName -notmatch 'Wuwa\s*Tappo')) { continue }
        $loc = [string]$pr.InstallLocation
        if ($loc) { $out += New-WuwaCand 'uninstall info (InstallLocation)' (Join-Path $loc.Trim().Trim('"') 'WuwaTappo.exe') }
        $ico = [string]$pr.DisplayIcon
        if ($ico) { $out += New-WuwaCand 'uninstall info (DisplayIcon)' ($ico -replace ',\s*-?\d+\s*$', '') }
        $un = [string]$pr.UninstallString
        if ($un) {
          $m = [regex]::Match($un, '^\s*"?([^"]+?\.exe)')
          if ($m.Success) { $out += New-WuwaCand 'uninstall info (UninstallString folder)' (Join-Path (Split-Path -Parent $m.Groups[1].Value) 'WuwaTappo.exe') }
        }
      }
    } catch { }
  }
  # 3. 安裝程式留下的登錄值（預設值就是安裝資料夾）
  foreach ($r in @('HKCU:\SOFTWARE', 'HKLM:\SOFTWARE', 'HKLM:\SOFTWARE\WOW6432Node')) {
    try {
      foreach ($k in @(Get-ChildItem -Path $r -Recurse -Depth 1 -ErrorAction SilentlyContinue)) {
        if ($k.PSChildName -notmatch 'Wuwa\s*Tappo') { continue }
        try {
          $v = [string]$k.GetValue('')
          if ($v) { $out += New-WuwaCand 'install registry value' (Join-Path $v.Trim().Trim('"') 'WuwaTappo.exe') }
        } catch { }
      }
    } catch { }
  }
  # 4. App Paths
  foreach ($ap in @('HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\WuwaTappo.exe',
                    'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\WuwaTappo.exe')) {
    try {
      $v = [string](Get-Item -LiteralPath $ap -ErrorAction Stop).GetValue('')
      if ($v) { $out += New-WuwaCand 'App Paths' $v }
    } catch { }
  }
  # 5. 開始功能表與桌面的捷徑
  try {
    $sh = New-Object -ComObject WScript.Shell
    $dirs = @("$env:ProgramData\Microsoft\Windows\Start Menu\Programs",
              "$env:APPDATA\Microsoft\Windows\Start Menu\Programs",
              [Environment]::GetFolderPath('Desktop'),
              [Environment]::GetFolderPath('CommonDesktopDirectory'))
    foreach ($d in $dirs) {
      if ((-not $d) -or (-not (Test-Path -LiteralPath $d))) { continue }
      $lnks = @(Get-ChildItem -LiteralPath $d -Filter '*.lnk' -Recurse -ErrorAction SilentlyContinue |
                Where-Object { ($_.Name -match 'Wuwa\s*Tappo') -or ($_.DirectoryName -match 'Wuwa\s*Tappo') })
      foreach ($f in $lnks) {
        try {
          $t = [string]$sh.CreateShortcut($f.FullName).TargetPath
          if ($t) { $out += New-WuwaCand 'shortcut' $t }
        } catch { }
      }
    }
  } catch { }
  # 6. 每個固定磁碟機上的常見位置（只查固定磁碟機，不碰網路與卸除式磁碟）
  $names = @('WuwaTappoGlobal', 'WuwaTappo', 'Wuwa Tappo', 'Wuwa Tappo Global')
  $bases = @()
  try {
    foreach ($dr in [System.IO.DriveInfo]::GetDrives()) {
      if (($dr.DriveType -ne 'Fixed') -or (-not $dr.IsReady)) { continue }
      $rt = $dr.RootDirectory.FullName
      $bases += $rt
      foreach ($sub in @('Program Files', 'Program Files (x86)', 'Games', 'Game', 'Apps', 'Software')) { $bases += (Join-Path $rt $sub) }
    }
  } catch { }
  $bases += @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:ProgramW6432)
  if ($env:LOCALAPPDATA) { $bases += (Join-Path $env:LOCALAPPDATA 'Programs') }
  foreach ($b in @($bases | Where-Object { $_ } | Select-Object -Unique)) {
    foreach ($n in $names) { $out += New-WuwaCand 'common folder' (Join-Path (Join-Path $b $n) 'WuwaTappo.exe') }
  }
  return $out
}

function Find-WuwaTappoExe([string]$Override) {
  $seen = @{}
  foreach ($c in @(Get-WuwaCandidates $Override)) {
    $key = $c.Path.ToLowerInvariant()
    if ($seen.ContainsKey($key)) { continue }
    $seen[$key] = 1
    if (Test-WuwaExe $c.Path) { return $c }
  }
  return $null
}

function Get-SavedAppPath {
  $f = Join-Path $dir 'wuwatappo.path'
  try {
    if (Test-Path -LiteralPath $f) {
      return ([string](Get-Content -LiteralPath $f -Encoding UTF8 -ErrorAction Stop | Where-Object { $_.Trim() } | Select-Object -First 1)).Trim().Trim('"')
    }
  } catch { }
  return ''
}

function Get-Watchers {
  $r = @()
  try {
    foreach ($p in @(Get-CimInstance -ClassName Win32_Process -Filter "Name='powershell.exe'" -ErrorAction Stop)) {
      $cl = [string]$p.CommandLine
      if (($p.ProcessId -ne $PID) -and ($cl -match 'inject\.ps1') -and ($cl -match '-Watch')) { $r += $p }
    }
  } catch { }
  return $r
}

function Stop-Watchers {
  foreach ($p in @(Get-Watchers)) { try { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue } catch { } }
}

function Set-WtPolicy {
  $ok = $false
  foreach ($k in $policyKeys) {
    try {
      if (-not (Test-Path -LiteralPath $k)) { New-Item -Path $k -Force | Out-Null }
      Set-ItemProperty -LiteralPath $k -Name 'WuwaTappo.exe' -Value $policyArgs -Type String -ErrorAction Stop
      if ($k -like 'HKLM*') { $ok = $true }
    } catch { Say (T 'policy.fail' $k $_.Exception.Message) ('policy write failed: ' + $k) }
  }
  return $ok
}

function Get-SourceName([string]$s) {
  $m = @{
    'wuwatappo.path' = 'src.saved'; 'running process' = 'src.running'
    'uninstall info (InstallLocation)' = 'src.uninstall.loc'; 'uninstall info (DisplayIcon)' = 'src.uninstall.icon'
    'uninstall info (UninstallString folder)' = 'src.uninstall.folder'; 'install registry value' = 'src.reg'
    'App Paths' = 'src.apppaths'; 'shortcut' = 'src.shortcut'; 'common folder' = 'src.common'
  }
  if ($m.ContainsKey($s)) { return (T $m[$s]) }
  return $s
}

# ---- 更新檢查（只讀 GitHub 上的最新版本號；放一個空檔 watch.noupdate 可關閉）----
function Get-AutoVersion {
  try {
    $m = [regex]::Match((Get-Content -Raw -Encoding UTF8 (Join-Path $dir 'src\00-config.js')), "var V = '([^']+)'")
    if ($m.Success) { return $m.Groups[1].Value }
  } catch { }
  return ''
}
function Compare-Newer([string]$a, [string]$b) {
  try { return ([version]($a.TrimStart('v', 'V'))) -gt ([version]($b.TrimStart('v', 'V'))) } catch { return $false }
}
function Read-UpdateCache {
  try { if (Test-Path -LiteralPath $updFile) { return (Get-Content -Raw -Encoding UTF8 -LiteralPath $updFile | ConvertFrom-Json) } } catch { }
  return $null
}
function Get-LatestOnline([int]$timeout) {
  try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch { }
  $h = @{ 'User-Agent' = 'WuwaTappoAuto-UpdateCheck'; 'Accept' = 'application/vnd.github+json' }
  try {
    $r = Invoke-RestMethod -Uri ('https://api.github.com/repos/' + $RepoSlug + '/releases/latest') -Headers $h -TimeoutSec $timeout -ErrorAction Stop
    if ($r.tag_name) { return [pscustomobject]@{ Version = ([string]$r.tag_name).TrimStart('v', 'V'); Url = [string]$r.html_url } }
  } catch { }
  foreach ($br in @('main', 'master')) {
    try {
      $raw = Invoke-WebRequest -Uri ('https://raw.githubusercontent.com/' + $RepoSlug + '/' + $br + '/src/00-config.js') -Headers $h -TimeoutSec $timeout -UseBasicParsing -ErrorAction Stop
      $m = [regex]::Match([string]$raw.Content, "var V = '([0-9][0-9.]*)'")
      if ($m.Success) { return [pscustomobject]@{ Version = $m.Groups[1].Value; Url = ('https://github.com/' + $RepoSlug) } }
    } catch { }
  }
  return $null
}
# 12 小時內用快取；連不上網時也會寫入「已檢查」，避免每次開選單都等逾時
function Get-UpdateInfo([bool]$force, [int]$timeout) {
  if (Test-Path -LiteralPath (Join-Path $dir 'watch.noupdate')) { return $null }
  $c = Read-UpdateCache
  $now = Get-Date
  $fresh = $false
  if ($c -and $c.checked) { try { $fresh = ((($now - [datetime]$c.checked).TotalHours) -lt 12) } catch { } }
  if ($c -and (-not $force) -and $fresh) { return $c }
  $r = Get-LatestOnline $timeout
  $o = $null
  if ($r) { $o = [pscustomobject]@{ checked = $now.ToString('o'); latest = [string]$r.Version; url = [string]$r.Url } }
  else {
    $o = [pscustomobject]@{ checked = $now.ToString('o'); latest = $(if ($c) { [string]$c.latest } else { '' }); url = $(if ($c) { [string]$c.url } else { 'https://github.com/' + $RepoSlug }) }
  }
  try { $o | ConvertTo-Json | Set-Content -LiteralPath $updFile -Encoding UTF8 } catch { }
  return $o
}
# 把新版本資訊交給面板（面板的 render() 讀 window.__wtUpd 顯示提示）
function Set-PanelUpdate($wsUrl) {
  $i = $script:updInfo
  if ((-not $i) -or (-not $i.latest)) { return }
  if (-not (Compare-Newer ([string]$i.latest) $script:curVer)) { return }
  $json = (@{ v = [string]$i.latest; url = [string]$i.url } | ConvertTo-Json -Compress)
  [void](Get-WtValue $wsUrl ('window.__wtUpd=' + $json + ';1'))
}

function Invoke-CheckUpdate {
  if (Test-Path -LiteralPath (Join-Path $dir 'watch.noupdate')) { Write-Host (T 'up.off'); return }
  Write-Host (T 'up.checking')
  $cur = Get-AutoVersion
  $info = Get-UpdateInfo $true 8
  if ((-not $info) -or (-not $info.latest)) { Write-Host (T 'up.fail' ('https://github.com/' + $RepoSlug)); return }
  $script:updInfo = $info
  if (Compare-Newer ([string]$info.latest) $cur) {
    Write-Host (T 'up.new' $info.latest $cur)
    Write-Host ([string]$info.url)
    if (Confirm-YesNo (T 'up.openq')) { try { Start-Process ([string]$info.url) } catch { } }
  } else { Write-Host (T 'up.latest' $cur) }
  Write-Host (T 'up.note')
}

function Invoke-Find {
  Write-Host (T 'f.title')
  $saved = Get-SavedAppPath
  $seen = @{}
  foreach ($c in @(Get-WuwaCandidates $saved)) {
    $key = $c.Path.ToLowerInvariant()
    if ($seen.ContainsKey($key)) { continue }
    $seen[$key] = 1
    $ok = Test-WuwaExe $c.Path
    if ($ok -or ($c.Source -ne 'common folder')) { Write-Host ('  [' + $(if ($ok) { T 'f.has' } else { T 'f.none' }) + '] ' + (Get-SourceName $c.Source) + '  ' + $c.Path) }
  }
  $f = Find-WuwaTappoExe $saved
  Write-Host ''
  if ($f) { Write-Host (T 'f.use' $f.Path (Get-SourceName $f.Source)) }
  else { Write-Host (T 'f.notfound') }
}

# 找到 WuwaTappo.exe、關掉舊的、重新啟動。成功回傳 $true
function Restart-Tappo {
  $saved = Get-SavedAppPath
  $exe = $null
  $found = Find-WuwaTappoExe $saved
  if ($found) {
    $exe = $found.Path
    if ($saved -and ($found.Source -ne 'wuwatappo.path')) { Say (T 'rs.invalid' $saved) 'saved path invalid, using detected' }
    Say (T 'rs.found' $exe (Get-SourceName $found.Source)) ('app found: ' + $exe + '  [' + $found.Source + ']')
  } else {
    Say (T 'rs.notfound') 'WuwaTappo.exe not found by auto-detect'
    Write-Host (T 'rs.drag')
    $typed = ''
    try { $typed = [string](Read-Host) } catch { }
    $typed = $typed.Trim().Trim('"')
    if (Test-WuwaExe $typed) { $exe = $typed }
    elseif ($typed) { Say (T 'rs.badtyped' $typed) ('invalid path typed: ' + $typed) }
  }
  if (-not $exe) { Say (T 'rs.abort') 'no exe, abort'; return $false }
  if ($exe -ne $saved) {
    try { [IO.File]::WriteAllText((Join-Path $dir 'wuwatappo.path'), $exe + "`r`n", (New-Object Text.UTF8Encoding $false)); Say (T 'rs.remembered') 'remembered in wuwatappo.path' } catch { }
  }
  Say (T 'rs.restarting')
  Get-Process -Name 'WuwaTappo' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 4
  $wd = Split-Path -Parent $exe
  Start-Process -FilePath $exe -WorkingDirectory $wd
  Start-Sleep -Seconds 12
  if (-not (Get-Process -Name 'WuwaTappo' -ErrorAction SilentlyContinue)) {
    Say (T 'rs.died') 'app died - retrying after clearing webview leftovers'
    Get-Process -Name 'msedgewebview2' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 3
    Start-Process -FilePath $exe -WorkingDirectory $wd
    Start-Sleep -Seconds 12
  }
  return $true
}

function Invoke-Status {
  Write-Host (T 's.title')
  Write-Host (T 's.startup' $(if (Test-Path -LiteralPath $startupLnk) { T 's.startup.yes' $startupLnk } else { T 's.startup.no' }))
  $w = @(Get-Watchers)
  Write-Host (T 's.watcher' $(if ($w.Count -gt 0) { T 's.watcher.run' (($w | ForEach-Object { $_.ProcessId }) -join ',') } else { T 's.watcher.no' }))
  foreach ($k in $policyKeys) {
    $v = $null
    try { $v = (Get-ItemProperty -Path $k -Name 'WuwaTappo.exe' -ErrorAction Stop).'WuwaTappo.exe' } catch { }
    Write-Host (T 's.policy' $k.Substring(0, 4) $(if ($v) { $v } else { T 's.none' }))
  }
  Write-Host (T 's.tappo' $(if (Get-Process -Name 'WuwaTappo' -ErrorAction SilentlyContinue) { T 's.running' } else { T 's.notrunning' }))
  Write-Host (T 's.paused' $(if (Test-Path -LiteralPath (Join-Path $dir 'watch.pause')) { T 's.paused.yes' } else { T 's.no' }))
  Write-Host (T 's.noobs' $(if (Test-Path -LiteralPath (Join-Path $dir 'watch.noobserver')) { T 's.noobs.yes' } else { T 's.no' }))
  Write-Host (T 's.lang' $LangNames[$script:Lang])
  $cur = Get-AutoVersion
  $us = ''
  if (Test-Path -LiteralPath (Join-Path $dir 'watch.noupdate')) { $us = T 's.upd.off' }
  else {
    $ui = Read-UpdateCache
    if ($ui -and $ui.latest) { $us = $(if (Compare-Newer ([string]$ui.latest) $cur) { T 's.upd.new' $ui.latest $cur } else { T 's.upd.cur' $cur }) }
    else { $us = T 's.upd.unknown' }
  }
  Write-Host (T 's.upd' $us)
  $wl = Join-Path $dir 'watch.log'
  if (Test-Path -LiteralPath $wl) {
    Write-Host (T 's.logtitle')
    Get-Content -LiteralPath $wl -Tail 12 | ForEach-Object { Write-Host $_ }
  } else { Write-Host (T 's.nolog') }
}

function Invoke-Install {
  if (-not (Test-IsAdmin)) { Say (T 'need.admin'); return }
  Say (T 'i.1') 'install: write policy'
  if (-not (Set-WtPolicy)) { Say (T 'i.abort'); return }
  Say (T 'i.2') 'install: startup shortcut'
  $wargs = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $PSCommandPath + '" -Watch'
  try {
    $sh = New-Object -ComObject WScript.Shell
    $s = $sh.CreateShortcut($startupLnk)
    $s.TargetPath = $psExe
    $s.Arguments = $wargs
    $s.WorkingDirectory = $dir
    $s.WindowStyle = 7
    $s.Description = 'WuwaTappo AUTO - injects the AUTO panel whenever Wuwa Tappo starts'
    $s.Save()
    Say (T 'i.created' $startupLnk)
  } catch { Say (T 'i.shortfail' $_.Exception.Message) 'install: shortcut failed'; return }
  Say (T 'i.3') 'install: start watcher'
  Stop-Watchers
  Start-Sleep -Milliseconds 500
  try { Start-Process -FilePath $psExe -ArgumentList $wargs -WorkingDirectory $dir -WindowStyle Hidden } catch { Say (T 'i.startfail' $_.Exception.Message) 'install: watcher start failed'; return }
  Write-Host ''
  Write-Host (T 'i.done1')
  Write-Host (T 'i.done2')
  if (Confirm-YesNo (T 'i.restartq')) { [void](Restart-Tappo) }
}

function Invoke-Uninstall {
  Stop-Watchers
  Say (T 'u.stopped') 'uninstall: watcher stopped'
  if (Test-Path -LiteralPath $startupLnk) {
    try { Remove-Item -LiteralPath $startupLnk -Force; Say (T 'u.removed') 'uninstall: shortcut removed' } catch { Say (T 'u.rmfail' $_.Exception.Message) }
  } else { Write-Host (T 'u.noentry') }
  Write-Host ''
  Write-Host (T 'u.policy')
  if (-not (Test-IsAdmin)) { Write-Host (T 'u.needadmin'); return }
  if (Confirm-YesNo (T 'u.removeq')) {
    Remove-WtPolicy
    Say (T 'u.policyremoved') 'uninstall: policy removed'
  }
}

function Invoke-RunOnce {
  if (-not (Test-IsAdmin)) { Say (T 'need.admin'); return }
  Say (T 'r.1')
  foreach ($f in @('src\style.css', 'src\00-config.js', 'inject.ps1')) {
    if (-not (Test-Path -LiteralPath (Join-Path $dir $f))) { Say (T 'r.missing' $f) ('MISSING ' + $f); return }
  }
  Say (T 'r.2') 'run once: write policy'
  if (-not (Set-WtPolicy)) { Say (T 'i.abort'); return }
  Say (T 'r.3') 'run once: restart app'
  if (-not (Restart-Tappo)) { return }
  if (@(Get-Watchers).Count -gt 0) { Say (T 'r.watcher'); return }
  Say (T 'r.4')
  & $psExe -NoProfile -ExecutionPolicy Bypass -File $PSCommandPath
  if ($LASTEXITCODE -ne 0) { Say (T 'r.fail') } else { Say (T 'r.done') }
}

function Show-Menu {
  $script:curVer = Get-AutoVersion
  $script:updInfo = Get-UpdateInfo $false 3
  while ($true) {
    Clear-Host
    Write-Host '=============================================================='
    Write-Host ('  WuwaTappo AUTO  v' + $script:curVer + '    [' + $LangNames[$script:Lang] + ']')
    Write-Host '=============================================================='
    $ui = $script:updInfo
    if ($ui -and $ui.latest -and (Compare-Newer ([string]$ui.latest) $script:curVer)) { Write-Host (T 'menu.upd' $ui.latest $script:curVer) -ForegroundColor Yellow }
    Write-Host (T 'menu.1a')
    Write-Host (T 'menu.1b')
    Write-Host (T 'menu.2')
    Write-Host (T 'menu.3')
    Write-Host (T 'menu.4')
    Write-Host (T 'menu.5')
    Write-Host (T 'menu.6')
    Write-Host (T 'menu.7')
    Write-Host (T 'menu.8')
    Write-Host ''
    $c = ''
    try { $c = [string](Read-Host (T 'menu.prompt')) } catch { return }
    switch ($c.Trim()) {
      '1' { Write-Host ''; Invoke-Install; Write-Host ''; Wait-Enter }
      '2' { Write-Host ''; Invoke-RunOnce; Write-Host ''; Wait-Enter }
      '3' { Write-Host ''; Invoke-Uninstall; Write-Host ''; Wait-Enter }
      '4' { Write-Host ''; Invoke-Status; Write-Host ''; Wait-Enter }
      '5' { Write-Host ''; Invoke-Find; Write-Host ''; Wait-Enter }
      '6' { Write-Host ''; Invoke-CheckUpdate; Write-Host ''; Wait-Enter }
      '7' { Select-Language; Write-Host ''; Wait-Enter }
      '8' { return }
    }
  }
}

if ($Action) {
  try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }
  $script:Lang = Get-SavedLang
  if (-not $script:Lang) { Select-Language }
  if (-not $script:Lang) { $script:Lang = Get-DefaultLang }
  switch ($Action) {
    'menu'      { Show-Menu }
    'install'   { Invoke-Install; Wait-Enter }
    'uninstall' { Invoke-Uninstall; Wait-Enter }
    'status'    { Invoke-Status; Wait-Enter }
    'find'      { Invoke-Find; Wait-Enter }
    'run'       { Invoke-RunOnce; Wait-Enter }
  }
  exit 0
}

if ($Watch) {
  $log = Join-Path $dir 'watch.log'
  try { if ((Test-Path -LiteralPath $log) -and ((Get-Item -LiteralPath $log).Length -gt 524288)) { Remove-Item -LiteralPath $log -Force } } catch { }
  $created = $false
  $mtx = New-Object System.Threading.Mutex($true, 'Local\WuwaTappoAutoWatch', [ref]$created)
  if (-not $created) { exit 0 }
  W 'watch mode started'
  $curPid = 0
  $port = $null
  $base = $null
  $script:pf = $null
  $loggedPort = ''
  $lastErr = ''
  $inj = @{}
  $nextTry = Get-Date
  $script:curVer = Get-AutoVersion
  $script:updInfo = Read-UpdateCache
  $lastUpd = [datetime]::MinValue
  while ($true) {
    Start-Sleep -Seconds 3
    try {
      if (Test-Path -LiteralPath (Join-Path $dir 'watch.pause')) { continue }
      $gp = Get-Process -Name 'WuwaTappo' -ErrorAction SilentlyContinue | Select-Object -First 1
      if (-not $gp) {
        if ($curPid -ne 0) { W 'app exited'; $curPid = 0; $port = $null; $inj = @{}; $loggedPort = '' }
        continue
      }
      if ($gp.Id -ne $curPid) { $curPid = $gp.Id; $port = $null; $inj = @{}; $loggedPort = ''; W ('app running, pid ' + $curPid) }
      if (-not $port) {
        $pt = Get-WatchPort
        if (-not $pt) { continue }
        $port = $pt
        $base = 'http://127.0.0.1:' + $pt
      }
      $list = @()
      try {
        $raw = Invoke-RestMethod ($base + '/json') -TimeoutSec 2
        foreach ($x in $raw) { if ($null -ne $x) { $list += $x } }
      } catch { $port = $null; continue }
      if ($loggedPort -ne $port) { W ('debug port ' + $port); $loggedPort = $port }

      $now = Get-Date
      # panel
      $panel = $null
      foreach ($x in $list) {
        if (-not $x.webSocketDebuggerUrl) { continue }
        if ([string]$x.url -like '*panel*') { $panel = $x; break }
      }
      if ($panel) {
        $pid2 = [string]$panel.id
        $needs = $false
        if (-not $inj.ContainsKey($pid2)) { $needs = $true }
        elseif ($now -ge $inj[$pid2].AddSeconds(30)) {
          $v = Get-WtValue ([string]$panel.webSocketDebuggerUrl) 'typeof window.__wt'
          if ($v -eq 'object') { $inj[$pid2] = $now; Set-PanelUpdate ([string]$panel.webSocketDebuggerUrl) } else { $needs = $true; W 'panel lost AUTO, will re-inject' }
        }
        if ($needs -and ($now -ge $nextTry)) {
          W ('panel target ' + $pid2 + ' -> inject')
          $js = Build-Bundle
          if (Inject ([string]$panel.webSocketDebuggerUrl) $js) { $inj[$pid2] = Get-Date; W 'panel injected'; Set-PanelUpdate ([string]$panel.webSocketDebuggerUrl) }
          else { $nextTry = (Get-Date).AddSeconds(10); W 'panel inject failed, will retry' }
        }
      }
      # observer (diagnostics only; create an empty watch.noobserver to skip)
      $obsPath = Join-Path $dir 'observer.js'
      if ((Test-Path -LiteralPath $obsPath) -and (-not (Test-Path -LiteralPath (Join-Path $dir 'watch.noobserver')))) {
        foreach ($x in $list) {
          if ([string]$x.type -ne 'page' -or -not $x.webSocketDebuggerUrl) { continue }
          $u = [string]$x.url
          if ($u -notlike '*tauri.localhost*' -or $u -like '*panel*') { continue }
          if ($u -match '#/(update|about|oss-notice)') { continue }
          $oid = 'o:' + [string]$x.id
          $due = $false
          if (-not $inj.ContainsKey($oid)) { $due = $true }
          elseif ($now -ge $inj[$oid].AddSeconds(120)) {
            $v = Get-WtValue ([string]$x.webSocketDebuggerUrl) 'typeof window.__wtObs'
            if ($v -eq 'object') { $inj[$oid] = $now } else { $due = $true }
          }
          if ($due -and ((Get-Date) -ge $nextTry)) {
            $obsText = Get-Content -Raw -Encoding UTF8 $obsPath
            W ('observer -> ' + $u)
            if (Inject ([string]$x.webSocketDebuggerUrl) $obsText 'typeof window.__wtObs') { $inj[$oid] = Get-Date; W '  observer ok' }
            else { $nextTry = (Get-Date).AddSeconds(10) }
          }
        }
      }
      # 更新檢查（每 6 小時最多一次；結果 12 小時內用快取；放 watch.noupdate 可關閉）
      if ((-not (Test-Path -LiteralPath (Join-Path $dir 'watch.noupdate'))) -and ((((Get-Date) - $lastUpd).TotalHours) -ge 6)) {
        $lastUpd = Get-Date
        $ni = Get-UpdateInfo $false 8
        if ($ni -and $ni.latest) {
          $script:updInfo = $ni
          if (Compare-Newer ([string]$ni.latest) $script:curVer) { W ('update available: ' + [string]$ni.latest) }
        }
      }
    } catch {
      $m = [string]$_.Exception.Message
      if ($m -ne $lastErr) { W ('watch error: ' + $m); $lastErr = $m }
      Start-Sleep -Seconds 5
    }
  }
}

$js = Build-Bundle
try {
  $distDir = Join-Path $dir 'dist'
  if (-not (Test-Path $distDir)) { New-Item -ItemType Directory -Path $distDir | Out-Null }
  [IO.File]::WriteAllText((Join-Path $distDir 'inject.bundle.js'), $js, (New-Object Text.UTF8Encoding $false))
} catch { W ('  (dist write skipped: ' + $_.Exception.Message + ')') }

$port = $null
for ($i = 0; $i -lt 120; $i++) {
  $port = Find-Port
  if ($port) { break }
  Start-Sleep -Milliseconds 500
}
if (-not $port) {
  W 'NO DEVTOOLS PORT FILE'
  tasklist | findstr /i "wuwatappo msedgewebview2" >> $log 2>&1
  exit 1
}
$base = 'http://127.0.0.1:' + $port
W ('port file says ' + $port)

$ver = $null
for ($i = 0; $i -lt 40; $i++) {
  try { $ver = Invoke-RestMethod ($base + '/json/version') -TimeoutSec 1; break } catch { }
  Start-Sleep -Milliseconds 300
}
if (-not $ver) { W 'CDP not answering'; exit 1 }
W ('cdp up: ' + (Clip ([string]$ver.Browser) 60))

$deadline = (Get-Date).AddSeconds(150)
$done = $false
$tries = 0

while (-not $done -and (Get-Date) -lt $deadline) {
  $list = @()
  try {
    $raw = Invoke-RestMethod ($base + '/json') -TimeoutSec 1
    foreach ($x in $raw) { if ($null -ne $x) { $list += $x } }
  } catch { }
  $panel = $null
  foreach ($x in $list) {
    if (-not $x.webSocketDebuggerUrl) { continue }
    if ([string]$x.url -like '*panel*') { $panel = $x; break }
  }
  if ($panel) {
    $tries++
    W ('try ' + $tries)
    if (Inject ([string]$panel.webSocketDebuggerUrl) $js) { $done = $true; break }
    Start-Sleep -Seconds 2
  } else { Start-Sleep -Milliseconds 300 }
}

if ($done) {
  W 'OK - injected'
  # 觀察器：注入其他視窗（桌寵主視窗等），只統計原生請求，供面板「請求統計」使用
  try {
    $obsPath = Join-Path $dir 'observer.js'
    if (Test-Path $obsPath) {
      $obs = Get-Content -Raw -Encoding UTF8 $obsPath
      $seenObs = @{}
      for ($k = 0; $k -lt 3; $k++) {
        $l2 = @()
        try { $r2 = Invoke-RestMethod ($base + '/json') -TimeoutSec 2; foreach ($x in $r2) { if ($null -ne $x) { $l2 += $x } } } catch { }
        # 桌寵主視窗（路由 # 或 #/）最重要，其次是登入視窗；提示/更新/關於/開源宣告沒有統計價值，略過
        $cand = @()
        foreach ($x in $l2) {
          if ([string]$x.type -ne 'page' -or -not $x.webSocketDebuggerUrl) { continue }
          $u = [string]$x.url
          if ($u -notlike '*tauri.localhost*' -or $u -like '*panel*') { continue }
          if ($u -match '#/(update|about|oss-notice)') { continue }
          $pri = 2
          if ($u -match '^https?://tauri\.localhost/?(index\.html)?(#/?)?$') { $pri = 0 }
          elseif ($u -match '#/(login|toast)') { $pri = 1 }
          $cand += [pscustomobject]@{ pri = $pri; x = $x }
        }
        foreach ($c in ($cand | Sort-Object pri)) {
          $x = $c.x
          if ($seenObs.Count -ge 6) { break }
          $u = [string]$x.url
          $id = [string]$x.id
          if ($seenObs.ContainsKey($id)) { continue }
          W ('observer -> ' + $u)
          if (Inject ([string]$x.webSocketDebuggerUrl) $obs 'typeof window.__wtObs') { $seenObs[$id] = 1; W '  observer ok' }
        }
        Start-Sleep -Seconds 2
      }
    }
  } catch { W ('observer skipped: ' + $_.Exception.Message) }
  exit 0
}
W 'FAILED'
exit 1