param(
  [Parameter(Mandatory=$true)][string]$Output,
  [Parameter(Mandatory=$true)][string]$PythonRoot,
  [Parameter(Mandatory=$true)][string]$NodeExe,
  [switch]$Resume
)
$ErrorActionPreference = 'Stop'
$program = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$outputPath = [System.IO.Path]::GetFullPath($Output)
if (Test-Path -LiteralPath $outputPath) {
  if (-not $Resume -or -not (Test-Path -LiteralPath (Join-Path $outputPath '.weika-offline-incomplete'))) { throw "目标目录已存在，拒绝覆盖：$outputPath" }
}
if ($outputPath.StartsWith($program + '\', [System.StringComparison]::OrdinalIgnoreCase)) { throw '运行目录必须位于源码目录外' }
$pythonRootPath = (Resolve-Path -LiteralPath $PythonRoot).Path
$nodePath = (Resolve-Path -LiteralPath $NodeExe).Path
foreach ($file in @((Join-Path $pythonRootPath 'python.exe'), (Join-Path $pythonRootPath 'pythonw.exe'), $nodePath)) {
  if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw "运行组件缺失：$file" }
  $signature = Get-AuthenticodeSignature -LiteralPath $file
  if ($signature.Status -ne 'Valid') { throw "运行组件签名无效：$file" }
  $publisher = if ($file -eq $nodePath) { 'OpenJS Foundation' } else { 'Python Software Foundation' }
  if ($signature.SignerCertificate.Subject -notlike "*$publisher*") { throw "运行组件发行者不符：$file" }
}
$pythonVersion = & (Join-Path $pythonRootPath 'python.exe') --version
$nodeVersion = & $nodePath --version
if ($pythonVersion -notmatch '^Python 3\.12\.' -or $nodeVersion -ne 'v24.13.0') { throw "运行组件版本不兼容：$pythonVersion / $nodeVersion" }
$licenseSource = Join-Path $program 'licenses\node-v24.13.0-LICENSE.txt'
$licenseText = [IO.File]::ReadAllText($licenseSource, [Text.Encoding]::UTF8).Replace("`r`n", "`n")
$licenseBytes = [Text.Encoding]::UTF8.GetBytes($licenseText)
$licenseHash = [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($licenseBytes)).Replace('-', '')
if ($licenseHash -ne '537308465103A306D0E3EECF42632B4FF1B48AAAEC044E9FC10A78C81FD00B34') { throw 'Node 官方许可证文件校验失败' }
New-Item -ItemType Directory -Path $outputPath -Force | Out-Null
Set-Content -LiteralPath (Join-Path $outputPath '.weika-offline-incomplete') -Value 'Assembly in progress' -Encoding UTF8
try {
  & robocopy $program $outputPath /E /XJ /R:1 /W:1 /XD .git node_modules public checks dist .wrangler .vinext .vite .next __pycache__ downloads node22 /XF .git .env* *.log *.zip test-*.py test-*.mjs test-*.ps1 一键生成网站资源包.cmd package-customer-resources.py package-customer-resources-ui.ps1 | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "复制程序文件失败：$LASTEXITCODE" }
  & (Join-Path $pythonRootPath 'python.exe') (Join-Path $PSScriptRoot 'copy-required-public.py') $program $outputPath
  if ($LASTEXITCODE -ne 0) { throw '复制必要静态资源失败' }
  $worktreePointer = Join-Path $outputPath '.git'
  if (Test-Path -LiteralPath $worktreePointer -PathType Leaf) { Remove-Item -LiteralPath $worktreePointer -Force }
  & robocopy (Join-Path $program 'node_modules') (Join-Path $outputPath 'node_modules') /E /XJ /R:1 /W:1 | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "复制网站依赖失败：$LASTEXITCODE" }
  $pyTarget = Join-Path $outputPath 'runtime\python'
  New-Item -ItemType Directory -Path $pyTarget -Force | Out-Null
  foreach ($name in @('DLLs', 'Lib', 'tcl')) {
    & robocopy (Join-Path $pythonRootPath $name) (Join-Path $pyTarget $name) /E /XJ /R:1 /W:1 /XD site-packages __pycache__ test tests | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "复制 Python $name 失败：$LASTEXITCODE" }
  }
  foreach ($file in Get-ChildItem -LiteralPath $pythonRootPath -File | Where-Object { $_.Extension -in '.exe', '.dll', '.txt' }) {
    Copy-Item -LiteralPath $file.FullName -Destination (Join-Path $pyTarget $file.Name)
  }
  $nodeTarget = Join-Path $outputPath 'runtime\node'
  New-Item -ItemType Directory -Path $nodeTarget -Force | Out-Null
  Copy-Item -LiteralPath $nodePath -Destination (Join-Path $nodeTarget 'node.exe')
  [IO.File]::WriteAllBytes((Join-Path $nodeTarget 'LICENSE.txt'), $licenseBytes)
  & (Join-Path $pyTarget 'python.exe') -c 'import tkinter; import tkinter.ttk; import ssl; import zipfile'
  if ($LASTEXITCODE -ne 0) { throw '内置 Python/Tk 验证失败' }
  & (Join-Path $nodeTarget 'node.exe') --version
  $files = Get-ChildItem -LiteralPath (Join-Path $outputPath 'runtime') -Recurse -File
  $checksums = @{}
  foreach ($name in @('python\python.exe', 'python\pythonw.exe', 'python\python312.dll', 'node\node.exe')) {
    $checksums[$name] = (Get-FileHash -LiteralPath (Join-Path $outputPath "runtime\$name") -Algorithm SHA256).Hash
  }
  $metadata = [ordered]@{ format = 1; python = $pythonVersion; node = $nodeVersion; pythonSigner = (Get-AuthenticodeSignature (Join-Path $pythonRootPath 'python.exe')).SignerCertificate.Subject; nodeSigner = (Get-AuthenticodeSignature $nodePath).SignerCertificate.Subject; licenses = @{ python = 'runtime/python/LICENSE.txt'; node = 'runtime/node/LICENSE.txt' }; checksums = $checksums }
  $metadata | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $outputPath 'runtime-components.json') -Encoding utf8
  Remove-Item -LiteralPath (Join-Path $outputPath '.weika-offline-incomplete')
  Write-Host "离线运行目录：$outputPath"
  Write-Host "内置运行组件字节：$(($files | Measure-Object -Property Length -Sum).Sum)"
} catch {
  Write-Host "组装未完成，请检查目标目录：$outputPath" -ForegroundColor Red
  throw
}
