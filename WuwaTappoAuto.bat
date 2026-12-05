@echo off
rem WuwaTappo AUTO launcher. Keep this file ASCII-only: cmd garbles Chinese text.
rem All the (Chinese) menu logic lives in inject.ps1 (-Action). Usage:
rem   WuwaTappoAuto.bat            -> menu
rem   WuwaTappoAuto.bat install | uninstall | status | find | run
setlocal
set "ACT=%~1"
if "%ACT%"=="" set "ACT=menu"

rem status / find do not need administrator rights; everything else does
if /i "%ACT%"=="status" goto go
if /i "%ACT%"=="find" goto go
net session >nul 2>&1
if not errorlevel 1 goto go
powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -ArgumentList '%ACT%' -Verb RunAs"
exit /b

:go
if not exist "%~dp0inject.ps1" (
  echo MISSING inject.ps1 - overwrite the whole folder
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0inject.ps1" -Action %ACT%
if errorlevel 1 pause
exit /b %errorlevel%
