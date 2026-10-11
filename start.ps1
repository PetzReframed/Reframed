param(
    [string]$GamePath,
    [int]$Port = 8000
)
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    if ($GamePath) {
        python -m petz.server --game-dir $GamePath --port $Port
    } else {
        python -m petz.server --port $Port
    }
    if ($LASTEXITCODE -ne 0) { throw "Server exited with code $LASTEXITCODE" }
} finally {
    Pop-Location
}
