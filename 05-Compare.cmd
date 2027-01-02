@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0" || exit /b 1
set "SHELL_EXE=powershell.exe"
where.exe pwsh.exe >nul 2>&1 && set "SHELL_EXE=pwsh.exe"
"%SHELL_EXE%" -NoProfile -File ".\Measure-Scene.ps1"
if errorlevel 1 (
  echo.
  echo [WhiteDragon] 性能对照脚本执行失败（此为可选基准测试入口，不影响日常启动）。
  echo 若提示执行策略阻止脚本运行，可安装 PowerShell 7 或按所在组织策略运行，切勿降低全局安全策略。
)
pause
