$needsRestart = $false

# Make sure Windows Package Manager is available
if (!(Get-Command winget -ErrorAction SilentlyContinue)) {
    Write-Host "Windows Package Manager (winget) was not found."
    Write-Host "Install or update App Installer from the Microsoft Store."
    Read-Host "Press Enter to close"
    exit 1
}

# Check Node.js
if (Get-Command node -ErrorAction SilentlyContinue) {
    $nodeVersionText = (node --version).TrimStart("v")
    $nodeVersion = [version]$nodeVersionText

    if ($nodeVersion -ge [version]"22.18.0") {
        Write-Host "Node.js $nodeVersion is already installed. Skipping."
    }
    else {
        Write-Host "Node.js $nodeVersion is too old. Updating..."
        winget upgrade --exact --id OpenJS.NodeJS.LTS `
            --accept-package-agreements `
            --accept-source-agreements

        $needsRestart = $true
    }
}
else {
    Write-Host "Node.js was not found. Installing..."
    winget install --exact --id OpenJS.NodeJS.LTS `
        --accept-package-agreements `
        --accept-source-agreements

    $needsRestart = $true
}

# Check Docker Desktop
$dockerDesktop = "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe"

if (Test-Path $dockerDesktop) {
    Write-Host "Docker Desktop is already installed. Skipping."
}
else {
    Write-Host "Docker Desktop was not found. Installing..."
    winget install --exact --id Docker.DockerDesktop `
        --accept-package-agreements `
        --accept-source-agreements

    $needsRestart = $true
}

# Check Git
if (Get-Command git -ErrorAction SilentlyContinue) {
    $gitVersion = git --version
    Write-Host "$gitVersion is already installed. Skipping."
}
else {
    Write-Host "Git was not found. Installing..."
    winget install --exact --id Git.Git `
        --accept-package-agreements `
        --accept-source-agreements

    $needsRestart = $true
}

Write-Host ""

if ($needsRestart) {
    Write-Host "Installation or updates completed."
    Write-Host "Restart your computer before running setup.ps1."
}
else {
    Write-Host "All required tools are already installed."
    Write-Host "Nothing needed to be installed."
}

Read-Host "Press Enter to close"