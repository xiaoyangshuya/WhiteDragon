@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if not exist "WhiteDragon.exe" (
  echo [WhiteDragon] Missing WhiteDragon.exe. Extract the full release ZIP first.
  if /i not "%~1"=="check" pause
  exit /b 2
)
if /i "%~1"=="check" goto check
"%~dp0WhiteDragon.exe" install %*
set "result=%errorlevel%"
pause
exit /b %result%
:check
"%~dp0WhiteDragon.exe" install --check
exit /b %errorlevel%
