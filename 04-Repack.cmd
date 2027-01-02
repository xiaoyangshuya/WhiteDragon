@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0" || exit /b 1
set "SHELL_EXE=powershell.exe"
where.exe pwsh.exe >nul 2>&1 && set "SHELL_EXE=pwsh.exe"
"%SHELL_EXE%" -NoProfile -File ".\Pack.ps1"
if errorlevel 1 (
  echo.
  echo [WhiteDragon] 打包脚本执行失败（此为开发构建入口，日常使用无需运行）。
  echo 若提示执行策略阻止脚本运行，可在确认代码来源后安装 PowerShell 7 或按所在组织策略运行，切勿降低全局安全策略。
  if /i not "%~1"=="check" pause
  exit /b 1
)
if /i not "%~1"=="check" pause
