@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if /i "%~1"=="check" goto check
node -e "process.exit(+process.versions.node.split('.')[0]>=22?0:1)"
if errorlevel 1 (
 echo Please install Node.js 22 or newer and restart this launcher.
 goto failure
)
echo [%time%] START v2>>"status.log"
echo [1/3] White Dragon 0.9.1-rc5
echo Log: "%CD%\status.log"
if not exist "DragonStudio.exe" goto missing
"DragonStudio.exe" check >>"check-console.log" 2>&1
if errorlevel 1 goto preflight
echo [%time%] Preflight passed. Requesting package activation.>>"status.log"
echo [2/3] Requesting Windows package activation...
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File ".\Activate.ps1" 2>>"launcher-error.log"
if errorlevel 1 goto failure
rem Successful launch requires no console.
exit /b 0
:check
echo [%time%] Self-test only>>"check.log"
"DragonStudio.exe" check
exit /b %errorlevel%
:preflight
echo [%time%] Preflight failed; see check.log and check-console.log>>"status.log"
goto failure
:missing
echo [%time%] DragonStudio.exe not found>>"status.log"
:failure
echo Start failed or was canceled. See status.log and launcher-error.log.
pause
exit /b 1
