@echo off
cd /d "%~dp0" || exit /b 1
powershell.exe -NoProfile -File ".\Measure-Scene.ps1"
pause
