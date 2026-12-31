@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if /i "%~1"=="check" goto check
if not "%~1"=="" exit /b 2
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File ".\Restore.ps1"
set "result=%errorlevel%"
if not "%result%"=="0" pause
exit /b %result%
:check
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File ".\Restore.ps1" -SelfTest
exit /b %errorlevel%
