param(
  [Parameter(Mandatory=$true)][string]$OfflineDir,
  [Parameter(Mandatory=$true)][string]$ReleaseDir,
  [string]$Version = '1.0.6',
  [string]$Compiler = "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe"
)
$ErrorActionPreference = 'Stop'
$source = (Resolve-Path -LiteralPath $OfflineDir).Path
$repo = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$out = [IO.Path]::GetFullPath($ReleaseDir)
if ($out.StartsWith($repo + '\', [StringComparison]::OrdinalIgnoreCase)) { throw '安装包输出必须位于源码目录之外' }
foreach ($required in @('runtime\python\pythonw.exe', 'runtime\node\node.exe', 'runtime-components.json', '启动唯卡网站管理.vbs')) {
  if (-not (Test-Path -LiteralPath (Join-Path $source $required) -PathType Leaf)) { throw "离线运行目录缺少：$required" }
}
if (Test-Path -LiteralPath (Join-Path $source '.weika-offline-incomplete')) { throw '离线运行目录尚未组装完成' }
# Refuse stale offline assemblies, even when their runtime metadata is valid.
foreach ($rel in @('public\police-record.svg','lib\product-features.ts','components\product-catalog.tsx','app\page.tsx','app\globals.css','components\site-chrome.tsx','tools\content-editor\server.mjs','tools\content-editor\adapter.mjs','tools\content-editor\exchange.mjs','tools\content-editor\editor.js','tools\content-editor\editor.css','tools\content-editor\index.html','scripts\workspace-paths.mjs','scripts\run-workspace-build.mjs','scripts\package-deployment-release.mjs','scripts\package-release.mjs','scripts\copy-current-assets.mjs','scripts\start-editor.ps1','scripts\local-editor-service.ps1','scripts\start-dev.ps1','scripts\static-preview-server.mjs','scripts\release-manager-gui.py','package.json','package-lock.json')) {
  $offlineFile = Join-Path $source $rel
  if (!(Test-Path -LiteralPath $offlineFile -PathType Leaf) -or (Get-FileHash -LiteralPath $offlineFile).Hash -ne (Get-FileHash -LiteralPath (Join-Path $repo $rel)).Hash) {
    throw "离线目录缺失文件或版本过旧，请重新组装：$rel"
  }
}
Push-Location $source
try {
  & (Join-Path $source 'runtime\node\node.exe') --input-type=module -e "import {zipSync,unzipSync} from 'fflate'; import 'typescript'; import 'sharp'; unzipSync(zipSync({}));"
  if ($LASTEXITCODE -ne 0) { throw '离线编辑器或网站构建依赖不完整' }
} finally { Pop-Location }
if (-not (Test-Path -LiteralPath $Compiler -PathType Leaf)) { throw "找不到 Inno Setup 编译器：$Compiler" }
if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw '版本号应为 x.y.z' }
New-Item -ItemType Directory -Path $out -Force | Out-Null
$exe = Join-Path $out '唯卡网站管理器安装.exe'
if (Test-Path -LiteralPath $exe) { throw "拒绝覆盖已有安装包：$exe" }
& $Compiler /Q "/DOfflineDir=$source" "/DReleaseDir=$out" "/DAppVersion=$Version" (Join-Path $PSScriptRoot 'WeikaManager.iss')
if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $exe)) { throw '安装包编译失败' }
$item = Get-Item -LiteralPath $exe
$hash = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash
Write-Host "安装包：$exe"
Write-Host "字节：$($item.Length)"
Write-Host "SHA-256：$hash"
