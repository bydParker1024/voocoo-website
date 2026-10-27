$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'local-web-service.ps1')
$projectPattern = [regex]::Escape($projectDir)
function Get-EditorState {
  $listeners = @(Get-NetTCPConnection -State Listen -LocalPort 4310 -ErrorAction SilentlyContinue)
  if (-not $listeners) { return 'stopped' }
  foreach ($listener in $listeners) {
    $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($listener.OwningProcess)" -ErrorAction SilentlyContinue
    if (-not $process -or $process.Name -ine 'node.exe' -or $process.CommandLine -notmatch 'tools[\\/]content-editor[\\/]server\.mjs') { return 'occupied' }
    $owned = $false
    for ($i=0; $i -lt 5 -and $process; $i++) {
      if ($process.CommandLine -match $projectPattern) { $owned = $true; break }
      $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($process.ParentProcessId)" -ErrorAction SilentlyContinue
    }
    if (-not $owned) { return 'occupied' }
  }
  try { $response=Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:4310/api/health' -TimeoutSec 2; if ($response.StatusCode -eq 200) { return 'running' } } catch { }
  return 'starting'
}
$web = Get-PhaseWebState
[pscustomobject]@{ editor=Get-EditorState; web=$web.web; webPort=$web.port; webUrl=if($web.port){"http://127.0.0.1:$($web.port)/"}else{$null} } | ConvertTo-Json -Compress
