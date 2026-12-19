@echo off
setlocal
cd /d "%~dp0" || exit /b 1
echo [%date% %time%] RESTORE requested>>"status.log"
(echo restore) >"stop.flag" || (
 echo Cannot write stop.flag. Check folder permissions.
 exit /b 1
)
echo Restore requested. This does not start ChatGPT.
if /i not "%~1"=="check" timeout /t 5
exit /b 0
