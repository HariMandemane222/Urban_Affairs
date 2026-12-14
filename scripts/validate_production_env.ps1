[CmdletBinding()]
param(
    [string]$BackendEnv = (Join-Path $PSScriptRoot '..\backend\.env.production'),
    [string]$FrontendEnv = (Join-Path $PSScriptRoot '..\frontend\.env.production')
)

$ErrorActionPreference = 'Stop'

function Read-EnvFile([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path)) {
        throw "Missing environment file: $Path"
    }

    $values = @{}
    foreach ($line in Get-Content -LiteralPath $Path) {
        $trimmed = $line.Trim()
        if (-not $trimmed -or $trimmed.StartsWith('#')) { continue }
        $parts = $trimmed -split '=', 2
        if ($parts.Count -eq 2) {
            $values[$parts[0].Trim()] = $parts[1].Trim().Trim('"').Trim("'")
        }
    }
    return $values
}

function Assert-Configured($Values, [string[]]$Keys, [string]$Label) {
    $missing = @()
    foreach ($key in $Keys) {
        $value = [string]$Values[$key]
        if ([string]::IsNullOrWhiteSpace($value) -or $value -match '^(replace|your-|generate-|example|change-me)') {
            $missing += $key
        }
    }
    if ($missing.Count -gt 0) {
        throw "$Label is missing or still contains placeholders: $($missing -join ', ')"
    }
}

$backend = Read-EnvFile $BackendEnv
$frontend = Read-EnvFile $FrontendEnv

Assert-Configured $backend @(
    'DB_ENGINE', 'DJANGO_SECRET_KEY', 'DJANGO_ALLOWED_HOSTS', 'FRONTEND_ORIGIN', 'CORS_ALLOWED_ORIGINS',
    'CSRF_TRUSTED_ORIGINS', 'CRON_SECRET', 'EMAIL_HOST', 'EMAIL_HOST_USER', 'EMAIL_HOST_PASSWORD',
    'DEFAULT_FROM_EMAIL', 'AWS_STORAGE_BUCKET_NAME', 'AWS_ACCESS_KEY_ID',
    'AWS_SECRET_ACCESS_KEY', 'AWS_S3_REGION_NAME', 'AWS_S3_ENDPOINT_URL'
) 'Backend production environment'

if ([string]$backend['DB_ENGINE'] -eq 'postgresql') {
    Assert-Configured $backend @('POSTGRES_DATABASE', 'POSTGRES_USER', 'POSTGRES_PASSWORD', 'POSTGRES_HOST') 'PostgreSQL production environment'
} elseif ([string]$backend['DB_ENGINE'] -eq 'mysql') {
    Assert-Configured $backend @('MYSQL_DATABASE', 'MYSQL_USER', 'MYSQL_PASSWORD', 'MYSQL_HOST') 'MySQL production environment'
} else {
    throw 'DB_ENGINE must be either postgresql or mysql.'
}

if ([string]$backend['DJANGO_DEBUG'] -ne 'False') {
    throw 'DJANGO_DEBUG must be False in backend production environment.'
}
if ([string]$backend['MEDIA_STORAGE_BACKEND'] -ne 's3') {
    throw 'MEDIA_STORAGE_BACKEND must be s3 in backend production environment.'
}
if ([string]$backend['EMAIL_BACKEND'] -notmatch 'smtp.EmailBackend') {
    throw 'EMAIL_BACKEND must use Django SMTP EmailBackend in production.'
}

Assert-Configured $frontend @('VITE_API_BASE_URL') 'Frontend production environment'
if ([string]$frontend['VITE_API_BASE_URL'] -match 'localhost|127\.0\.0\.1|example\.com') {
    throw 'VITE_API_BASE_URL must point to the deployed API, not localhost or example.com.'
}

Write-Host 'Production environment validation passed.' -ForegroundColor Green
