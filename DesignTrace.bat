@echo off
rem Runs DesignTrace from a copy of the source code. Keep the window open; close it to stop.
rem For the app with an icon near the clock, download DesignTrace for Windows instead:
rem https://github.com/rdmdandy/DesignTrace/releases
cd /d "%~dp0"
where node >nul 2>nul || (
  echo DesignTrace needs Node.js. Install the LTS version from https://nodejs.org and open this file again.
  pause
  exit /b 1
)
title DesignTrace - keep this window open, close it to stop
node cli\designtrace.js open
if errorlevel 1 pause
