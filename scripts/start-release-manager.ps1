$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$gui = if ($env:WEIKA_GUI_SCRIPT) { $env:WEIKA_GUI_SCRIPT } else { Join-Path $PSScriptRoot 'release-manager-gui.py' }
$startup = Join-Path $env:TEMP ("weika-gui-start-" + [guid]::NewGuid().ToString('N') + '.json')
try {
  $python = if ($env:WEIKA_PYTHON) { $env:WEIKA_PYTHON } else { (Get-Command python.exe -ErrorAction Stop).Source }
  if (-not (Test-Path -LiteralPath $python -PathType Leaf)) { throw "未找到 Python：$python。请安装带 Tkinter 的 Python 3。" }
  & $python -c 'import tkinter; import sys; assert sys.version_info >= (3, 9)'
  if ($LASTEXITCODE -ne 0) { throw "Python 缺少 Tkinter 或版本过旧（退出码 $LASTEXITCODE）：$python" }
  if (-not (Test-Path -LiteralPath $gui -PathType Leaf)) { throw "GUI 脚本不存在：$gui" }
  $pythonw = Join-Path (Split-Path -Parent $python) 'pythonw.exe'
  if (-not (Test-Path -LiteralPath $pythonw -PathType Leaf)) { throw "未找到 pythonw.exe：$pythonw。请使用完整的 Windows Python 安装。" }
  $bootstrap = Join-Path $PSScriptRoot 'release-manager-bootstrap.py'
  $process = Start-Process -FilePath $pythonw -ArgumentList @('"' + $bootstrap + '"', '"' + $gui + '"', '"' + $startup + '"') -WorkingDirectory $project -PassThru
  $deadline = (Get-Date).AddSeconds(12)
  while ((Get-Date) -lt $deadline) {
    if (Test-Path -LiteralPath $startup) {
      $result = Get-Content -LiteralPath $startup -Raw -Encoding UTF8 | ConvertFrom-Json
      if ($result.status -eq 'ready') { Remove-Item -LiteralPath $startup -Force; exit 0 }
      throw "GUI 启动失败：$($result.message)"
    }
    $process.Refresh()
    if ($process.HasExited) { throw "GUI 进程提前退出（退出码 $($process.ExitCode)）。" }
    Start-Sleep -Milliseconds 100
  }
  Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
  throw 'GUI 启动超时，已终止未完成启动的进程。'
} catch {
  Write-Host "错误：$($_.Exception.Message)" -ForegroundColor Red
  $log = Join-Path $env:LOCALAPPDATA 'VooCoo\Weika\logs\release-manager-error.log'
  if (Test-Path -LiteralPath $log) { Write-Host "详细日志：$log" -ForegroundColor Yellow }
  Write-Host '现有完整和增量 Release 未受影响。请根据上述错误检查 Python 或脚本。'
  exit 1
} finally {
  Remove-Item -LiteralPath $startup -Force -ErrorAction SilentlyContinue
}
