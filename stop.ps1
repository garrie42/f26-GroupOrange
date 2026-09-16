$projectRoot = $PSScriptRoot
$backend = Join-Path $projectRoot "backend"
$ports = @(3000, 5173)

Write-Host "Stopping PatientPath..."

foreach ($port in $ports) {
    $processIds = Get-NetTCPConnection `
        -LocalPort $port `
        -State Listen `
        -ErrorAction SilentlyContinue |
        Select-Object -ExpandProperty OwningProcess -Unique

    foreach ($processId in $processIds) {
        $process = Get-Process -Id $processId -ErrorAction SilentlyContinue

        if ($process -and $process.ProcessName -eq "node") {
            Write-Host "Stopping $($process.ProcessName) on port $port..."
            Stop-Process -Id $processId -Force
        }
        elseif ($process) {
            Write-Host "Port $port is being used by $($process.ProcessName). It was not stopped."
        }
    }
}

# Stop the PostgreSQL container
if (Get-Command docker -ErrorAction SilentlyContinue) {
    Set-Location $backend
    docker compose down
}

Set-Location $projectRoot

Write-Host ""
Write-Host "PatientPath has been stopped."
Write-Host "Your database data was preserved."
Read-Host "Press Enter to close"