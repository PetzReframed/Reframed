param([string]$Folder)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$rows = @()
foreach ($file in Get-ChildItem -LiteralPath $Folder -File) {
 if ($file.Extension -notin @('.png','.gif')) {continue}
 $bitmap = [System.Drawing.Bitmap]::FromFile($file.FullName)
 try {
  $pixels = [System.Collections.Generic.List[int]]::new()
  for ($y=0;$y -lt $bitmap.Height;$y++) {for ($x=0;$x -lt $bitmap.Width;$x++) {$c=$bitmap.GetPixel($x,$y);$pixels.Add($c.R);$pixels.Add($c.G);$pixels.Add($c.B);if($c.A -ne 255){throw 'Unexpected transparency'}}}
  $rows += @{name=$file.Name;width=$bitmap.Width;height=$bitmap.Height;pixels=$pixels.ToArray();frames=$bitmap.GetFrameCount([System.Drawing.Imaging.FrameDimension]::new($bitmap.FrameDimensionsList[0]))}
 } finally {$bitmap.Dispose()}
}
ConvertTo-Json -InputObject @($rows) -Compress -Depth 5
