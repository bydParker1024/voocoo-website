$ErrorActionPreference = 'Stop'
$projectDir = Split-Path -Parent $PSScriptRoot
$existingNode = Join-Path $projectDir 'tools\node22\node-v22.23.2-win-x64\node-v22.23.2-win-x64'
if (Test-Path -LiteralPath (Join-Path $existingNode 'node.exe')) { $env:PATH = "$existingNode;$env:PATH" }
$port = 3000
$url = "http://localhost:$port/"
$lanIp = $null
$networkConfigs = Get-NetIPConfiguration | Where-Object {
  $_.IPv4Address -and $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up'
} | Sort-Object @{ Expression = {
  if ($_.InterfaceAlias -match 'Wi-?Fi|Wireless|WLAN') { 0 }
  elseif ($_.InterfaceAlias -match 'Ethernet') { 1 }
  else { 2 }
} }
foreach ($config in $networkConfigs) {
  $candidate = $config.IPv4Address.IPAddress | Where-Object {
    $_ -match '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[0-1])\.)'
  } | Select-Object -First 1
  if ($candidate) {
    $lanIp = $candidate
    break
  }
}

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host 'ERROR: Node.js 22 or later was not found.' -ForegroundColor Red
  exit 1
}

$status = & (Join-Path $PSScriptRoot 'local-dev-status.ps1') | ConvertFrom-Json
if ($status.web -eq 'occupied') {
  Write-Host "ERROR: Port $port is used by another program. Nothing was stopped." -ForegroundColor Red
  exit 2
}

$command = 'cd /d "' + $projectDir + '" && npm run dev -- --host 0.0.0.0 --port ' + $port
# Keep the dev-server console visible so a real crash is diagnosable instead of
# looking like an unexplained localhost outage in the browser.
if ($status.web -eq 'stopped') {
  if (-not (Test-Path -LiteralPath (Join-Path $projectDir 'node_modules\vinext'))) {
    Write-Host '错误：网页开发依赖缺失，请在项目目录安装 npm 依赖。' -ForegroundColor Red
    exit 1
  }
  Start-Process -FilePath $env:ComSpec -ArgumentList '/k', $command | Out-Null
}

$ready = $false
for ($i = 0; $i -lt 30; $i++) {
  try {
    $response = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 1
    if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 400) {
      $ready = $true
      break
    }
  } catch {
    Start-Sleep -Seconds 1
  }
}

if (-not $ready) {
  Write-Host 'ERROR: The development server did not become available. Check the service window.' -ForegroundColor Red
  exit 3
}

Start-Process $url
Write-Host ''
Write-Host '电脑访问：' -ForegroundColor Cyan
Write-Host $url -ForegroundColor Green
if ($lanIp) {
  Write-Host '手机访问：' -ForegroundColor Cyan
  Write-Host "http://${lanIp}:$port/" -ForegroundColor Green
} else {
  Write-Host '手机访问：未自动获取局域网 IPv4，请执行 ipconfig 查看 IPv4 地址。' -ForegroundColor Yellow
}
