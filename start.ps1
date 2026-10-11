param(
    [string]$GamePath = 'D:\Others\Petz 5',
    [int]$Port = 8000
)
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    python -m petz.server --game-dir $GamePath --port $Port
    if ($LASTEXITCODE -ne 0) { throw "Server exited with code $LASTEXITCODE" }
} finally {
    Pop-Location
}
