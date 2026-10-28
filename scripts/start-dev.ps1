$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'local-web-service.ps1')
$nodeHome = Join-Path $projectDir 'tools\node22\node-v22.23.2-win-x64\node-v22.23.2-win-x64'
if (Test-Path -LiteralPath (Join-Path $nodeHome 'node.exe')) { $env:PATH = "$nodeHome;$env:PATH" }
$node = (Get-Command node.exe -ErrorAction Stop).Source
$existing = Get-PhaseWebState
if ($existing.web -eq 'invalid') { throw '网页进程记录无效，请检查 scripts/.local-web-state.json；未停止任何进程。' }
if ($existing.web -eq 'running') {
  try { $selectedRoot = (& $node --input-type=module -e "import { dataRoot } from './scripts/data-paths.mjs'; process.stdout.write(dataRoot)" 2>&1 | Out-String).Trim() }
  catch { throw '客户数据目录无效或资源格式不兼容，请在管理器检查所选资源目录。' }
  if ($LASTEXITCODE -ne 0) { throw "客户数据目录无效：$selectedRoot" }
  $runningRoot = (Get-Content -LiteralPath $stateFile -Raw -Encoding UTF8 | ConvertFrom-Json).dataRoot
  if ($runningRoot -ne $selectedRoot) { throw "网页正在使用其他或未知数据目录：$runningRoot。请先停止网页。" }
  $url = "http://127.0.0.1:$($existing.port)/"
  if (-not $env:WEIKA_NO_OPEN) { Start-Process $url | Out-Null }
  Write-Host "当前项目网页已运行：$url"
  exit 0
}
if ($existing.web -eq 'starting') { throw "当前项目网页仍在启动：端口 $($existing.port)，请稍后重试。" }
$npm = (Get-Command npm.cmd -ErrorAction Stop).Source
$cli = Join-Path $projectDir 'node_modules\vinext\dist\cli.js'
if (-not (Test-Path -LiteralPath $cli)) { throw "网页依赖缺失：$cli" }
try { $dataRoot = (& $node --input-type=module -e "import { dataRoot } from './scripts/data-paths.mjs'; process.stdout.write(dataRoot)" 2>&1 | Out-String).Trim() }
catch { throw '客户数据目录无效或资源格式不兼容，请在管理器检查所选资源目录。' }
if ($LASTEXITCODE -ne 0) { throw "客户数据目录无效：$dataRoot" }
$port = $null
for ($candidate=3100; $candidate -le 3199; $candidate++) {
  $probe = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback,$candidate)
  try { $probe.Start(); $port=$candidate; break } catch [System.Net.Sockets.SocketException] { } finally { $probe.Stop() }
}
if (-not $port) { throw '3100–3199 均已占用，请关闭不需要的程序后重试。' }
Push-Location $projectDir
try { & $npm run predev; if ($LASTEXITCODE -ne 0) { throw "网页预处理失败（退出码 $LASTEXITCODE）。" } } finally { Pop-Location }
$env:WEIKA_WEB_PORT = [string]$port
$logOut = Join-Path $PSScriptRoot '.local-web-stdout.log'
$logErr = Join-Path $PSScriptRoot '.local-web-stderr.log'
$process = Start-Process -FilePath $node -ArgumentList @('"'+$cli+'"','dev','--host','127.0.0.1','--port',[string]$port) -WorkingDirectory $projectDir -WindowStyle Hidden -RedirectStandardOutput $logOut -RedirectStandardError $logErr -PassThru
try {
  $target = Get-CimInstance Win32_Process -Filter "ProcessId = $($process.Id)" -ErrorAction Stop
  $stateJson = @{project=$projectDir;port=$port;pid=$process.Id;started=$target.CreationDate.ToUniversalTime().ToString('o');dataRoot=$dataRoot} | ConvertTo-Json -Compress
  [System.IO.File]::WriteAllText($stateFile, $stateJson, [System.Text.UTF8Encoding]::new($false))
  $url = "http://127.0.0.1:$port/"
  for ($i=0; $i -lt 30; $i++) {
    $process.Refresh()
    if ($process.HasExited) { throw "网页进程退出（代码 $($process.ExitCode)）：$(Get-Content -LiteralPath $logErr -Tail 8 -ErrorAction SilentlyContinue | Out-String)" }
    $status=Get-PhaseWebState
    if ($status.web -eq 'running') {
      if (-not $env:WEIKA_NO_OPEN) { Start-Process $url | Out-Null }
      Write-Host "当前项目网页正在运行：$url"
      exit 0
    }
    Start-Sleep -Seconds 1
  }
  throw "网页在端口 $port 启动超时；日志：$logErr"
} catch {
  $process.Refresh()
  if (-not $process.HasExited) { Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue }
  if (Test-Path -LiteralPath $stateFile) { Remove-Item -LiteralPath $stateFile -Force }
  throw
}
