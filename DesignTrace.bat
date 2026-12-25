@echo off
rem Double-click to start DesignTrace on Windows: a small icon appears near the clock.
rem Needs Node.js 20 or newer (https://nodejs.org), unless node.exe came in this folder.
rem "DesignTrace.bat console" runs it in this window instead (close the window to stop).
cd /d "%~dp0"
if /i "%~1"=="console" goto console
where powershell >nul 2>nul || goto console
start "" powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%~dp0packaging\windows\tray.ps1"
exit /b 0

:console
set "NODE=node"
if exist "%~dp0node.exe" set "NODE=%~dp0node.exe"
if "%NODE%"=="node" where node >nul 2>nul || (
  echo DesignTrace needs Node.js. Install the LTS version from https://nodejs.org and open this file again.
  pause
  exit /b 1
)
title DesignTrace - keep this window open, close it to stop
"%NODE%" cli\designtrace.js open
if errorlevel 1 pause
