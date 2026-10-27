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
$editor = Get-EditorState
$editorRoot = $null
if ($editor -eq 'running') {
  try { $editorRoot = (Invoke-RestMethod -Uri 'http://127.0.0.1:4310/api/health' -TimeoutSec 2).dataRoot } catch { }
}
$webRoot = $null
if ($web.web -eq 'running' -and (Test-Path -LiteralPath $stateFile)) {
  try { $webRoot = (Get-Content -LiteralPath $stateFile -Raw -Encoding UTF8 | ConvertFrom-Json).dataRoot } catch { }
}
[pscustomobject]@{ editor=$editor; editorDataRoot=$editorRoot; web=$web.web; webDataRoot=$webRoot; webPort=$web.port; webUrl=if($web.port){"http://127.0.0.1:$($web.port)/"}else{$null} } | ConvertTo-Json -Compress
