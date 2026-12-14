$ErrorActionPreference = 'Stop'

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$ScriptPath = Join-Path $ProjectRoot 'scripts\run_sla_evaluator.ps1'
$TaskName = 'Urban Affairs - SLA Evaluator'

if (-not (Test-Path -LiteralPath $ScriptPath)) {
    throw "SLA evaluator script was not found at $ScriptPath"
}

$action = New-ScheduledTaskAction -Execute 'PowerShell.exe' -Argument "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$ScriptPath`""
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 15) -RepetitionDuration (New-TimeSpan -Days 3650)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 10) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Description 'Evaluates Urban Affairs grievance SLAs and records escalations.' -Force
Write-Output "Installed '$TaskName' to run every 15 minutes."
