$ErrorActionPreference = 'Stop'
$projectDir = Split-Path -Parent $PSScriptRoot
$releaseRoot = Join-Path (Split-Path -Parent $projectDir) 'weika-website-release'
$ReleaseVersion = Read-Host '请输入本次 Release 版本号（例如 v1.2）'
$ReleaseVersion = $ReleaseVersion.Trim()
if (-not $ReleaseVersion -or $ReleaseVersion -in '.', '..' -or $ReleaseVersion -match '[<>:"/\\|?*\x00-\x1F]') {
  Write-Host '错误：版本号不能为空，且不能包含 Windows 文件名非法字符。' -ForegroundColor Red
  exit 2
}
$releaseDir = Join-Path $releaseRoot $ReleaseVersion
if (Test-Path -LiteralPath $releaseDir) {
  Write-Host ''
  Write-Host "Release 版本 $ReleaseVersion 已存在。" -ForegroundColor Yellow
  Write-Host '为了避免覆盖历史客户交付版本，本次生成已取消。请重新运行并输入新的版本号。' -ForegroundColor Yellow
  exit 2
}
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
  Write-Host 'Release 生成成功'
  Write-Host "版本：$ReleaseVersion"
  Write-Host ''
  Write-Host 'Output directory:'
  Write-Host $releaseDir
  Write-Host ''
  Write-Host '已完成：首页、产品、案例、门店、静态资源、本地页面导航'
  Write-Host '========================================'
  Start-Process -FilePath (Join-Path $releaseDir 'index.html')
} catch {
  Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
} finally {
  Pop-Location
}
