# check-update.ps1 -- why does the update dialog not appear?
# Prints: installed version, the WebView2 debug policy left behind by WuwaTappoAuto.bat,
# what the update server advertises, and updater-related lines of the app's own log.
# Result is also saved to tools\check-update.txt
param([string]$Exe = '')
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch { }
$out = New-Object System.Collections.Generic.List[string]
# 介面語言：讀專案資料夾的 wuwatappo.lang（zh-TW／zh-CN／en；沒有就用繁體中文）
$LG = 'zh-TW'
try {
  $lf = Join-Path (Split-Path -Parent $PSScriptRoot) 'wuwatappo.lang'
  if (Test-Path -LiteralPath $lf) {
    $x = ([string](Get-Content -LiteralPath $lf -Encoding UTF8 | Select-Object -First 1)).Trim()
    if (@('zh-TW', 'zh-CN', 'en') -contains $x) { $LG = $x }
  }
} catch { }
function Z([string]$tw, [string]$cn, [string]$en) { if ($LG -eq 'zh-CN') { return $cn } elseif ($LG -eq 'en') { return $en } else { return $tw } }

function P([string]$s) { Write-Host $s; $out.Add($s) | Out-Null }

P (Z '== 1. 已安裝的版本 ==' '== 1. 已安装的版本 ==' '== 1. Installed version ==')
$exeSource = ''
if (-not $Exe) {
  # 1) WuwaTappoAuto.bat 記在專案根目錄 wuwatappo.path 的位置  2) 正在執行的程式  3) 預設位置
  try {
    $ovf = Join-Path (Split-Path -Parent $PSScriptRoot) 'wuwatappo.path'
    if (Test-Path -LiteralPath $ovf) {
      $cand = ([string](Get-Content -LiteralPath $ovf -Encoding UTF8 | Where-Object { $_.Trim() } | Select-Object -First 1)).Trim().Trim('"')
      if ($cand -and (Test-Path -LiteralPath $cand)) { $Exe = $cand; $exeSource = 'wuwatappo.path' }
    }
  } catch { }
}
if (-not $Exe) {
  try {
    $pr = Get-CimInstance -ClassName Win32_Process -Filter "Name='WuwaTappo.exe'" | Select-Object -First 1
    if ($pr -and $pr.ExecutablePath) { $Exe = [string]$pr.ExecutablePath; $exeSource = (Z '正在執行的程式' '正在运行的程序' 'running process') }
  } catch { }
}
if (-not $Exe) { $Exe = 'C:\Program Files\WuwaTappoGlobal\WuwaTappo.exe'; $exeSource = (Z '預設位置' '默认位置' 'default location') }
if ($Exe -and (Test-Path -LiteralPath $Exe)) {
  $vi = (Get-Item -LiteralPath $Exe).VersionInfo
  P ('  ' + $Exe + $(if ($exeSource) { (Z '  （偵測方式：' '  （检测方式：' '  (detected via: ') + $exeSource + (Z '）' '）' ')') } else { '' }))
  P ('  FileVersion=' + $vi.FileVersion + '   ProductVersion=' + $vi.ProductVersion)
} else {
  P (Z '  找不到 WuwaTappo.exe（先執行一次 WuwaTappoAuto.bat 讓它記住位置，或用 -Exe 指定路徑）' '  找不到 WuwaTappo.exe（先运行一次 WuwaTappoAuto.bat 让它记住位置，或用 -Exe 指定路径）' '  WuwaTappo.exe not found (run WuwaTappoAuto.bat once so it remembers the location, or pass -Exe)')
}

