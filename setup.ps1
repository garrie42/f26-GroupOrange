$projectRoot = $PSScriptRoot
$backend = Join-Path $projectRoot "backend"
$frontend = Join-Path $projectRoot "frontend"
$backendModules = Join-Path $backend "node_modules"
$frontendModules = Join-Path $frontend "node_modules"
$envFile = Join-Path $backend ".env"

# The marker is stored inside node_modules, which Git already ignores
$setupMarker = Join-Path $backendModules ".patientpath-setup-complete"

# Verify that the project folders exist
if (!(Test-Path $backend) -or !(Test-Path $frontend)) {
    Write-Host "The backend or frontend folder could not be found."
    Write-Host "Place setup.ps1 in the main f26-GroupOrange folder."
    Read-Host "Press Enter to close"
    exit 1
}

# Sync-BackendEnv: creates backend/.env, adds missing settings, generates the
# file encryption key. See env-sync.ps1.
. (Join-Path $projectRoot "env-sync.ps1")

# Skip setup when all important setup files are present
$setupComplete =
    (Test-Path $setupMarker) -and
    (Test-Path $envFile) -and
    (Test-Path $backendModules) -and
    (Test-Path $frontendModules)

if ($setupComplete) {
    # Still bring an older .env up to date (for example, a missing encryption key).
    $null = Sync-BackendEnv -BackendPath $backend

    Write-Host "PatientPath has already been set up correctly."
    Write-Host "Nothing needs to be installed or configured."
    Write-Host ""
    Write-Host "Run start.ps1 to start the application."
    Read-Host "Press Enter to close"
    exit 0
}

# Verify the required commands
$requiredCommands = @("node", "npm", "docker")

foreach ($command in $requiredCommands) {
    if (!(Get-Command $command -ErrorAction SilentlyContinue)) {
        Write-Host "$command could not be found."
        Write-Host "Run install-tools.ps1 and restart your computer."
        Read-Host "Press Enter to close"
        exit 1
    }
}

$dockerDesktop = "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe"

# Start Docker Desktop when necessary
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

    $dockerStarted = $false

    for ($attempt = 1; $attempt -le 60; $attempt++) {
        Start-Sleep -Seconds 5
        docker info *> $null

        if ($LASTEXITCODE -eq 0) {
            $dockerStarted = $true
            break
        }
    }

    if (!$dockerStarted) {
        Write-Host "Docker Desktop did not start within five minutes."
        Read-Host "Press Enter to close"
        exit 1
    }
}

Write-Host "Setting up the backend..."
Set-Location $backend

npm install

if ($LASTEXITCODE -ne 0) {
    Write-Host "Backend npm install failed."
    Read-Host "Press Enter to close"
    exit 1
}

if (!(Sync-BackendEnv -BackendPath $backend)) {
    Read-Host "Press Enter to close"
    exit 1
}

docker compose up -d

if ($LASTEXITCODE -ne 0) {
    Write-Host "The database failed to start."
    Read-Host "Press Enter to close"
    exit 1
}

npx prisma migrate deploy

if ($LASTEXITCODE -ne 0) {
    Write-Host "The Prisma migrations failed."
    Read-Host "Press Enter to close"
    exit 1
}

npx prisma generate

if ($LASTEXITCODE -ne 0) {
    Write-Host "Prisma generate failed."
    Read-Host "Press Enter to close"
    exit 1
}

npm run seed

if ($LASTEXITCODE -ne 0) {
    Write-Host "Database seeding failed."
    Read-Host "Press Enter to close"
    exit 1
}

Write-Host "Setting up the frontend..."
Set-Location $frontend

npm install

if ($LASTEXITCODE -ne 0) {
    Write-Host "Frontend npm install failed."
    Read-Host "Press Enter to close"
    exit 1
}

# Only mark setup complete after every command succeeds
New-Item -ItemType File -Path $setupMarker -Force | Out-Null

Set-Location $projectRoot

Write-Host ""
Write-Host "PatientPath setup is complete."
Write-Host "Future runs of setup.ps1 will skip completed setup."
Read-Host "Press Enter to close"