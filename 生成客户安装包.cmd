@echo off
chcp 65001 >nul
cd /d "%~dp0"
set "offline=%~dp0..\weika-phase2-delivery\offline-v1.06"
set "out=%~dp0..\weika-phase2-delivery\installer-v1.06"
if not exist "%out%\." (
  echo 未找到已有安装包输出目录，请检查 weika-phase2-delivery。
  pause
  exit /b 1
)
echo 正在生成新版安装程序，输出目录沿用原有目录，版本以生成的文件名为准。
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0installer\build-installer.ps1" -CurrentSource -OfflineDir "%offline%" -ReleaseDir "%out%"
if errorlevel 1 (
  echo 安装包生成失败，请查看上方报错。
  pause
  exit /b 1
)
echo 安装包已生成。客户网站资源包独立保存，不包含在安装程序中。
pause
