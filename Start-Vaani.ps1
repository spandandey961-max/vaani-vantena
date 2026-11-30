param([switch]$NoOpen)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$vaaniNode = Get-Command node -ErrorAction SilentlyContinue
$vaaniNodePath = if ($vaaniNode) { $vaaniNode.Source } else { $null }
if (-not $vaaniNodePath) {
    $vaaniRuntime = Get-ChildItem -Path 'C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.*\dependencies\node\bin\node.exe' -ErrorAction SilentlyContinue | Select-Object -Last 1
    if ($vaaniRuntime) { $vaaniNodePath = $vaaniRuntime.FullName }
}
if (-not $vaaniNodePath) { throw 'Install Node.js 22 or newer from https://nodejs.org and run this launcher again.' }
$vaaniUrl = 'http://localhost:4317'
$vaaniRunning = $false
try { $vaaniHealth = Invoke-RestMethod -Uri 'http://127.0.0.1:4317/api/health' -TimeoutSec 2; $vaaniRunning = $vaaniHealth.release -eq 'VV-7.0-trained-intent' } catch {}
if (-not $vaaniRunning) {
    New-Item -ItemType Directory -Path '.data' -Force | Out-Null
    $vaaniProcess = Start-Process -FilePath $vaaniNodePath -ArgumentList @('server.mjs') -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput '.data\server.log' -RedirectStandardError '.data\server-error.log'
    Set-Content -LiteralPath '.data\server.pid' -Value $vaaniProcess.Id
    for ($vaaniAttempt = 0; $vaaniAttempt -lt 20; $vaaniAttempt++) {
        try { $vaaniHealth = Invoke-RestMethod -Uri 'http://127.0.0.1:4317/api/health' -TimeoutSec 1; if ($vaaniHealth.release -eq 'VV-7.0-trained-intent') { $vaaniRunning = $true; break } } catch {}
        Start-Sleep -Milliseconds 250
    }
}
if (-not $vaaniRunning) { throw 'Vaani could not start. Read .data\server-error.log or check whether another app is using port 4317.' }
Write-Host "Vaani Vantena is ready: $vaaniUrl/?v=7"
Write-Host 'Allow microphone access when your browser asks. First use of backup voice downloads the speech model.'
if (-not $NoOpen) { Start-Process "$vaaniUrl/?v=7" }