P ''
P (Z '== 2. WuwaTappoAuto.bat 留下的 WebView2 設定（永久生效，直到刪除） ==' '== 2. WuwaTappoAuto.bat 留下的 WebView2 设置（永久生效，直到删除） ==' '== 2. WebView2 setting left by WuwaTappoAuto.bat (permanent until removed) ==')
$keys = @('HKLM:\SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments', 'HKCU:\Software\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments')
foreach ($k in $keys) {
  $v = $null
  try { $v = (Get-ItemProperty -Path $k -Name 'WuwaTappo.exe' -ErrorAction Stop).'WuwaTappo.exe' } catch { }
  if ($v) { P ('  ' + $k + '  WuwaTappo.exe = ' + $v) } else { P ('  ' + $k + '  ' + (Z '（沒有）' '（没有）' '(none)')) }
}
P (Z '  有值 = app 每次啟動都會開偵錯埠。要還原請執行 tools\RestoreDefaults.bat。' '  有值 = app 每次启动都会打开调试端口。要还原请运行 tools\RestoreDefaults.bat。' '  A value means the app opens a debug port on every start. Run tools\RestoreDefaults.bat to undo.')

P ''
P (Z '== 3. 更新伺服器宣告的版本 ==' '== 3. 更新服务器声明的版本 ==' '== 3. Version announced by the update server ==')
$urls = @(
  'https://wutheringwaves-wuwatappo.kurogames-global.com/app/json-host/latest-global_host.json',
  'https://mc-wuwatappo.kurogames-global.com/app/json-host/latest-global_host.json'
)
function Show-Json($u, $depth) {
  try {
    $j = Invoke-RestMethod -Uri $u -TimeoutSec 20 -UseBasicParsing
    $t = ($j | ConvertTo-Json -Depth 8 -Compress)
    $t = [regex]::Replace($t, '"signature":"[^"]{20,}"', '"signature":"..."')
    if ($t.Length -gt 2500) { $t = $t.Substring(0, 2500) + '...' }
    P ('  ' + $u)
    P ('  ' + $t)
    return $j
  } catch {
    P ('  ' + $u + '  ' + (Z '失敗：' '失败：' 'failed: ') + $_.Exception.Message)
    return $null
  }
}
foreach ($u in $urls) {
  $j = Show-Json $u 0
  if ($j -ne $null) {
    if ($j.version) { P ('  >> ' + (Z '伺服器版本 = ' '服务器版本 = ' 'server version = ') + $j.version + '   pub_date = ' + $j.pub_date) }
    if ($j.url -is [string]) { $j2 = Show-Json $j.url 1; if ($j2 -and $j2.version) { P ('  >> ' + (Z '伺服器版本 = ' '服务器版本 = ' 'server version = ') + $j2.version) } }
    break
  }
}

P ''
P (Z '== 4. app 日誌裡與更新有關的行（最後 15 行） ==' '== 4. app 日志里与更新有关的行（最后 15 行） ==' '== 4. Update-related lines in the app log (last 15) ==')
$log = Join-Path $env:LOCALAPPDATA 'com.kuro.wuwatappo.global\logs\Wuwa Tappo.log'
if (Test-Path -LiteralPath $log) {
  $fs = [System.IO.File]::Open($log, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
  $sr = New-Object System.IO.StreamReader($fs, [Text.Encoding]::UTF8)
  $hits = New-Object System.Collections.Generic.List[string]
  while ($null -ne ($ln = $sr.ReadLine())) { if ($ln -match '(?i)updat') { $hits.Add($ln) | Out-Null } }
  $sr.Close(); $fs.Close()
  if ($hits.Count -eq 0) { P (Z '  （沒有任何含 update 的行，表示 app 可能根本沒有檢查更新，或日誌不記錄）' '  （没有任何含 update 的行，说明 app 可能根本没有检查更新，或日志不记录）' '  (no line mentions update: the app may not check for updates at all, or does not log it)') }
  else { $hits | Select-Object -Last 15 | ForEach-Object { P ('  ' + $_.Substring(0, [Math]::Min(220, $_.Length))) } }
} else {
  P ('  ' + (Z '找不到日誌：' '找不到日志：' 'Log not found: ') + $log)
}

$save = Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) 'check-update.txt'
try { [IO.File]::WriteAllLines($save, $out.ToArray(), (New-Object Text.UTF8Encoding $false)); Write-Host ''; Write-Host ((Z '已另存：' '已另存：' 'Saved to: ') + $save) } catch { }
