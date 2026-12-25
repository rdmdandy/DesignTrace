@echo off
rem Double-click to start DesignTrace on Windows.
rem Needs Node.js 20 or newer: https://nodejs.org (install once, the LTS version).
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo DesignTrace needs Node.js. Install the LTS version from https://nodejs.org and open this file again.
  pause
  exit /b 1
)
title DesignTrace - keep this window open, close it to stop
node cli\designtrace.js open
if errorlevel 1 pause
