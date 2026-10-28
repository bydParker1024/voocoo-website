$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'local-web-service.ps1')
. (Join-Path $PSScriptRoot 'local-editor-service.ps1')
$web = Get-PhaseWebState
$editor = Get-PhaseEditorState
$webRoot = $null
if ($web.web -eq 'running' -and (Test-Path -LiteralPath $stateFile)) {
  try { $webRoot = (Get-Content -LiteralPath $stateFile -Raw -Encoding UTF8 | ConvertFrom-Json).dataRoot } catch { }
}
[pscustomobject]@{
  editor=$editor.editor; editorDataRoot=$editor.dataRoot; editorPort=$editor.port
  editorUrl=if($editor.port){"http://127.0.0.1:$($editor.port)/"}else{$null}
  web=$web.web; webDataRoot=$webRoot; webPort=$web.port
  webUrl=if($web.port){"http://127.0.0.1:$($web.port)/"}else{$null}
} | ConvertTo-Json -Compress
