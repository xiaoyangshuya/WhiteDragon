@echo off
if /i "%~1"=="check" (
  call "%~dp0desktop-test\Start.cmd" check
) else (
  call "%~dp0desktop-test\Start.cmd"
)
