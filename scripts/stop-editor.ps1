$ErrorActionPreference = 'Stop'
$projectDir = Split-Path -Parent $PSScriptRoot
$listeners = @(Get-NetTCPConnection -State Listen -LocalPort 4310 -ErrorAction SilentlyContinue)
if (-not $listeners) { Write-Host '内容编辑器未运行。'; exit 0 }
$projectPattern = [regex]::Escape($projectDir)
foreach ($listener in $listeners) {
  $target = Get-CimInstance Win32_Process -Filter "ProcessId = $($listener.OwningProcess)" -ErrorAction SilentlyContinue
  if (-not $target -or $target.Name -ine 'node.exe' -or $target.CommandLine -notmatch 'tools[\\/]content-editor[\\/]server\.mjs') { throw '4310 端口不属于当前项目编辑器，未停止进程。' }
  $process = $target
  $owned = $false
  for ($i=0; $i -lt 5 -and $process; $i++) {
    if ($process.CommandLine -match $projectPattern) { $owned = $true; break }
    $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($process.ParentProcessId)" -ErrorAction SilentlyContinue
  }
  if (-not $owned) { throw '无法确认编辑器归属，未停止进程。' }
  Stop-Process -Id $target.ProcessId -Force -ErrorAction Stop
  Write-Host "已停止当前项目内容编辑器（PID $($target.ProcessId)）。"
}
