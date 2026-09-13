$ErrorActionPreference = 'Stop'
$projectDir = Split-Path -Parent $PSScriptRoot
$projectPattern = [regex]::Escape($projectDir)
$processes = @{}
Get-CimInstance Win32_Process | ForEach-Object { $processes[[int]$_.ProcessId] = $_ }
$devServers = $processes.Values | Where-Object {
  $_.Name -ieq 'node.exe' -and $_.CommandLine -match "(?i)$projectPattern.*vinext.*\bdev(?:\s|$)"
}
if (-not $devServers) {
  Write-Host '未检测到正在运行的唯卡开发服务器。' -ForegroundColor Yellow
  exit 0
}

$roots = @(foreach ($server in $devServers) {
  $root = $server
  $current = $server
  while ($processes.ContainsKey([int]$current.ParentProcessId)) {
    $current = $processes[[int]$current.ParentProcessId]
    if ($current.Name -ieq 'cmd.exe' -and $current.CommandLine -match '(?i)(?:npm\s+run\s+dev|vinext\s+dev)') { $root = $current }
  }
  $root
}) | Sort-Object ProcessId -Unique

foreach ($root in $roots) {
  & taskkill.exe /PID $root.ProcessId /T /F | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "无法停止开发服务器进程 $($root.ProcessId)。" }
}
Write-Host '唯卡开发服务器及其命令窗口已关闭。' -ForegroundColor Green
