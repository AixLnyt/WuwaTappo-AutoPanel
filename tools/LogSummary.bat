@echo off
rem Summarize the app's own log (which request got 80022). Result is also saved to tools\log-summary.txt
rem NOTE: keep this file ASCII-only. cmd reads it in the OEM code page and garbles UTF-8 Chinese text.
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0log-summary.ps1" %*
echo.
pause
