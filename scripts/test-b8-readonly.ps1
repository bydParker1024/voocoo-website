param([Parameter(Mandatory=$true)][string]$Program, [Parameter(Mandatory=$true)][string]$Resource, [Parameter(Mandatory=$true)][string]$UserData)
$ErrorActionPreference = 'Stop'
$programPath = (Resolve-Path -LiteralPath $Program).Path
$tempRoot = [System.IO.Path]::GetFullPath($env:TEMP).TrimEnd('\') + '\'
if (-not $programPath.StartsWith($tempRoot, [System.StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path (Join-Path $programPath 'runtime-components.json'))) { throw '只读测试只允许使用临时离线目录' }
$originalAcl = Get-Acl -LiteralPath $programPath
$acl = Get-Acl -LiteralPath $programPath
$identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$rule = [System.Security.AccessControl.FileSystemAccessRule]::new($identity, 'Write,Delete', 'ContainerInherit,ObjectInherit', 'None', 'Deny')
$acl.AddAccessRule($rule)
$savedPath = $env:PATH
$savedLocal = $env:LOCALAPPDATA
$savedResource = $env:WEIKA_DATA_ROOT
try {
  Set-Acl -LiteralPath $programPath -AclObject $acl
  $env:PATH = "$env:SystemRoot\System32;$env:SystemRoot;$env:SystemRoot\System32\WindowsPowerShell\v1.0"
  $env:LOCALAPPDATA = $UserData
  $env:WEIKA_DATA_ROOT = $Resource
  $env:WEIKA_OFFLINE = '1'
  $env:WEIKA_PROGRAM_ROOT = $programPath
  & (Join-Path $programPath 'runtime\node\node.exe') (Join-Path $programPath 'scripts\run-workspace-build.mjs')
  if ($LASTEXITCODE -ne 0) { throw '只读程序目录构建失败' }
  & (Join-Path $programPath 'scripts\start-offline-manager.ps1')
  if ($LASTEXITCODE -ne 0) { throw '只读程序目录管理器启动失败' }
  $gui = Get-CimInstance Win32_Process -Filter "Name='pythonw.exe'" | Where-Object { $_.CommandLine -like "*$programPath*" } | Select-Object -First 1
  if (-not $gui) { throw '未找到内置 Python GUI 进程' }
  Stop-Process -Id $gui.ProcessId
  Write-Host 'PASS: read-only program directory, bundled build, bundled GUI'
} finally {
  Set-Acl -LiteralPath $programPath -AclObject $originalAcl
  $env:PATH = $savedPath
  $env:LOCALAPPDATA = $savedLocal
  $env:WEIKA_DATA_ROOT = $savedResource
  Remove-Item Env:WEIKA_OFFLINE -ErrorAction SilentlyContinue
  Remove-Item Env:WEIKA_PROGRAM_ROOT -ErrorAction SilentlyContinue
}
