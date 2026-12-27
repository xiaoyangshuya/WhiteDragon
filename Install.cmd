@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "SHELL_EXE=powershell.exe"
where.exe pwsh.exe >nul 2>&1 && set "SHELL_EXE=pwsh.exe"
if /i "%~1"=="check" (
  "%SHELL_EXE%" -NoProfile -File ".\Install.ps1" -CheckOnly
) else (
  "%SHELL_EXE%" -NoProfile -File ".\Install.ps1"
)
if errorlevel 1 (
 echo Installation incomplete. Check the message above.
 if /i not "%~1"=="check" pause
 exit /b 1
)
if /i not "%~1"=="check" pause
