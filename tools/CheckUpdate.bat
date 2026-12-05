@echo off
rem Check why the update dialog does not appear: installed version, leftover WebView2 policy, server version, app log.
rem Keep this file ASCII-only (cmd garbles UTF-8 Chinese). Result is saved to tools\check-update.txt
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0check-update.ps1" %*
echo.
pause
