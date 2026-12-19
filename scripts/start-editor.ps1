$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'local-editor-service.ps1')
$bundledNode = Join-Path $projectDir 'runtime\node\node.exe'
$node = if (Test-Path -LiteralPath $bundledNode) { $bundledNode } elseif (-not $env:WEIKA_OFFLINE) { (Get-Command node.exe -ErrorAction Stop).Source } else { throw "内置 Node.js 缺失：$bundledNode" }
try { $dataRoot = (& $node --input-type=module -e "import { dataRoot } from './scripts/data-paths.mjs'; process.stdout.write(dataRoot)" 2>&1 | Out-String).Trim() }
catch { throw '客户数据目录无效或资源格式不兼容，请在管理器检查所选资源目录。' }
if ($LASTEXITCODE -ne 0) { throw "客户数据目录无效：$dataRoot" }
$existing = Get-PhaseEditorState
if ($existing.editor -eq 'invalid') { throw '编辑器进程记录无效，无法确认归属；未停止任何进程。' }
if ($existing.editor -eq 'running') {
  if ($existing.dataRoot -ne $dataRoot) { throw "编辑器正在使用其他数据目录：$($existing.dataRoot)。请先停止编辑器。" }
  $client = Get-Content -LiteralPath (Join-Path $projectDir 'tools/content-editor/editor.js') -Raw -Encoding UTF8
  if ($client -notmatch "const EDITOR_VERSION = '([^']+)'") { throw '无法读取编辑器版本。' }
  if ($existing.version -eq $Matches[1]) {
    $url = "http://127.0.0.1:$($existing.port)/"
    if (-not $env:WEIKA_NO_OPEN) { Start-Process $url | Out-Null }
    Write-Host "内容编辑器已运行：$url"
    exit 0
  }
  Write-Host '编辑器已更新，正在重启本项目的旧服务。'
  & (Join-Path $PSScriptRoot 'stop-editor.ps1')
  $existing = Get-PhaseEditorState
  if ($existing.editor -ne 'stopped') { throw '旧编辑器服务未停止。' }
}
if ($existing.editor -eq 'starting') { throw "编辑器仍在启动（端口 $($existing.port)），请稍后重试。" }
$script = Join-Path $projectDir 'tools\content-editor\server.mjs'
if (-not (Test-Path -LiteralPath $script) -or -not (Test-Path -LiteralPath (Join-Path $projectDir 'node_modules\typescript'))) { throw '内容编辑器运行文件或依赖缺失。' }
$port = $null
for ($candidate=4310; $candidate -le 4399; $candidate++) {
  $probe = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback,$candidate)
  try { $probe.Start(); $port=$candidate; break } catch [System.Net.Sockets.SocketException] { } finally { $probe.Stop() }
}
if (-not $port) { throw '4310–4399 端口均已占用；未停止其他程序。' }
$env:WEIKA_EDITOR_PORT = [string]$port
New-Item -ItemType Directory -Path $runtimeRoot,$logRoot -Force | Out-Null
$logOut = Join-Path $logRoot 'editor-stdout.log'
$logErr = Join-Path $logRoot 'editor-stderr.log'
$process = Start-Process -FilePath $node -ArgumentList ('"'+$script+'"') -WorkingDirectory $projectDir -WindowStyle Hidden -RedirectStandardOutput $logOut -RedirectStandardError $logErr -PassThru
try {
  $target = Get-CimInstance Win32_Process -Filter "ProcessId = $($process.Id)" -ErrorAction Stop
  $stateJson = @{project=$projectDir;port=$port;pid=$process.Id;started=$target.CreationDate.ToUniversalTime().ToString('o');dataRoot=$dataRoot} | ConvertTo-Json -Compress
  [System.IO.File]::WriteAllText($editorStateFile, $stateJson, [System.Text.UTF8Encoding]::new($false))
  for ($i=0; $i -lt 25; $i++) {
    $process.Refresh()
    if ($process.HasExited) { throw "编辑器启动后退出（退出码 $($process.ExitCode)）：$(Get-Content -LiteralPath $logErr -Tail 8 -ErrorAction SilentlyContinue | Out-String)" }
    $status = Get-PhaseEditorState
    if ($status.editor -eq 'running') {
      $url = "http://127.0.0.1:$($status.port)/"
      if (-not $env:WEIKA_NO_OPEN) { Start-Process $url | Out-Null }
      Write-Host "内容编辑器正在运行：$url（数据目录：$dataRoot）"
      exit 0
    }
    Start-Sleep -Seconds 1
  }
  throw "编辑器未能在指定端口 $port 监听；日志：$logErr"
} catch {
  $process.Refresh()
  if (-not $process.HasExited -and (Get-PhaseEditorState).editor -ne 'stopped') { Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue }
  if (Test-Path -LiteralPath $editorStateFile) { Remove-Item -LiteralPath $editorStateFile -Force }
  throw
}
