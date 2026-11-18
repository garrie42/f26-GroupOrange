$projectRoot = $PSScriptRoot
$backend = Join-Path $projectRoot "backend"
$frontend = Join-Path $projectRoot "frontend"
$dockerDesktop = "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe"

docker info *> $null

if ($LASTEXITCODE -ne 0) {
    Write-Host "Starting Docker Desktop..."

    if (!(Test-Path $dockerDesktop)) {
        Write-Host "Docker Desktop could not be found."
        Read-Host "Press Enter to close"
        exit 1
    }

    Start-Process $dockerDesktop
    Write-Host "Waiting for Docker to start..."

    do {
        Start-Sleep -Seconds 5
        docker info *> $null
    } until ($LASTEXITCODE -eq 0)
}

Write-Host "Pulling the newest changes..."
Set-Location $projectRoot
git pull

Write-Host "Updating the backend..."
Set-Location $backend

# Add any settings the newest .env.example has that .env is missing,
# and generate the file encryption key if it is blank. See env-sync.ps1.
. (Join-Path $projectRoot "env-sync.ps1")
$null = Sync-BackendEnv -BackendPath $backend

npm install
docker compose up -d
npx prisma migrate deploy
npx prisma generate
npm run seed

Write-Host "Updating the frontend..."
Set-Location $frontend
npm install

Set-Location $projectRoot

Write-Host ""
Write-Host "PatientPath is updated."
Write-Host "Run start.ps1 to start the application."