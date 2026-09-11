@echo off
setlocal
set "PROJECT_DIR=%~dp0"
cd /d "%PROJECT_DIR%"
echo ========================================
echo VooCoo 唯卡官网 Release 生成工具
echo ========================================
echo.
echo 请输入本次 Release 版本号（例如 v1.2）
set /p "RELEASE_VERSION=版本号："
powershell -NoProfile -ExecutionPolicy Bypass -File "%PROJECT_DIR%scripts\generate-release.ps1" -ReleaseVersion "%RELEASE_VERSION%"
set "RESULT=%ERRORLEVEL%"
if not "%RESULT%"=="0" pause
exit /b %RESULT%
