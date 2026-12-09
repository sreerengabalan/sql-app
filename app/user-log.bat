@echo off
rem Shows a user's activity log.  Usage: user-log.bat email-or-username [days]   (no name: latest 50 actions of everybody)
cd /d "%~dp0"
node backend\tools\user-log.js %*
