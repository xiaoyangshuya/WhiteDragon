@echo off
setlocal
cd /d "%~dp0"
set "MODE=%~1"
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop';$node=(Get-Command node.exe).Source;$a=@('server.cjs');if($env:MODE -eq '--manual'){$a+='--manual'};Start-Process -FilePath $node -ArgumentList $a -WorkingDirectory (Get-Location).Path -WindowStyle Hidden"
if errorlevel 1 (
 echo Wallpaper Studio needs Node.js 22 or newer.
 if not "%MODE%"=="--background" pause
 exit /b 1
)
