$projectDir = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'local-service-paths.ps1')
$stateFile = Join-Path $runtimeRoot 'web-state.json'
function Get-PhaseWebState {
  if (-not (Test-Path -LiteralPath $stateFile)) { return [pscustomobject]@{ web='stopped'; port=$null; pid=$null } }
  try { $saved = Get-Content -LiteralPath $stateFile -Raw -Encoding UTF8 | ConvertFrom-Json } catch { return [pscustomobject]@{ web='invalid'; port=$null; pid=$null } }
  if ($saved.project -ne $projectDir -or $saved.port -lt 3100 -or $saved.port -gt 3199 -or $saved.pid -lt 1 -or -not $saved.started -or -not $saved.dataRoot) { return [pscustomobject]@{ web='invalid'; port=$null; pid=$null } }
  $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($saved.pid)" -ErrorAction SilentlyContinue
  $cli = Join-Path $projectDir 'node_modules\vinext\dist\cli.js'
  if (-not $process -or $process.Name -ine 'node.exe' -or $process.CommandLine -notlike "*$cli*" -or $process.CommandLine -notmatch "--port\s+$($saved.port)(\s|$)" -or $process.CreationDate.ToUniversalTime().ToString('o') -ne $saved.started) { return [pscustomobject]@{ web='stopped'; port=$null; pid=$null } }
  $listener = @(Get-NetTCPConnection -State Listen -LocalPort $saved.port -ErrorAction SilentlyContinue)
  if ($listener | Where-Object { $_.OwningProcess -eq $saved.pid }) {
    try {
      $response = Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:$($saved.port)/" -TimeoutSec 2
      if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 400) { return [pscustomobject]@{ web='running'; port=[int]$saved.port; pid=[int]$saved.pid } }
    } catch { }
  }
  return [pscustomobject]@{ web='starting'; port=[int]$saved.port; pid=[int]$saved.pid }
}
