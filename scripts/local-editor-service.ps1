$projectDir = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'local-service-paths.ps1')
$editorStateFile = Join-Path $runtimeRoot 'editor-state.json'
function Get-PhaseEditorState {
  $stopped = [pscustomobject]@{ editor='stopped'; port=$null; pid=$null; dataRoot=$null }
  if (-not (Test-Path -LiteralPath $editorStateFile)) { return $stopped }
  try { $saved = Get-Content -LiteralPath $editorStateFile -Raw -Encoding UTF8 | ConvertFrom-Json } catch { return [pscustomobject]@{ editor='invalid'; port=$null; pid=$null; dataRoot=$null } }
  if ($saved.project -ne $projectDir -or $saved.port -lt 4310 -or $saved.port -gt 4399 -or $saved.pid -lt 1 -or -not $saved.started -or -not $saved.dataRoot) {
    return [pscustomobject]@{ editor='invalid'; port=$null; pid=$null; dataRoot=$null }
  }
  $target = Get-CimInstance Win32_Process -Filter "ProcessId = $($saved.pid)" -ErrorAction SilentlyContinue
  $script = Join-Path $projectDir 'tools\content-editor\server.mjs'
  if (-not $target -or $target.Name -ine 'node.exe' -or $target.CommandLine -notlike "*$script*" -or $target.CreationDate.ToUniversalTime().ToString('o') -ne $saved.started) { return $stopped }
  $listener = @(Get-NetTCPConnection -State Listen -LocalPort $saved.port -ErrorAction SilentlyContinue | Where-Object { $_.OwningProcess -eq $saved.pid })
  if ($listener) {
    try {
      $health = Invoke-RestMethod -Uri "http://127.0.0.1:$($saved.port)/api/health" -TimeoutSec 2
      if ($health.ok -and $health.dataRoot -eq $saved.dataRoot) {
        return [pscustomobject]@{ editor='running'; version=$health.version; port=[int]$saved.port; pid=[int]$saved.pid; dataRoot=$saved.dataRoot }
      }
    } catch { }
  }
  return [pscustomobject]@{ editor='starting'; port=[int]$saved.port; pid=[int]$saved.pid; dataRoot=$saved.dataRoot }
}
