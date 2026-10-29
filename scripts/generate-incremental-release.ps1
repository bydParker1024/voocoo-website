$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
function Confirm($message) { return [System.Windows.Forms.MessageBox]::Show($message, '唯卡发布确认', 'OKCancel', 'Warning') -eq 'OK' }
$project = Split-Path -Parent $PSScriptRoot
$root = Join-Path (Split-Path -Parent $project) 'weika-website-release'
$config = Join-Path $env:APPDATA 'VooCoo\Weika\customer-data.json'
$dataRoot = if ($env:WEIKA_DATA_ROOT) { $env:WEIKA_DATA_ROOT } elseif (Test-Path -LiteralPath $config) { (Get-Content -LiteralPath $config -Raw | ConvertFrom-Json).dataRoot } else { throw '尚未选择客户资源目录。' }
$stateDir = Join-Path $dataRoot '.weika\release-state'
$bundled = Join-Path $project 'tools\node22\node-v22.23.2-win-x64\node-v22.23.2-win-x64'
if (Test-Path (Join-Path $bundled 'node.exe')) { $env:PATH = "$bundled;$env:PATH" }
if (-not (Get-Command node -ErrorAction SilentlyContinue) -or -not (Get-Command npm -ErrorAction SilentlyContinue)) { throw '未找到 Node.js/npm，请检查项目自带运行环境。' }
if (-not (Get-Command python.exe -ErrorAction SilentlyContinue)) { throw '未找到 Python，无法执行更新包模拟应用验证。' }
Push-Location $project
try {
  Write-Host '唯卡官网｜增量 Release'
  Write-Host '1. 生成更新包  2. 确认已部署版本'
  $mode = (Read-Host '请选择 1 或 2').Trim()
  if ($mode -eq '2') {
    $deployed = (Read-Host '输入已经在服务器部署并验证的新版本号').Trim()
    if ($deployed -notmatch '^v?[0-9]+(\.[0-9]+)*(-[a-z0-9]+)?$') { throw '版本号格式无效。' }
    if (-not (Confirm "请确认服务器已部署并验证 $deployed。软件不会自动检查服务器。")) { throw '用户取消确认。' }
    $folder = Join-Path $root "$deployed-update"
    & python.exe scripts/verify-overlay-release.py (Join-Path $folder "$deployed-update.zip") $stateDir (Join-Path (Split-Path -Parent $project) '部署网站release') $root --package-only
    if ($LASTEXITCODE -ne 0) { throw '更新包或部署基准验证失败，不能确认。' }
    $deleted = Join-Path $folder 'server-delete-list.txt'
    $extra = @()
    if ((Test-Path $deleted) -and ((Get-Content $deleted).Count -gt 0)) {
      if (-not (Confirm "请确认已按待删除清单清理服务器：$deployed")) { throw '用户取消确认。' }
      $extra = @('--deletions-cleared')
    }
    & node scripts/incremental-release.mjs confirm $deployed --confirmed $root @extra
    if ($LASTEXITCODE -ne 0) { throw '确认部署版本失败。' }
    Write-Host "已确认部署版本：$deployed" -ForegroundColor Green
    exit 0
  }
  if ($mode -ne '1') { throw '请选择 1 或 2。' }
  $state = Join-Path $stateDir 'deployed.json'
  if (-not (Test-Path $state)) {
    Write-Host '尚无已确认部署基准。请先选择与服务器完全一致的历史完整 Release。'
    $base = (Read-Host '输入完整 Release 版本号').Trim()
    if ($base -notmatch '^v?[0-9]+(\.[0-9]+)*(-[a-z0-9]+)?$') { throw '版本号格式无效。' }
    $defaultSource = Join-Path (Split-Path -Parent $project) "部署网站release\$base"
    $source = (Read-Host "输入与服务器一致的完整 Release 目录（直接回车使用 $defaultSource）").Trim()
    if (-not $source) { $source = $defaultSource }
    if (-not (Test-Path -LiteralPath $source -PathType Container)) { throw "完整 Release 目录不存在：$source" }
    if (-not (Confirm "请核实服务器当前完整文件与 $base 一致。软件不会自动检查服务器。")) { throw '用户取消确认。' }
    & node scripts/incremental-release.mjs baseline $base --confirmed $source
    if ($LASTEXITCODE -ne 0) { throw '建立基准失败。' }
  }
  & node scripts/incremental-release.mjs status
  if ($LASTEXITCODE -ne 0) { throw '读取基准失败。' }
  $current = Get-Content -LiteralPath $state -Raw | ConvertFrom-Json
  if (-not (Confirm "请确认已核对宝塔当前版本 $($current.version) 和发布文件清单，且与本地记录一致。软件不会自动检查服务器。")) { throw '用户取消确认。' }
  $version = (Read-Host '输入新版本号（例如 v1.21）').Trim()
  if ($version -notmatch '^v?[0-9]+(\.[0-9]+)*(-[a-z0-9]+)?$') { throw '版本号格式无效。' }
  $target = Join-Path $root "$version-update"
  if (Test-Path $target) { throw "版本已存在：$target" }
  $build = Join-Path (Split-Path -Parent $project) '部署网站release'
  $temporary = Join-Path $build "incremental-$version"
  if (Test-Path $temporary) { throw "临时版本目录已存在，请先人工检查：$temporary" }
  Write-Host '正在执行正式构建...'
  & npm.cmd run build
  if ($LASTEXITCODE -ne 0) { throw '正式构建失败。' }
  & node scripts/package-deployment-release.mjs $temporary
  if ($LASTEXITCODE -ne 0) { throw '静态打包失败。' }
  & node scripts/incremental-release.mjs package $version $temporary $root --confirmed $current.version $current.manifestSha256
  if ($LASTEXITCODE -ne 0) { throw '增量比较失败。' }
  $stage = "$target.staging"
  $zip = Join-Path $target "$version-update.zip"
  Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $zip -CompressionLevel Optimal
  & python.exe scripts/verify-overlay-release.py $zip $stateDir $build $root --source $temporary
  if ($LASTEXITCODE -ne 0) { throw '更新包模拟应用或 Manifest 校验失败，未报告生成成功。' }
  & node scripts/incremental-release.mjs finalize $version $root
  if ($LASTEXITCODE -ne 0) { throw '待部署版本登记失败，未报告生成成功。' }
  Remove-Item -LiteralPath $stage -Recurse -Force
  Remove-Item -LiteralPath $temporary -Recurse -Force
  Write-Host "生成并验证成功：$zip" -ForegroundColor Green
  Write-Host 'ZIP 可直接在宝塔网站根目录解压覆盖。若有待删除文件，须按单独清单手动清理。' -ForegroundColor Yellow
  Start-Process -FilePath $target
} catch {
  Write-Host "错误：$($_.Exception.Message)" -ForegroundColor Red
  exit 1
} finally { Pop-Location }
