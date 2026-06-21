# Reset PostgreSQL password
# IMPORTANT: run PowerShell as Administrator (not just a normal window)

$ErrorActionPreference = "Stop"
$pgHba = "C:\Program Files\PostgreSQL\17\data\pg_hba.conf"
$pgHbaBackup = "$pgHba.backup"
$pgData = "C:\Program Files\PostgreSQL\17\data"
$psql = "C:\Program Files\PostgreSQL\17\bin\psql.exe"
$pgCtl = "C:\Program Files\PostgreSQL\17\bin\pg_ctl.exe"
$newPassword = "250803"
$serviceName = "postgresql-x64-17"

function Test-IsAdmin {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($identity)
    return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Restart-PostgresService {
    try {
        Restart-Service $serviceName -ErrorAction Stop
        return $true
    } catch {
        Write-Host "Restart-Service failed: $($_.Exception.Message)" -ForegroundColor Yellow
    }

    try {
        & $pgCtl reload -D $pgData 2>&1 | Out-Null
        if ($LASTEXITCODE -eq 0) {
            Write-Host "Config reloaded via pg_ctl" -ForegroundColor Yellow
            return $true
        }
    } catch {
        Write-Host "pg_ctl reload failed" -ForegroundColor Yellow
    }

    return $false
}

Write-Host "=== PostgreSQL password reset ===" -ForegroundColor Cyan

if (-not (Test-IsAdmin)) {
    Write-Host ""
    Write-Host "ERROR: This script needs Administrator rights." -ForegroundColor Red
    Write-Host ""
    Write-Host "Do this:" -ForegroundColor Yellow
    Write-Host "  1. Press Win, type: powershell"
    Write-Host "  2. Right-click -> Run as administrator"
    Write-Host "  3. Run:"
    Write-Host '     cd "C:\Users\Michael\Documents\GitHub\#_shop"'
    Write-Host "     Set-ExecutionPolicy -Scope Process Bypass"
    Write-Host "     .\scripts\reset-postgres-password.ps1"
    Write-Host ""
    exit 1
}

if (-not (Test-Path $pgHba)) {
    Write-Host "Not found: $pgHba" -ForegroundColor Red
    exit 1
}

if (-not (Test-Path $pgHbaBackup)) {
    Copy-Item $pgHba $pgHbaBackup -Force
    Write-Host "[1/5] Backup pg_hba.conf created"
} else {
    Write-Host "[1/5] Backup already exists, skipping"
}

$content = Get-Content $pgHba -Raw
if ($content -notmatch '127\.0\.0\.1/32\s+trust') {
    $content = $content -replace 'scram-sha-256', 'trust'
    Set-Content $pgHba $content -NoNewline -Encoding ASCII
    Write-Host "[2/5] pg_hba.conf -> trust (temporary)"
} else {
    Write-Host "[2/5] pg_hba.conf already set to trust"
}

Write-Host "[3/5] Restarting PostgreSQL..."
if (-not (Restart-PostgresService)) {
    Write-Host ""
    Write-Host "Could not restart service automatically." -ForegroundColor Red
    Write-Host "Manual step:" -ForegroundColor Yellow
    Write-Host "  1. Press Win+R, type: services.msc"
    Write-Host "  2. Find: postgresql-x64-17"
    Write-Host "  3. Right-click -> Restart"
    Write-Host "  4. Run this script again"
    Write-Host ""
    exit 1
}

Start-Sleep -Seconds 3
Write-Host "[3/5] PostgreSQL restarted"

$sqlPassword = "ALTER USER postgres WITH PASSWORD '$newPassword';"
& $psql -U postgres -h localhost -c $sqlPassword
if ($LASTEXITCODE -ne 0) {
    Write-Host "Failed to set password. Is the service running?" -ForegroundColor Red
    exit 1
}

$dbExists = & $psql -U postgres -h localhost -tAc "SELECT 1 FROM pg_database WHERE datname='shop3d'"
if (-not $dbExists) {
    & $psql -U postgres -h localhost -c "CREATE DATABASE shop3d;"
    Write-Host "      Database shop3d created"
} else {
    Write-Host "      Database shop3d already exists"
}
Write-Host "[4/5] Password set: $newPassword"

Copy-Item $pgHbaBackup $pgHba -Force
Restart-PostgresService | Out-Null
Start-Sleep -Seconds 2
Write-Host "[5/5] pg_hba.conf restored"

$dbUrl = "postgresql://postgres:" + $newPassword + "@localhost:5432/shop3d"
Write-Host ""
Write-Host "Done!" -ForegroundColor Green
Write-Host $dbUrl
Write-Host ""
Write-Host "Next:"
Write-Host "  npm run db:seed"
Write-Host "  npm start"
