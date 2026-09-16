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

Write-Host "Starting the PatientPath database..."
Set-Location $backend
docker compose up -d
Set-Location $projectRoot

Write-Host "Starting the backend..."
Start-Process powershell.exe `
    -WorkingDirectory $backend `
    -ArgumentList "-Command", "npm start"

Write-Host "Starting the frontend..."
Start-Process powershell.exe `
    -WorkingDirectory $frontend `
    -ArgumentList "-Command", "npm run dev"

Write-Host "Waiting for PatientPath to start..."
Start-Sleep -Seconds 5

Start-Process "http://localhost:5173/f26-GroupOrange/frontend/"