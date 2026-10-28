$projectDir = Split-Path -Parent $PSScriptRoot
$localBase = if ($env:LOCALAPPDATA) { $env:LOCALAPPDATA } else { Join-Path $env:USERPROFILE 'AppData\Local' }
$bytes = [System.Text.Encoding]::UTF8.GetBytes(([IO.Path]::GetFullPath($projectDir)).ToLowerInvariant())
$sha = [Security.Cryptography.SHA256]::Create()
try { $key = ([BitConverter]::ToString($sha.ComputeHash($bytes)).Replace('-', '')).Substring(0,20).ToLowerInvariant() }
finally { $sha.Dispose() }
$runtimeRoot = Join-Path $localBase "VooCoo\Weika\runtime\$key"
$logRoot = Join-Path $localBase "VooCoo\Weika\logs\$key"
