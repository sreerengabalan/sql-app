@echo off
rem Stops the SQL Practice Lab app: the Node.js program listening on the app's port
rem (APP_PORT in ..\.env). Anything else on that port is left alone.
rem   stop.bat         stop and show the result for a few seconds
rem   stop.bat quiet   used by start.bat (no pause)
cd /d "%~dp0"
for /f %%p in ('node -e "console.log(require('./backend/config').PORT)"') do set "PORT=%%p"
if not defined PORT (
  echo Could not read the app settings. Is Node.js installed?
  goto :end
)
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$port = %PORT%;" ^
  "$pids = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique;" ^
  "if (-not $pids) { Write-Host \"The app is not running.\"; exit 0 }" ^
  "foreach ($p in $pids) { $proc = Get-Process -Id $p -ErrorAction SilentlyContinue;" ^
  "  if ($proc -and $proc.ProcessName -eq 'node') { Stop-Process -Id $p -Force; Write-Host \"Stopped the app (port $port).\" }" ^
  "  elseif ($proc) { Write-Host \"Port $port is used by another program ($($proc.ProcessName)), not this app. Left it running.\"; exit 1 } }"
:end
if /i not "%~1"=="quiet" timeout /t 3 >nul
