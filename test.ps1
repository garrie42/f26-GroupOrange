$ErrorActionPreference = "Stop"

# Windows PowerShell can treat normal Docker progress on stderr as errors.
# Display the output and use each command's exit code to detect failure.
function Invoke-TestCommand {
    param([string]$Command, [string[]]$Arguments)

    $ErrorActionPreference = "Continue"
    & $Command @Arguments 2>&1 | ForEach-Object {
        if ($_ -is [System.Management.Automation.ErrorRecord]) {
            $_.Exception.Message
        }
        else {
            $_
        }
    }
    if ($LASTEXITCODE -ne 0) {
        throw "$Command $($Arguments -join ' ') failed (exit code $LASTEXITCODE)."
    }
}

$backend = Join-Path $PSScriptRoot "backend"
$composeFile = Join-Path $backend "docker-compose.test.yml"

# A unique Compose project keeps each test run separate from the app.
$testProject = "patientpath-tests-" + [guid]::NewGuid().ToString("N").Substring(0, 8)
$composeArgs = @("compose", "--project-name", $testProject, "--file", $composeFile)

$oldDatabaseUrl = $env:DATABASE_URL
$oldTestDatabaseUrl = $env:TEST_DATABASE_URL
$cleanupNeeded = $false
$testExitCode = 0

Push-Location $backend
try {
    foreach ($command in @("docker", "node", "npm", "npx")) {
        if (!(Get-Command $command -ErrorAction SilentlyContinue)) {
            throw "$command is missing. Run the project setup first."
        }
    }

    try {
        Invoke-TestCommand docker @("version", "--format", "{{.Server.Version}}") | Out-Null
    }
    catch {
        throw "Docker is not ready. Open Docker Desktop and try again."
    }

    Write-Host "Starting a separate test database..."
    $cleanupNeeded = $true
    Invoke-TestCommand docker ($composeArgs + @("up", "--detach", "--wait", "--wait-timeout", "60"))

    $portOutput = Invoke-TestCommand docker ($composeArgs + @("port", "db", "5432"))
    if (([string]$portOutput).Trim() -notmatch '^127\.0\.0\.1:(\d+)$') {
        throw "Docker returned an unexpected test database address."
    }
    $testPort = $Matches[1]

    # Both Prisma and the tests must use this disposable database.
    # These process settings do not change backend/.env.
    $env:TEST_DATABASE_URL = "postgresql://patientpath:access-test-only@127.0.0.1:${testPort}/patientpath_access_test?schema=public"
    $env:DATABASE_URL = $env:TEST_DATABASE_URL

    Write-Host "Applying test database migrations..."
    Invoke-TestCommand npx @("--no-install", "prisma", "migrate", "deploy", "--config", "prisma7.config.ts")

    Invoke-TestCommand npx @("--no-install", "prisma", "generate", "--config", "prisma7.config.ts")

    Write-Host "Running backend unit tests..."
    Invoke-TestCommand npm @("test")

    Write-Host "Running access and consent integration tests..."
    Invoke-TestCommand npm @("run", "test:access")
}
catch {
    Write-Host "Tests failed: $($_.Exception.Message)" -ForegroundColor Red
    $testExitCode = 1
}
finally {
    # Clean up only this run's unique test project, including after failures.
    if ($cleanupNeeded) {
        try {
            Invoke-TestCommand docker ($composeArgs + @("down", "--volumes"))
        }
        catch {
            Write-Warning "Could not clean up $testProject. $($_.Exception.Message)"
            $testExitCode = 1
        }
    }

    [Environment]::SetEnvironmentVariable("DATABASE_URL", $oldDatabaseUrl, "Process")
    [Environment]::SetEnvironmentVariable("TEST_DATABASE_URL", $oldTestDatabaseUrl, "Process")
    Pop-Location
}

if ($testExitCode -eq 0) {
    Write-Host "All backend tests passed. The test database was removed."
}
exit $testExitCode

