$ErrorActionPreference = 'Stop'
$projectDir = Split-Path -Parent $PSScriptRoot
$existingNode = Join-Path $projectDir 'tools\node22\node-v22.23.2-win-x64\node-v22.23.2-win-x64'
if (Test-Path -LiteralPath (Join-Path $existingNode 'node.exe')) { $env:PATH = "$existingNode;$env:PATH" }
$url = 'http://127.0.0.1:4310/'
if (-not (Get-Command node -ErrorAction SilentlyContinue) -or -not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
  Write-Host '错误：未找到 Node.js/npm，请检查项目自带运行环境。' -ForegroundColor Red
  exit 1
}
$status = & (Join-Path $PSScriptRoot 'local-dev-status.ps1') | ConvertFrom-Json
if ($status.editor -eq 'occupied') { Write-Host '错误：4310 端口被其他程序占用，未关闭该程序。' -ForegroundColor Red; exit 2 }
if ($status.editor -eq 'stopped') {
  if (-not (Test-Path -LiteralPath (Join-Path $projectDir 'node_modules\typescript'))) {
    Write-Host '错误：内容编辑器依赖缺失，请在项目目录安装 npm 依赖。' -ForegroundColor Red
    exit 1
  }
  $command = 'cd /d "' + $projectDir + '" && npm.cmd run editor'
  Start-Process -FilePath $env:ComSpec -ArgumentList '/c', $command | Out-Null
}
for ($i = 0; $i -lt 25; $i++) {
  $status = & (Join-Path $PSScriptRoot 'local-dev-status.ps1') | ConvertFrom-Json
  if ($status.editor -eq 'running') { Start-Process $url; Write-Host "内容编辑器正在运行：$url" -ForegroundColor Green; exit 0 }
  if ($status.editor -eq 'occupied') { Write-Host '错误：4310 端口被其他程序占用。' -ForegroundColor Red; exit 2 }
  Start-Sleep -Seconds 1
}
Write-Host '错误：内容编辑器未能启动。请检查启动窗口及 npm 依赖。' -ForegroundColor Red
exit 3
