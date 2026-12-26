param(
    [string]$OutPath = (Join-Path (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')) 'build\ReframedImageChecker.exe')
)

$ErrorActionPreference = 'Stop'
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) {
    throw "Windows .NET Framework C# compiler not found at $csc"
}

$source = Join-Path $PSScriptRoot 'ReframedImageChecker.cs'
$outDir = Split-Path -Parent $OutPath
if ($outDir -and -not (Test-Path $outDir)) {
    New-Item -ItemType Directory -Path $outDir -Force | Out-Null
}

& $csc `
    /nologo `
    /target:winexe `
    /optimize+ `
    /r:System.Windows.Forms.dll `
    /r:System.Drawing.dll `
    /out:$OutPath `
    $source

if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
}
Write-Host "Built $OutPath"
