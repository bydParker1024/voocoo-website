@echo off
setlocal
set "PROJECT_DIR=%~dp0"
cd /d "%PROJECT_DIR%"

for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":4310" ^| findstr "LISTENING"') do taskkill /pid %%p /f >nul 2>&1
timeout /t 1 /nobreak >nul
start "VooCoo Content Editor" http://127.0.0.1:4310/
npm.cmd run editor
set "RESULT=%ERRORLEVEL%"
if not "%RESULT%"=="0" pause
exit /b %RESULT%
