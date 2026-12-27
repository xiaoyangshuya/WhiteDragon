@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "SHELL_EXE=powershell.exe"
where.exe pwsh.exe >nul 2>&1 && set "SHELL_EXE=pwsh.exe"
"%SHELL_EXE%" -NoProfile -File ".\Pack.ps1"
if errorlevel 1 (
 echo Packaging failed. Check the message above.
 if not "%~1"=="check" pause
 exit /b 1
)
if not "%~1"=="check" pause
