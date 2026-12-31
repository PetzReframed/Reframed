#Requires -PSEdition Desktop
param([string]$OutputDirectory = (Join-Path $PSScriptRoot '../../build/online'))

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../..')).Path
$compiler = Join-Path ([Runtime.InteropServices.RuntimeEnvironment]::GetRuntimeDirectory()) 'csc.exe'
$source = Join-Path $root 'desktop/online/PetzOnline.cs'
$icon = Join-Path $root 'web/icons/favicon.ico'
$directory = New-Item -ItemType Directory -Path $OutputDirectory -Force
$exe = Join-Path $directory.FullName 'Petz-Reframed-Online-windows-x64.exe'
& $compiler /nologo /target:winexe /platform:x64 /optimize+ /reference:System.Windows.Forms.dll "/win32icon:$icon" "/out:$exe" $source
if ($LASTEXITCODE -ne 0) { throw 'Petz Reframed Online did not compile.' }

# Check the release executable's launch requests without opening a real sign-in session.
$entry = [Reflection.Assembly]::LoadFile($exe).EntryPoint
$launcher = $entry.DeclaringType
$options = @($launcher::LaunchOptions())
$lobby = 'https://reframed.petzonline.party/online/'
$fallback = $options[-1]
if ($entry.GetParameters().Length -ne 0 -or $options.Length -lt 2 -or
    !$fallback.UseShellExecute -or $fallback.FileName -cne $lobby -or $fallback.Arguments) {
    throw 'Expected a fixed HTTPS lobby and a system browser fallback.'
}
$profile = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'org.reframed.petzonline\Edge'
foreach ($option in $options[0..($options.Length - 2)]) {
    if ($option.UseShellExecute -or ![IO.Path]::IsPathRooted($option.FileName) -or
        [IO.Path]::GetFileName($option.FileName) -ine 'msedge.exe' -or
        $option.Arguments -cne ('--no-first-run --user-data-dir="' + $profile + '" --app=' + $lobby)) {
        throw 'Expected an Edge app window with the Petz Reframed Online profile.'
    }
}
Write-Output $exe
