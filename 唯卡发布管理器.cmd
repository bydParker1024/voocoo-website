@echo off
setlocal
where python.exe >nul 2>nul
if not %errorlevel%==0 (
  echo 未找到 Python。请先安装带 Tkinter 的 Python 3，随后重试。
  pause
  exit /b 1
)
python.exe -c "import tkinter" >nul 2>nul
if not %errorlevel%==0 (
  echo 当前 Python 缺少 Tkinter，无法启动图形界面。
  pause
  exit /b 1
)
where pythonw.exe >nul 2>nul
if %errorlevel%==0 (
  start "" pythonw.exe "%~dp0scripts\release-manager-gui.py"
  exit /b 0
)
python.exe "%~dp0scripts\release-manager-gui.py"
if not %errorlevel%==0 pause
