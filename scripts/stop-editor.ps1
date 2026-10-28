$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'local-editor-service.ps1')
$status = Get-PhaseEditorState
if ($status.editor -eq 'invalid') { throw '编辑器进程记录无效，未停止任何进程。' }
if ($status.editor -eq 'stopped') { Write-Host '当前管理器没有运行中的编辑器。'; exit 0 }
$pidToStop = $status.pid
$again = Get-PhaseEditorState
if ($again.editor -eq 'stopped' -or $again.pid -ne $pidToStop) { throw '编辑器进程身份已变化，未停止任何进程。' }
Stop-Process -Id $pidToStop -Force -ErrorAction Stop
for ($i=0; $i -lt 10; $i++) {
  if (-not (Get-Process -Id $pidToStop -ErrorAction SilentlyContinue)) { break }
  Start-Sleep -Milliseconds 300
}
if (Get-Process -Id $pidToStop -ErrorAction SilentlyContinue) { throw "无法停止当前项目编辑器 $pidToStop。" }
Remove-Item -LiteralPath $editorStateFile -Force
Write-Host "已停止当前项目内容编辑器（端口 $($status.port)，PID $pidToStop）。"
