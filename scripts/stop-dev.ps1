$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'local-web-service.ps1')
$state = Get-PhaseWebState
if ($state.web -eq 'invalid') { throw '网页进程记录无效，未停止任何进程。' }
if ($state.web -eq 'stopped') {
  Write-Host '当前管理器没有运行中的网页服务。'
  exit 0
}
# The state check verifies PID, executable, command line and exact project path.
$process = Get-CimInstance Win32_Process -Filter "ProcessId = $($state.pid)" -ErrorAction SilentlyContinue
if (-not $process -or (Get-PhaseWebState).pid -ne $state.pid) { throw '网页进程身份已变化，未停止其他进程。' }
Stop-Process -Id $state.pid -Force -ErrorAction Stop
for ($i=0;$i -lt 10;$i++) {
  if (-not (Get-Process -Id $state.pid -ErrorAction SilentlyContinue)) { break }
  Start-Sleep -Milliseconds 300
}
if (Get-Process -Id $state.pid -ErrorAction SilentlyContinue) { throw "无法停止当前项目网页进程 $($state.pid)。" }
Remove-Item -LiteralPath $stateFile -Force
Write-Host "已停止当前项目网页（端口 $($state.port)，PID $($state.pid)）。"
