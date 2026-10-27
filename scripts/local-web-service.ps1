$projectDir = Split-Path -Parent $PSScriptRoot
$stateFile = Join-Path $PSScriptRoot '.local-web-state.json'
function Get-PhaseWebState {
  if (-not (Test-Path -LiteralPath $stateFile)) { return [pscustomobject]@{ web='stopped'; port=$null; pid=$null } }
  try { $saved = Get-Content -LiteralPath $stateFile -Raw -Encoding UTF8 | ConvertFrom-Json } catch { return [pscustomobject]@{ web='invalid'; port=$null; pid=$null } }
  if ($saved.project -ne $projectDir -or $saved.port -lt 3100 -or $saved.port -gt 3199 -or $saved.pid -lt 1) { return [pscustomobject]@{ web='invalid'; port=$null; pid=$null } }
  $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($saved.pid)" -ErrorAction SilentlyContinue
  if (-not $process -or $process.Name -ine 'node.exe' -or $process.CommandLine -notmatch [regex]::Escape($projectDir) -or $process.CommandLine -notmatch 'vinext.*cli\.js' -or $process.CreationDate.ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ') -ne ([datetime]$saved.started).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')) { return [pscustomobject]@{ web='stopped'; port=$null; pid=$null } }
  $listener = @(Get-NetTCPConnection -State Listen -LocalPort $saved.port -ErrorAction SilentlyContinue)
  if ($listener | Where-Object { $_.OwningProcess -eq $saved.pid }) {
    try {
      $response = Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:$($saved.port)/" -TimeoutSec 2
      if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 400) { return [pscustomobject]@{ web='running'; port=[int]$saved.port; pid=[int]$saved.pid } }
    } catch { }
  }
  return [pscustomobject]@{ web='starting'; port=[int]$saved.port; pid=[int]$saved.pid }
}
