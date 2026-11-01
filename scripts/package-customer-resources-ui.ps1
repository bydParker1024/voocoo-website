$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
$project = Split-Path -Parent $PSScriptRoot
$candidate = Join-Path $env:APPDATA 'VooCoo\Weika\customer-data.json'
if (Test-Path $candidate) {
  try { $saved = (Get-Content $candidate -Raw -Encoding UTF8 | ConvertFrom-Json).dataRoot; Write-Host "管理器当前候选资源目录：$saved（必须重新选择并确认）" } catch { }
}
$dialog = New-Object System.Windows.Forms.FolderBrowserDialog
$dialog.Description = '选择当前网站资源目录（不会修改源目录）'
if ($dialog.ShowDialog() -ne 'OK') { throw '已取消选择资源目录' }
$source = $dialog.SelectedPath
Write-Host "本次资源来源：$source"
$python = if (Test-Path (Join-Path $project 'runtime\python\python.exe')) { Join-Path $project 'runtime\python\python.exe' } else { (Get-Command python.exe -ErrorAction Stop).Source }
& $python (Join-Path $PSScriptRoot 'package-customer-resources.py') $source (Join-Path $env:TEMP 'weika-inspect-only.zip') inspect --inspect-only
if ($LASTEXITCODE -ne 0) { throw '所选资源检查失败' }
$answer = [System.Windows.Forms.MessageBox]::Show("确认从此目录生成完整网站资源包？`n$source", '核对资源来源', 'OKCancel', 'Question')
if ($answer -ne 'OK') { throw '已取消打包' }
$save = New-Object System.Windows.Forms.SaveFileDialog
$save.Title = '选择网站资源 ZIP 保存位置'
$save.Filter = 'ZIP 文件 (*.zip)|*.zip'
$save.FileName = '唯卡网站资源包-v1.zip'
if ($save.ShowDialog() -ne 'OK') { throw '已取消选择输出位置' }
$version = [IO.Path]::GetFileNameWithoutExtension($save.FileName) -replace '^唯卡网站资源包-', ''
& $python (Join-Path $PSScriptRoot 'package-customer-resources.py') $source $save.FileName $version --confirmed-source
if ($LASTEXITCODE -ne 0) { throw '资源包生成失败，详见上方错误' }
Start-Process explorer.exe -ArgumentList ('/select,"' + $save.FileName + '"')
