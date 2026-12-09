@echo off
rem Switches on email sign-in codes: asks which mail account sends them, checks it,
rem sends a test email and saves the settings in ..\.env. Safe to run again to change them.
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
node backend\tools\setup-email.js
pause
