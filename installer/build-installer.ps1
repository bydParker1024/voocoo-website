param(
  [Parameter(Mandatory=$true)][string]$OfflineDir,
  [Parameter(Mandatory=$true)][string]$ReleaseDir,
  [switch]$CurrentSource,
  [string]$Version,
  [string]$Compiler = "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe"
)
$ErrorActionPreference = 'Stop'
$source = (Resolve-Path -LiteralPath $OfflineDir).Path
$repo = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$info = Get-Content -LiteralPath (Join-Path $repo 'scripts\manager-version.json') -Encoding UTF8 -Raw | ConvertFrom-Json
if ($Version -and $Version -ne $info.version) { throw '请统一在 scripts/manager-version.json 中指定版本。' }
$Version = $info.version
$out = [IO.Path]::GetFullPath($ReleaseDir)
if ($out.StartsWith($repo + '\', [StringComparison]::OrdinalIgnoreCase)) { throw '安装包输出必须位于源码目录之外' }
foreach ($required in @('runtime\python\pythonw.exe', 'runtime\node\node.exe', 'runtime-components.json', '启动唯卡网站管理.vbs')) {
  if (-not (Test-Path -LiteralPath (Join-Path $source $required) -PathType Leaf)) { throw "离线运行目录缺少：$required" }
}
if (Test-Path -LiteralPath (Join-Path $source '.weika-offline-incomplete')) { throw '离线运行目录尚未组装完成' }
$program = $source
$defines = @()
if ($CurrentSource) {
  $program = $repo
  $defines += "/DCurrentSource=$repo"
  $meta = Get-Content -LiteralPath (Join-Path $source 'runtime-components.json') -Raw -Encoding UTF8 | ConvertFrom-Json
  foreach ($name in @('node\node.exe','python\python.exe','python\pythonw.exe','python\python312.dll')) {
    if ((Get-FileHash -LiteralPath (Join-Path $source "runtime\$name")).Hash -ne $meta.checksums.$name) { throw "运行组件校验失败：$name" }
  }
  foreach ($file in Get-ChildItem -LiteralPath (Join-Path $source 'public') -File -Recurse) {
    $relative = $file.FullName.Substring($source.Length+1)
    if ((Get-FileHash -LiteralPath $file.FullName).Hash -ne (Get-FileHash -LiteralPath (Join-Path $repo $relative)).Hash) { throw "离线素材不匹配：$relative" }
  }
  if (!(Test-Path -LiteralPath (Join-Path $source 'public\police-record.svg'))) { throw '缺少公安备案图标' }
} else {
# Refuse stale offline assemblies, even when their runtime metadata is valid.
foreach ($rel in @('.openai\hosting.json','vite.config.ts','scripts\manager-version.json','scripts\resource-format.mjs','public\police-record.svg','lib\product-features.ts','components\product-catalog.tsx','app\page.tsx','app\globals.css','components\site-chrome.tsx','tools\content-editor\server.mjs','tools\content-editor\adapter.mjs','tools\content-editor\exchange.mjs','tools\content-editor\editor.js','tools\content-editor\editor.css','tools\content-editor\index.html','scripts\workspace-paths.mjs','scripts\run-workspace-build.mjs','scripts\package-deployment-release.mjs','scripts\package-release.mjs','scripts\copy-current-assets.mjs','scripts\start-editor.ps1','scripts\local-editor-service.ps1','scripts\start-dev.ps1','scripts\static-preview-server.mjs','scripts\release-manager-gui.py','package.json','package-lock.json')) {
  $offlineFile = Join-Path $source $rel
  if (!(Test-Path -LiteralPath $offlineFile -PathType Leaf) -or (Get-FileHash -LiteralPath $offlineFile).Hash -ne (Get-FileHash -LiteralPath (Join-Path $repo $rel)).Hash) {
    throw "离线目录缺失文件或版本过旧，请重新组装：$rel"
  }
}
}
$hostingFile = Join-Path $program '.openai\hosting.json'
if (!(Test-Path -LiteralPath $hostingFile -PathType Leaf)) { throw "缺少预览和发布必需的构建配置：$hostingFile" }
$hosting = Get-Content -LiteralPath $hostingFile -Raw -Encoding UTF8 | ConvertFrom-Json
if (!$hosting -or $hosting.PSObject.Properties.Name -notcontains 'd1' -or $hosting.PSObject.Properties.Name -notcontains 'r2') { throw "构建配置格式错误：$hostingFile" }
Push-Location $program
try {
  & (Join-Path $source 'runtime\node\node.exe') --input-type=module -e "import {zipSync,unzipSync} from 'fflate'; import 'typescript'; import 'sharp'; unzipSync(zipSync({}));"
  if ($LASTEXITCODE -ne 0) { throw '离线编辑器或网站构建依赖不完整' }
} finally { Pop-Location }
if (-not (Test-Path -LiteralPath $Compiler -PathType Leaf)) { throw "找不到 Inno Setup 编译器：$Compiler" }
if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw '版本号应为 x.y.z' }
New-Item -ItemType Directory -Path $out -Force | Out-Null
$baseName = if ($CurrentSource) { "唯卡网站管理器安装-$($info.display)-$(Get-Date -Format yyyyMMdd-HHmmss)" } else { '唯卡网站管理器安装' }
$exe = Join-Path $out "$baseName.exe"
if (Test-Path -LiteralPath $exe) { throw "拒绝覆盖已有安装包：$exe" }
& $Compiler /Q "/F$baseName" @defines "/DOfflineDir=$source" "/DReleaseDir=$out" "/DAppVersion=$Version" "/DDisplayVersion=$($info.display)" (Join-Path $PSScriptRoot 'WeikaManager.iss')
if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $exe)) { throw '安装包编译失败' }
$item = Get-Item -LiteralPath $exe
$hash = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash
Write-Host "安装包：$exe"
Write-Host "字节：$($item.Length)"
Write-Host "SHA-256：$hash"
