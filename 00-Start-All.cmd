@echo off
setlocal
call "%~dp001-Start.cmd" %*
exit /b %errorlevel%
