@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if not exist "WhiteDragon.exe" (
  echo [WhiteDragon] Missing WhiteDragon.exe. Extract the full release ZIP first.
  pause
  exit /b 2
)
"%~dp0WhiteDragon.exe" diagnose --open
set "result=%errorlevel%"
pause
exit /b %result%
