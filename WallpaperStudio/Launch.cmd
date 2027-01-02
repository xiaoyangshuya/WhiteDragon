@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if not exist "..\WhiteDragon.exe" (
  echo [WhiteDragon] Missing ..\WhiteDragon.exe. Extract the full release ZIP first.
  if /i not "%~1"=="--background" pause
  exit /b 2
)
"%~dp0..\WhiteDragon.exe" wallpapers %~1
set "result=%errorlevel%"
if not "%result%"=="0" (
  if /i not "%~1"=="--background" pause
)
exit /b %result%
