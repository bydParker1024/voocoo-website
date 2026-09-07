$ErrorActionPreference = 'Stop'
$projectDir = Split-Path -Parent $PSScriptRoot
$releaseDir = Join-Path (Split-Path -Parent $projectDir) 'weika-website-release'
$existingNode = Join-Path $projectDir 'tools\node22\node-v22.23.2-win-x64\node-v22.23.2-win-x64'
if (Test-Path -LiteralPath (Join-Path $existingNode 'node.exe')) { $env:PATH = "$existingNode;$env:PATH" }

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host 'ERROR: Node.js 22 or later was not found.' -ForegroundColor Red
  exit 1
}
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  Write-Host 'ERROR: npm was not found.' -ForegroundColor Red
  exit 1
}

Push-Location $projectDir
try {
  $buildDir = [IO.Path]::GetFullPath((Join-Path $projectDir 'dist'))
  if ($buildDir -ne ([IO.Path]::GetFullPath($projectDir) + '\dist')) { throw 'Unexpected build directory.' }
  if (Test-Path -LiteralPath $buildDir) { Remove-Item -LiteralPath $buildDir -Recurse -Force }
  Write-Host 'Building the website...'
  & npm.cmd run build
  if ($LASTEXITCODE -ne 0) { throw "Build failed with exit code $LASTEXITCODE." }

  Write-Host 'Validating and packaging the static website...'
  & node scripts/package-release.mjs $releaseDir
  if ($LASTEXITCODE -ne 0) { throw "Release packaging failed with exit code $LASTEXITCODE." }

  Write-Host ''
  Write-Host '========================================'
  Write-Host 'VooCoo Release completed successfully'
  Write-Host ''
  Write-Host 'Output directory:'
  Write-Host $releaseDir
  Write-Host ''
  Write-Host 'Deployment:'
  Write-Host 'Upload the contents to the Web Server root. Open using HTTP/HTTPS.'
  Write-Host '========================================'
} catch {
  Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
} finally {
  Pop-Location
}
