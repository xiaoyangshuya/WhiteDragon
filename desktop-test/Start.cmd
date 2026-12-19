@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if /i "%~1"=="check" goto check
node -e "process.exit(+process.versions.node.split('.')[0]>=22?0:1)"
if errorlevel 1 (
 echo Please install Node.js 22 or newer and restart this launcher.
 goto failure
)
call "..\WallpaperStudio\Launch.cmd" --background
if errorlevel 1 goto failure
echo [%time%] START v2>>"status.log"
echo [1/3] White Dragon 0.9.0-rc5
echo Log: "%CD%\status.log"
if not exist "DragonStudio.exe" goto missing
"DragonStudio.exe" check >>"check-console.log" 2>&1
if errorlevel 1 goto preflight
echo [%time%] Preflight passed. Requesting package activation.>>"status.log"
echo [2/3] Requesting Windows package activation...
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; function LogStep($s){Write-Host $s;Add-Content -LiteralPath '.\status.log' -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss.fff')+' [launcher] '+$s) -Encoding UTF8};try{ $hostFile=Join-Path (Get-Location).Path 'DragonStudio.exe';if(Get-Process -Name ChatGPT -ErrorAction SilentlyContinue | Where-Object {$_.Path -like '*\OpenAI.Codex_*\app\ChatGPT.exe'}){LogStep 'ChatGPT is already running. Quit from the tray first.';exit 4};LogStep 'Invoking package host v2';$before=(Get-Item '.\status.log').Length;Invoke-CommandInDesktopPackage -PackageFamilyName 'OpenAI.Codex_2p2nqsd0c76g0' -AppId App -Command $hostFile -Args 'desktop' -ErrorAction Stop;for($n=0;$n -lt 20;$n++){Start-Sleep -Milliseconds 500;if((Get-Item '.\status.log').Length -gt $before){break}};if((Get-Item '.\status.log').Length -le $before){LogStep 'No host acknowledgement after 10 seconds';exit 5};Write-Host '[3/3] Host acknowledged. Monitoring for 25 seconds.';for($n=0;$n -lt 25;$n++){Start-Sleep -Seconds 1;$tail=Get-Content '.\status.log' -Tail 1 -Encoding UTF8;if($tail -match 'active=[1-9]|Stopped:|Already running|Invalid argument|Unexpected startup|Desktop exited|path check failed'){break}};Get-Content '.\status.log' -Encoding UTF8 -Tail 9}catch{LogStep ('Package start failed: '+$_.Exception.Message);exit 1}" 2>>"launcher-error.log"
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

