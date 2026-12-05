# log-summary.ps1 -- 統計 Wuwa Tappo 自己的日誌，找出哪個請求收到 80022
#
# app 日誌位置（已確認）：%LOCALAPPDATA%\com.kuro.wuwatappo.global\logs\Wuwa Tappo.log
# 日誌格式（來自先前的觀察）：
#   [ERROR][app] [API] POST api/frontend/chests/open code=70006 request_id=...
#   [INFO][app]  [SOCKET] connected
# [API] 行只在「失敗」時才印，所以這裡看到的都是失敗的請求。
#
# 用法：  powershell -NoProfile -ExecutionPolicy Bypass -File tools\log-summary.ps1
#         可加 -Path <日誌路徑>、-Tail <只看最後 N 行>
param(
  [string]$Path = (Join-Path $env:LOCALAPPDATA 'com.kuro.wuwatappo.global\logs\Wuwa Tappo.log'),
  [int]$Tail = 0
)
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }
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

if (-not (Test-Path -LiteralPath $Path)) {
  P ((Z '找不到日誌：' '找不到日志：' 'Log not found: ') + $Path)
  P (Z '請確認 app 已執行過，或用 -Path 指定日誌檔。' '请确认 app 已运行过，或用 -Path 指定日志文件。' 'Make sure the app has run at least once, or pass -Path to point at the log file.')
  exit 1
}

