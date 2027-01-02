@echo off
setlocal
call "%~dp0desktop-test\Restore.cmd" %*
exit /b %errorlevel%
