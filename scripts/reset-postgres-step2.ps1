# Step 2: run AFTER manual service restart (no admin needed for psql if trust mode is active)
# Use only if step 1 changed pg_hba.conf but could not restart the service.

$psql = "C:\Program Files\PostgreSQL\17\bin\psql.exe"
$newPassword = "250803"

Write-Host "Testing connection without password..."
& $psql -U postgres -h localhost -c "SELECT version();"
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "Connection failed. First restart PostgreSQL in services.msc" -ForegroundColor Red
    Write-Host "Then run this script again."
    exit 1
}

& $psql -U postgres -h localhost -c "ALTER USER postgres WITH PASSWORD '$newPassword';"
$dbExists = & $psql -U postgres -h localhost -tAc "SELECT 1 FROM pg_database WHERE datname='shop3d'"
if (-not $dbExists) {
    & $psql -U postgres -h localhost -c "CREATE DATABASE shop3d;"
}

Write-Host ""
Write-Host "Password and database ready." -ForegroundColor Green
Write-Host "Now run reset-postgres-password.ps1 as Admin to restore pg_hba.conf security."
Write-Host "Or restore manually from pg_hba.conf.backup"
Write-Host ""
Write-Host "Then: npm run db:seed && npm start"
