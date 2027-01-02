@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if not exist "..\WhiteDragon.exe" (
  echo [WhiteDragon] Missing ..\WhiteDragon.exe. Extract the full release ZIP first.
  pause
  exit /b 2
)
if /i "%~1"=="check" goto check
if not "%~1"=="" exit /b 2
"%~dp0..\WhiteDragon.exe" restore
set "result=%errorlevel%"
if not "%result%"=="0" pause
exit /b %result%
:check
"%~dp0..\WhiteDragon.exe" restore --check
exit /b %errorlevel%
