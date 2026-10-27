$ErrorActionPreference = 'Stop'
$projectDir = Split-Path -Parent $PSScriptRoot
$existingNode = Join-Path $projectDir 'tools\node22\node-v22.23.2-win-x64\node-v22.23.2-win-x64'
if (Test-Path -LiteralPath (Join-Path $existingNode 'node.exe')) { $env:PATH = "$existingNode;$env:PATH" }
$url = 'http://127.0.0.1:4310/'
if (-not (Get-Command node -ErrorAction SilentlyContinue) -or -not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
  Write-Host '错误：未找到 Node.js/npm，请检查项目自带运行环境。' -ForegroundColor Red
  exit 1
}
$dataRoot = (& node --input-type=module -e "import { dataRoot } from './scripts/data-paths.mjs'; process.stdout.write(dataRoot)" 2>&1 | Out-String).Trim()
if ($LASTEXITCODE -ne 0) { throw "客户数据目录无效：$dataRoot" }
function Test-SameDataRoot([string]$runningRoot, [string]$selectedRoot) {
  if (-not $runningRoot) { return $false }
  try {
    $running = [System.IO.Path]::GetFullPath($runningRoot).TrimEnd('\', '/')
    $selected = [System.IO.Path]::GetFullPath($selectedRoot).TrimEnd('\', '/')
    return [System.StringComparer]::OrdinalIgnoreCase.Equals($running, $selected)
  } catch { return $false }
}
function Assert-EditorDataRoot([string]$runningRoot) {
  if (-not (Test-SameDataRoot $runningRoot $dataRoot)) {
    throw "编辑器正在使用其他或未知数据目录：$runningRoot；当前选定目录：$dataRoot。请在管理器点击'停止内容编辑器'，确认停止后重新启动。"
  }
}
$status = & (Join-Path $PSScriptRoot 'local-dev-status.ps1') | ConvertFrom-Json
if ($status.editor -eq 'occupied') { Write-Host '错误：4310 端口被其他程序占用，未关闭该程序。' -ForegroundColor Red; exit 2 }
if ($status.editor -eq 'running') { Assert-EditorDataRoot $status.editorDataRoot }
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
  if ($status.editor -eq 'running') {
    Assert-EditorDataRoot $status.editorDataRoot
    if (-not $env:WEIKA_NO_OPEN) { Start-Process $url | Out-Null }
    Write-Host "内容编辑器正在运行：$url（数据目录：$dataRoot）" -ForegroundColor Green; exit 0
  }
  if ($status.editor -eq 'occupied') { Write-Host '错误：4310 端口被其他程序占用。' -ForegroundColor Red; exit 2 }
  Start-Sleep -Seconds 1
}
Write-Host '错误：内容编辑器未能启动。请检查启动窗口及 npm 依赖。' -ForegroundColor Red
exit 3
