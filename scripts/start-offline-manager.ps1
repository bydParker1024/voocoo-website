$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
$program = Split-Path -Parent $PSScriptRoot
$python = Join-Path $program 'runtime\python\python.exe'
$node = Join-Path $program 'runtime\node\node.exe'
try {
  if (-not (Test-Path -LiteralPath $python -PathType Leaf)) { throw "管理器运行组件缺失：$python" }
  if (-not (Test-Path -LiteralPath $node -PathType Leaf)) { throw "网站运行组件缺失：$node" }
  $env:WEIKA_OFFLINE = '1'
  $env:WEIKA_PYTHON = $python
  $env:PYTHONHOME = Split-Path -Parent $python
  $env:PYTHONNOUSERSITE = '1'
  $env:PYTHONDONTWRITEBYTECODE = '1'
  $env:PYTHONPATH = ''
  & (Join-Path $PSScriptRoot 'start-release-manager.ps1')
  if ($LASTEXITCODE -ne 0) { throw "管理器启动失败，请检查用户日志目录中的 release-manager-error.log（代码 $LASTEXITCODE）" }
} catch {
  [System.Windows.Forms.MessageBox]::Show($_.Exception.Message, '唯卡网站管理启动失败', 'OK', 'Error') | Out-Null
  exit 1
}
