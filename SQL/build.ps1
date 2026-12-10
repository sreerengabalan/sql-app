# Builds the learning databases on your local MySQL: the small `shop` database used by My Learning,
# then the big retail / hr / finance databases.
# Reads the connection details from ..\.env  (DB_HOST, DB_PORT, DB_USER, DB_PASSWORD)
# Usage (from PowerShell):   .\SQL\build.ps1            (everything, 15-30 minutes)
#                            .\SQL\build.ps1 -ShopOnly  (only the small shop database, a few seconds)
param([switch]$ShopOnly)
$ErrorActionPreference = 'Stop'
$root    = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root '.env'
$sqlFiles = @((Join-Path $PSScriptRoot '02_learning_shop.sql'), (Join-Path $PSScriptRoot '03_company_questions.sql'), (Join-Path $PSScriptRoot '04_interview_questions.sql'), (Join-Path $PSScriptRoot '05_datalemur_questions.sql'), (Join-Path $PSScriptRoot '06_app_database.sql'))   # 06: only creates what is missing, never touches accounts   # 03: one tiny lc_<n> database per company question
if (-not $ShopOnly) { $sqlFiles += (Join-Path $PSScriptRoot '00_master_build.sql'), (Join-Path $PSScriptRoot '01_pipeline_ready.sql') }

$cfg = @{}
Get-Content $envFile | Where-Object { $_ -match '^\s*([A-Z_]+)\s*=\s*(.*)$' } | ForEach-Object {
    $cfg[$Matches[1]] = $Matches[2].Trim()
}

$mysql = (Get-Command mysql.exe -ErrorAction SilentlyContinue).Source
if (-not $mysql) {
    $mysql = Get-ChildItem 'C:\Program Files\MySQL' -Recurse -Filter mysql.exe -ErrorAction SilentlyContinue |
             Where-Object FullName -like '*MySQL Server*' | Select-Object -First 1 -ExpandProperty FullName
}
if (-not $mysql) { throw 'mysql.exe not found. Install MySQL Server 8 or add its bin folder to PATH.' }

if ($ShopOnly) { Write-Host "Building database shop with $mysql" }
else { Write-Host "Building databases shop, retail, hr, finance with $mysql"; Write-Host "This takes about 15-30 minutes. Progress lines are printed as each step starts." }
$start = Get-Date
$env:MYSQL_PWD = $cfg['DB_PASSWORD']
try {
    foreach ($sqlFile in $sqlFiles) {
        Write-Host "Running $(Split-Path -Leaf $sqlFile)"
        Get-Content $sqlFile -Raw | & $mysql --host=$($cfg['DB_HOST']) --port=$($cfg['DB_PORT']) --user=$($cfg['DB_USER']) --table --default-character-set=utf8mb4
        if ($LASTEXITCODE -ne 0) { throw "mysql exited with code $LASTEXITCODE on $sqlFile" }
    }
} finally {
    Remove-Item Env:\MYSQL_PWD -ErrorAction SilentlyContinue
}
Write-Host ("Finished in {0:N1} minutes" -f ((Get-Date) - $start).TotalMinutes)
