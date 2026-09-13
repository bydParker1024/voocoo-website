$ErrorActionPreference = 'Stop'
$projectDir = Split-Path -Parent $PSScriptRoot
$releaseRoot = Join-Path (Split-Path -Parent $projectDir) '部署网站release'

Write-Host ''
Write-Host '===================================='
Write-Host '唯卡官网 - 部署 Release'
Write-Host '===================================='
Write-Host ''
do {
  $releaseVersion = (Read-Host '请输入部署版本号（例如：1.0.0）').Trim()
  if (-not $releaseVersion -or $releaseVersion -in '.', '..' -or $releaseVersion -match '[<>:"/\\|?*\x00-\x1F]') {
    Write-Host '版本号不能为空，且不能包含 Windows 文件名非法字符。' -ForegroundColor Red
    continue
  }
  $releaseDir = Join-Path $releaseRoot $releaseVersion
  if (Test-Path -LiteralPath $releaseDir) {
    Write-Host "版本 $releaseVersion 已存在，请输入新的版本号。" -ForegroundColor Yellow
    continue
  }
  break
} while ($true)

$bundledNode = Join-Path $projectDir 'tools\node22\node-v22.23.2-win-x64\node-v22.23.2-win-x64'
if (Test-Path -LiteralPath (Join-Path $bundledNode 'node.exe')) { $env:PATH = "$bundledNode;$env:PATH" }
if (-not (Get-Command node -ErrorAction SilentlyContinue) -or -not (Get-Command npm -ErrorAction SilentlyContinue)) {
  Write-Host '错误：未找到可用的 Node.js 或 npm。' -ForegroundColor Red
  exit 1
}
$devServer = Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -like "*$projectDir*" -and $_.CommandLine -match 'vinext.*\bdev(?:\s|$)' } |
  Select-Object -First 1
if ($devServer) {
  Write-Host '错误：检测到“启动唯卡网页.cmd”启动的开发服务器仍在运行。' -ForegroundColor Yellow
  Write-Host '请关闭该开发服务器窗口后，再重新生成部署 Release。' -ForegroundColor Yellow
  exit 2
}

Push-Location $projectDir
try {
  Write-Host '正在正式构建网站...'
  & npm.cmd run build
  if ($LASTEXITCODE -ne 0) { throw "正式构建失败（退出码 $LASTEXITCODE）。" }

  Write-Host '正在验证并生成部署静态网站...'
  & node scripts/package-deployment-release.mjs $releaseDir
  if ($LASTEXITCODE -ne 0) { throw "部署 Release 打包失败（退出码 $LASTEXITCODE）。" }

  Write-Host ''
  Write-Host '===================================='
  Write-Host '部署 Release 生成成功'
  Write-Host "版本：$releaseVersion"
  Write-Host ''
  Write-Host '目录：'
  Write-Host $releaseDir
  Write-Host ''
  Write-Host '该目录中的“内容”可上传至服务器网站根目录：'
  Write-Host '/opt/1panel/apps/openresty/openresty/www/sites/39.105.178.29/index/'
  Write-Host '===================================='
  Start-Process -FilePath $releaseDir
} catch {
  Write-Host "错误：$($_.Exception.Message)" -ForegroundColor Red
  exit 1
} finally {
  Pop-Location
}
