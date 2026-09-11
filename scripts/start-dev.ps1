$ErrorActionPreference = 'Stop'
$projectDir = Split-Path -Parent $PSScriptRoot
$existingNode = Join-Path $projectDir 'tools\node22\node-v22.23.2-win-x64\node-v22.23.2-win-x64'
if (Test-Path -LiteralPath (Join-Path $existingNode 'node.exe')) { $env:PATH = "$existingNode;$env:PATH" }
$port = 3000
$url = "http://localhost:$port/"

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host 'ERROR: Node.js 22 or later was not found.' -ForegroundColor Red
  exit 1
}

$listener = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue
if ($listener) {
  Write-Host "ERROR: Port $port is already in use. Close that program and retry." -ForegroundColor Red
  exit 2
}

$command = 'cd /d "' + $projectDir + '" && npm run dev -- --host 127.0.0.1 --port ' + $port
# Keep the dev-server console visible so a real crash is diagnosable instead of
# looking like an unexplained localhost outage in the browser.
Start-Process -FilePath $env:ComSpec -ArgumentList '/k', $command | Out-Null

$ready = $false
for ($i = 0; $i -lt 30; $i++) {
  try {
    $response = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 1
    if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 400) {
      $ready = $true
      break
    }
  } catch {
    Start-Sleep -Seconds 1
  }
}

if (-not $ready) {
  Write-Host 'ERROR: The development server did not become available. Check the service window.' -ForegroundColor Red
  exit 3
}

Start-Process $url
Write-Host "Server is ready: $url"
