$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'local-web-service.ps1')
$bundledNode = Join-Path $projectDir 'runtime\node\node.exe'
$node = if (Test-Path -LiteralPath $bundledNode) { $bundledNode } elseif (-not $env:WEIKA_OFFLINE) { (Get-Command node.exe -ErrorAction Stop).Source } else { throw "内置 Node.js 缺失：$bundledNode" }
$existing = Get-PhaseWebState
if ($existing.web -eq 'invalid') { throw "网页进程记录无效，请检查 $stateFile；未停止任何进程。" }
try { $dataRoot = (& $node --input-type=module -e "import { dataRoot } from './scripts/data-paths.mjs'; process.stdout.write(dataRoot)" 2>&1 | Out-String).Trim() }
catch { throw '客户数据目录无效或资源格式不兼容，请在管理器检查所选资源目录。' }
if ($LASTEXITCODE -ne 0) { throw "客户数据目录无效：$dataRoot" }
$previewVersion = (Get-Content -LiteralPath (Join-Path $PSScriptRoot 'manager-version.json') -Raw -Encoding UTF8 | ConvertFrom-Json).editor
$contentFile = Join-Path $dataRoot 'content/site-data.ts'
$contentHash = (Get-FileHash -LiteralPath $contentFile -Algorithm SHA256).Hash.ToLowerInvariant()
if ($existing.web -eq 'running') {
  $savedState = Get-Content -LiteralPath $stateFile -Raw -Encoding UTF8 | ConvertFrom-Json
  $runningRoot = $savedState.dataRoot
  if ($runningRoot -ne $dataRoot) { throw "网页正在使用其他数据目录：$runningRoot。请先停止网页。" }
  $changed = ($savedState.previewVersion -ne $previewVersion) -or (-not $savedState.builtAt) -or ($savedState.contentHash -ne $contentHash)
  if (-not $changed) {
    $builtAt = [DateTime]::Parse($savedState.builtAt).ToUniversalTime()
    foreach ($folder in @('content', 'public')) {
      if (Get-ChildItem -LiteralPath (Join-Path $dataRoot $folder) -Recurse -File | Where-Object { $_.LastWriteTimeUtc -gt $builtAt } | Select-Object -First 1) { $changed = $true; break }
    }
  }
  if (-not $changed) {
    $url = "http://127.0.0.1:$($existing.port)/"
    if (-not $env:WEIKA_NO_OPEN) { Start-Process $url | Out-Null }
    Write-Host "当前项目网页已运行：$url"
    exit 0
  }
}
if ($existing.web -eq 'starting') { throw "当前项目网页仍在启动：端口 $($existing.port)，请稍后重试。" }
$port = if ($existing.web -eq 'running') { $existing.port } else { $null }
if (!$port) {
  for ($candidate=3100; $candidate -le 3199; $candidate++) {
    $probe = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback,$candidate)
    try { $probe.Start(); $port=$candidate; break } catch [System.Net.Sockets.SocketException] { } finally { $probe.Stop() }
  }
}
if (-not $port) { throw '3100–3199 均已占用，请关闭不需要的程序后重试。' }
$env:WEIKA_PROGRAM_ROOT = $projectDir
$workspace = (& $node (Join-Path $PSScriptRoot 'workspace-paths.mjs') 2>&1 | Out-String).Trim() | ConvertFrom-Json
$preview = Join-Path $workspace.buildRoot 'temporary-release\preview-current'
if (-not $preview.StartsWith($workspace.buildRoot + '\', [StringComparison]::OrdinalIgnoreCase)) { throw '预览工作目录无效' }
Write-Host '正在构建当前网站预览，请稍候...'
$builtAt = [DateTime]::UtcNow.ToString('o')
Push-Location $projectDir
try {
  & $node (Join-Path $PSScriptRoot 'run-workspace-build.mjs')
  if ($LASTEXITCODE -ne 0) { throw "网站预览构建失败（退出码 $LASTEXITCODE）" }
  if ($existing.web -eq 'running') {
    $live = Get-PhaseWebState
    if ($live.web -ne 'running' -or $live.pid -ne $existing.pid) { throw '预览服务状态已变化，已取消替换。' }
    & (Join-Path $PSScriptRoot 'stop-dev.ps1')
    if ($LASTEXITCODE -ne 0) { throw '无法停止旧预览，未启动新预览。' }
  }
  if (Test-Path -LiteralPath $preview) { Remove-Item -LiteralPath $preview -Recurse -Force }
  & $node (Join-Path $PSScriptRoot 'package-deployment-release.mjs') $preview
  if ($LASTEXITCODE -ne 0) { throw "网站预览文件校验失败（退出码 $LASTEXITCODE）" }
} finally { Pop-Location }
$env:WEIKA_WEB_PORT = [string]$port
if ((Get-FileHash -LiteralPath $contentFile -Algorithm SHA256).Hash -ne $contentHash) {
  throw '构建期间网站数据已变化，请重新点击预览网站。'
}
$env:WEIKA_PREVIEW_CONTENT = $contentFile
$env:WEIKA_PREVIEW_HASH = $contentHash
$env:WEIKA_PREVIEW_ROOT = $preview
New-Item -ItemType Directory -Path $runtimeRoot,$logRoot -Force | Out-Null
$logOut = Join-Path $logRoot 'web-stdout.log'
$logErr = Join-Path $logRoot 'web-stderr.log'
$server = Join-Path $projectDir 'scripts\static-preview-server.mjs'
$env:WEIKA_PREVIEW_STDOUT = $logOut
$env:WEIKA_PREVIEW_STDERR = $logErr
$childPid = (& $node $server '--launch' 2>&1 | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $childPid -notmatch '^\d+$') { throw "预览进程启动失败：$childPid" }
try {
  $target = Get-CimInstance Win32_Process -Filter "ProcessId = $childPid" -ErrorAction Stop
  if (-not $target) { throw "预览进程启动后立即退出；日志：$logErr" }
  $stateJson = @{project=$projectDir;port=$port;pid=[int]$childPid;started=$target.CreationDate.ToUniversalTime().ToString('o');dataRoot=$dataRoot;builtAt=$builtAt;contentHash=$contentHash;previewVersion=$previewVersion} | ConvertTo-Json -Compress
  [System.IO.File]::WriteAllText($stateFile, $stateJson, [System.Text.UTF8Encoding]::new($false))
  $url = "http://127.0.0.1:$port/"
  for ($i=0; $i -lt 30; $i++) {
    if (-not (Get-Process -Id ([int]$childPid) -ErrorAction SilentlyContinue)) { throw "网页进程退出；日志 $logErr：$(Get-Content -LiteralPath $logErr -Tail 8 -ErrorAction SilentlyContinue | Out-String)" }
    if ((Get-PhaseWebState).web -eq 'running') {
      if (-not $env:WEIKA_NO_OPEN) { Start-Process $url | Out-Null }
      Write-Host "当前项目网页正在运行：$url"
      exit 0
    }
    Start-Sleep -Seconds 1
  }
  throw "网页在端口 $port 启动超时；日志：$logErr"
} catch {
  if (Get-Process -Id ([int]$childPid) -ErrorAction SilentlyContinue) { Stop-Process -Id ([int]$childPid) -Force -ErrorAction SilentlyContinue }
  if (Test-Path -LiteralPath $stateFile) { Remove-Item -LiteralPath $stateFile -Force }
  throw
}