# app 正在寫入日誌，用共用讀取避免被鎖住
$fs = [System.IO.File]::Open($Path, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
$sr = New-Object System.IO.StreamReader($fs, [Text.Encoding]::UTF8)
$lines = New-Object System.Collections.Generic.List[string]
while ($null -ne ($ln = $sr.ReadLine())) { $lines.Add($ln) | Out-Null }
$sr.Close(); $fs.Close()
if ($Tail -gt 0 -and $lines.Count -gt $Tail) { $lines = $lines.GetRange($lines.Count - $Tail, $Tail) }

$reTime = [regex]'\[(\d{4}-\d{2}-\d{2})\]\[(\d{2}:\d{2}:\d{2})\]'
$reAck  = [regex]'\[SOCKET\]\s+ack\s+(\S+)\s+c=(\d+)'
$reApi  = [regex]'\[API\]\s+([A-Za-z]+)\s+(\S+)\s+code=(\d+)(?:\s+request_id=(\S+))?'
$api = @{}; $busy = New-Object System.Collections.Generic.List[string]
$ackDay = @{}; $ackGap = @{}; $ackPrev = $null; $ackSeq = New-Object System.Text.StringBuilder
$sock = @{}; $sockErr = New-Object System.Collections.Generic.List[string]; $upd = New-Object System.Collections.Generic.List[string]; $first = ''; $last = ''

foreach ($l in $lines) {
  $t = ''
  $mt = $reTime.Match($l)
  if ($mt.Success) { $t = $mt.Groups[1].Value + ' ' + $mt.Groups[2].Value; if (-not $first) { $first = $t }; $last = $t }
  if ($l -match '(?i)updat') { $upd.Add(($t + '  ' + $l.Substring(0, [Math]::Min(180, $l.Length)))) | Out-Null }
  $ma = $reAck.Match($l)
  if ($ma.Success -and $t) {
    $dk = $t.Substring(0, 10) + '  ' + $ma.Groups[1].Value + ' c=' + $ma.Groups[2].Value
    if ($ackDay.ContainsKey($dk)) { $ackDay[$dk]++ } else { $ackDay[$dk] = 1 }
    try {
      $dtn = [datetime]::ParseExact($t, 'yyyy-MM-dd HH:mm:ss', [Globalization.CultureInfo]::InvariantCulture)
      if ($ackPrev) { $gs = [string][int][Math]::Round(($dtn - $ackPrev).TotalSeconds); if ($ackGap.ContainsKey($gs)) { $ackGap[$gs]++ } else { $ackGap[$gs] = 1 } }
      $ackPrev = $dtn
    } catch { }
    $cc = $ma.Groups[2].Value
    if ($cc -eq '80022') { [void]$ackSeq.Append('B') } elseif ($cc -eq '80020') { [void]$ackSeq.Append('A') } else { [void]$ackSeq.Append('C') }
  }
  $m = $reApi.Match($l)
  if ($m.Success) {
    $key = $m.Groups[1].Value + ' ' + $m.Groups[2].Value + '  code=' + $m.Groups[3].Value
    if ($api.ContainsKey($key)) { $api[$key]++ } else { $api[$key] = 1 }
    if ($m.Groups[3].Value -eq '80022') { $busy.Add(($t + '  ' + $m.Groups[1].Value + ' ' + $m.Groups[2].Value)) | Out-Null }
  } elseif ($l -match '\[SOCKET\]') {
    $k = ($l -replace '^.*?\[SOCKET\]\s*', '')
    if ($k.Length -gt 70) { $k = $k.Substring(0, 70) }
    if ($l -match '(?i)error|disconnect|close|reconnect|timeout') { $sockErr.Add(($t + '  ' + $l.Substring(0, [Math]::Min(180, $l.Length)))) | Out-Null }
    $k = [regex]::Replace($k, '\d{6,}', '#')
    if ($sock.ContainsKey($k)) { $sock[$k]++ } else { $sock[$k] = 1 }
  } elseif ($l -match '80022') {
    $busy.Add(($t + '  (其他行) ' + $l.Substring(0, [Math]::Min(140, $l.Length)))) | Out-Null
  }
}

P ((Z '日誌：' '日志：' 'Log: ') + $Path)
P ((Z '行數 ' '行数 ' 'Lines ') + $lines.Count + (Z '；時間範圍 ' '；时间范围 ' '; time range ') + $first + ' ~ ' + $last + (Z '（app 日誌的時間是 UTC；本機時區與 UTC 差 ' '（app 日志的时间是 UTC；本机时区与 UTC 相差 ' ' (the app log uses UTC; your time zone differs from UTC by ') + [TimeZoneInfo]::Local.BaseUtcOffset.TotalHours + (Z ' 小時）' ' 小时）' ' h)'))
P ''
P (Z '== [API] 失敗的請求（端點 + 回應碼，次數）==' '== [API] 失败的请求（端点 + 响应码，次数）==' '== [API] Failed requests (endpoint + code, count) ==')
if ($api.Count -eq 0) { P (Z '  （無）' '  （无）' '  (none)') }
else { $api.GetEnumerator() | Sort-Object Value -Descending | ForEach-Object { P ('  {0,5} x  {1}' -f $_.Value, $_.Key) } }
P ''
P (Z '== 含 80022 的行 ==' '== 含 80022 的行 ==' '== Lines containing 80022 ==')
if ($busy.Count -eq 0) { P (Z '  （無）' '  （无）' '  (none)') }
else {
  P ((Z '  共 ' '  共 ' '  Total ') + $busy.Count + (Z ' 筆；最後 20 筆：' ' 条；最后 20 条：' '; last 20:'))
  $busy | Select-Object -Last 20 | ForEach-Object { P ('  ' + $_) }
}
P ''
P (Z '== [SOCKET] 事件（前 15 種）==' '== [SOCKET] 事件（前 15 种）==' '== [SOCKET] events (top 15) ==')
if ($sock.Count -eq 0) { P (Z '  （無）' '  （无）' '  (none)') }
else { $sock.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 15 | ForEach-Object { P ('  {0,5} x  {1}' -f $_.Value, $_.Key) } }

P ''
P (Z '== [SOCKET] ack 回應碼（每天各幾次；成功的 ack 不會印，所以這裡都是錯誤碼）==' '== [SOCKET] ack 响应码（每天各几次；成功的 ack 不会打印，所以这里都是错误码）==' '== [SOCKET] ack codes (per day; successful acks are not logged, so these are all errors) ==')
if ($ackDay.Count -eq 0) { P (Z '  （無）' '  （无）' '  (none)') }
else { $ackDay.GetEnumerator() | Sort-Object Name | ForEach-Object { P ('  {0,5} x  {1}' -f $_.Value, $_.Name) } }
if ($ackGap.Count -gt 0) {
  P (Z '  相鄰兩筆 ack 的間隔（秒 x 次，前 5 種）：' '  相邻两条 ack 的间隔（秒 x 次，前 5 种）：' '  Gap between consecutive acks (seconds x count, top 5):')
  $ackGap.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 5 | ForEach-Object { P ('    ' + $_.Name + ' ' + (Z '秒 x ' '秒 x ' 's x ') + $_.Value) }
}
if ($ackSeq.Length -gt 0) {
  $sq = $ackSeq.ToString()
  P (Z '  依序的回應碼（A=80020、B=80022、C=其他），最後 120 筆：' '  依次的响应码（A=80020、B=80022、C=其他），最后 120 条：' '  Codes in order (A=80020, B=80022, C=other), last 120:')
  P ('    ' + $sq.Substring([Math]::Max(0, $sq.Length - 120)))
}
P ''
P (Z '== [SOCKET] 錯誤／中斷／重連（最後 20 行；80022 可能是 socket 斷線的提示） ==' '== [SOCKET] 错误／中断／重连（最后 20 行；80022 可能是 socket 断线的提示） ==' '== [SOCKET] errors / disconnects / reconnects (last 20 lines; 80022 may hint at a socket drop) ==')
if ($sockErr.Count -eq 0) { P (Z '  （無）' '  （无）' '  (none)') }
else { $sockErr | Select-Object -Last 20 | ForEach-Object { P ('  ' + $_) } }
P ''
P (Z '== 與更新有關的行（最後 15 行） ==' '== 与更新有关的行（最后 15 行） ==' '== Update-related lines (last 15) ==')
if ($upd.Count -eq 0) { P (Z '  （無）' '  （无）' '  (none)') }
else { $upd | Select-Object -Last 15 | ForEach-Object { P ('  ' + $_) } }

$save = Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) 'log-summary.txt'
try { [IO.File]::WriteAllLines($save, $out.ToArray(), (New-Object Text.UTF8Encoding $false)); Write-Host ''; Write-Host ((Z '已另存：' '已另存：' 'Saved to: ') + $save) } catch { }
