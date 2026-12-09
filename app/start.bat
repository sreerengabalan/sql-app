@echo off
rem Starts the SQL Practice Lab app and opens it in your browser.
rem If a copy is already running (for example an older version), it is stopped first,
rem so you always get the current version. Stop the app with stop.bat, or close this window.
cd /d "%~dp0"
where node >nul 2>nul || (
  echo Node.js is not installed. Install it from https://nodejs.org and try again.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Installing app packages, one moment...
  call npm install
)
call "%~dp0stop.bat" quiet
if errorlevel 1 (
  echo Change APP_PORT in the .env file to a free port, then run start.bat again.
  pause
  exit /b 1
)
set "OPEN_BROWSER=1"
node backend\server.js
pause
