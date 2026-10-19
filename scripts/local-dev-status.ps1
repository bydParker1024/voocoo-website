$ErrorActionPreference = 'Stop'
$projectDir = Split-Path -Parent $PSScriptRoot
$projectPattern = [regex]::Escape($projectDir)
function Get-ServiceState($port, $marker, $url) {
  $listeners = @(Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue)
  if (-not $listeners) { return 'stopped' }
  foreach ($listener in $listeners) {
    $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($listener.OwningProcess)" -ErrorAction SilentlyContinue
    if (-not $process -or $process.Name -ine 'node.exe' -or $process.CommandLine -notmatch $marker) { return 'occupied' }
    $owned = $false
    for ($i = 0; $i -lt 5 -and $process; $i++) {
      if ($process.CommandLine -match $projectPattern) { $owned = $true; break }
      $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($process.ParentProcessId)" -ErrorAction SilentlyContinue
    }
    if (-not $owned) { return 'occupied' }
  }
  try {
    $response = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 2
    if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 400) { return 'running' }
  } catch { }
  return 'starting'
}
[pscustomobject]@{
  editor = Get-ServiceState 4310 'tools[\\/]content-editor[\\/]server\.mjs' 'http://127.0.0.1:4310/api/health'
  web = Get-ServiceState 3000 'vinext.*\bdev(?:\s|$)' 'http://127.0.0.1:3000/'
} | ConvertTo-Json -Compress
