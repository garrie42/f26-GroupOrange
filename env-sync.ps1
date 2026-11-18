# Keeps backend/.env in step with backend/.env.example.
# Used by setup.ps1 and update.ps1 (dot-sourced, then Sync-BackendEnv is called).
#
#   1. Creates backend/.env from the template if it does not exist.
#   2. Adds any setting the template has that .env is missing, using the
#      template's value. Existing settings are never changed.
#   3. Generates FILE_ENCRYPTION_KEY if it is blank. An existing key is never
#      replaced, because files encrypted with it could no longer be read.
#
# Written for Windows PowerShell 5.1 and PowerShell 7. Keep this file ASCII.

function Sync-BackendEnv {
    param([string]$BackendPath)

    $envFile = Join-Path $BackendPath ".env"
    $exampleFile = Join-Path $BackendPath ".env.example"
    $utf8 = New-Object System.Text.UTF8Encoding $false
    $settingPattern = '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*='

    if (!(Test-Path $exampleFile)) {
        Write-Host "backend/.env.example could not be found."
        return $false
    }

    if (!(Test-Path $envFile)) {
        Copy-Item $exampleFile $envFile
        Write-Host "Created backend/.env"
    }

    # Settings already in .env
    $envText = [System.IO.File]::ReadAllText($envFile, $utf8)
    $existing = @{}
    foreach ($line in ($envText -split "`r?`n")) {
        if ($line -match $settingPattern) {
            $existing[$Matches[1]] = $true
        }
    }

    # Settings in the template that .env does not have yet
    $missingLines = @()
    $missingNames = @()
    $exampleText = [System.IO.File]::ReadAllText($exampleFile, $utf8)
    foreach ($line in ($exampleText -split "`r?`n")) {
        if ($line -match $settingPattern -and !$existing.ContainsKey($Matches[1])) {
            $missingLines += $line.TrimEnd()
            $missingNames += $Matches[1]
            $existing[$Matches[1]] = $true
        }
    }

    if ($missingLines.Count -gt 0) {
        $newline = "`n"
        if ($envText -match "`r`n") { $newline = "`r`n" }

        $addition = ""
        if ($envText.Length -gt 0 -and !$envText.EndsWith("`n")) { $addition += $newline }
        $addition += $newline + "# Added by env-sync from .env.example" + $newline
        $addition += ($missingLines -join $newline) + $newline

        $envText += $addition
        [System.IO.File]::WriteAllText($envFile, $envText, $utf8)
        Write-Host "Added missing settings to backend/.env: $($missingNames -join ', ')"
    }

    # Encryption key for uploaded records (AES-256 = 32 bytes = 64 hex characters)
    $keyLine = '(?m)^[ \t]*FILE_ENCRYPTION_KEY[ \t]*=[ \t]*"?([^"\r\n]*)"?[ \t]*\r?$'
    $keyMatch = [regex]::Match($envText, $keyLine)
    $currentKey = $keyMatch.Groups[1].Value.Trim()

    if ($currentKey -match '^[0-9a-fA-F]{64}$') {
        return $true
    }

    if ($currentKey -ne "") {
        Write-Host "WARNING: FILE_ENCRYPTION_KEY in backend/.env is not 64 hex characters."
        Write-Host "Uploads will fail until it is fixed. It was left unchanged so"
        Write-Host "existing encrypted files are not lost."
        return $true
    }

    $bytes = New-Object byte[] 32
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    $rng.Dispose()
    $key = -join ($bytes | ForEach-Object { $_.ToString("x2") })

    if ($keyMatch.Success) {
        # Swap just that line, keeping its line ending.
        $ending = ""
        if ($keyMatch.Value.EndsWith("`r")) { $ending = "`r" }
        $envText = $envText.Substring(0, $keyMatch.Index) +
            "FILE_ENCRYPTION_KEY=" + $key + $ending +
            $envText.Substring($keyMatch.Index + $keyMatch.Length)
    }
    else {
        if ($envText.Length -gt 0 -and !$envText.EndsWith("`n")) { $envText += "`n" }
        $envText += "FILE_ENCRYPTION_KEY=" + $key + "`n"
    }

    [System.IO.File]::WriteAllText($envFile, $envText, $utf8)
    Write-Host "Generated FILE_ENCRYPTION_KEY in backend/.env"

    return $true
}