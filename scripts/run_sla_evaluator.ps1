$ErrorActionPreference = 'Stop'

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$BackendRoot = Join-Path $ProjectRoot 'backend'
$PythonExe = Join-Path $BackendRoot '.venv\Scripts\python.exe'
$LogDirectory = Join-Path $BackendRoot 'logs'
$LogFile = Join-Path $LogDirectory 'sla-evaluator.log'

if (-not (Test-Path -LiteralPath $PythonExe)) {
    throw "Backend virtual environment was not found at $PythonExe"
}

New-Item -ItemType Directory -Force -Path $LogDirectory | Out-Null
$timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
"[$timestamp] Starting SLA evaluation" | Add-Content -LiteralPath $LogFile

Push-Location -LiteralPath $BackendRoot
try {
    & $PythonExe manage.py evaluate_sla 2>&1 | Add-Content -LiteralPath $LogFile
    if ($LASTEXITCODE -ne 0) {
        throw "evaluate_sla exited with code $LASTEXITCODE"
    }
}
finally {
    Pop-Location
}

$timestamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
"[$timestamp] SLA evaluation completed" | Add-Content -LiteralPath $LogFile
