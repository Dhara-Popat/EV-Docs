# Compresses images to JPEG for embedding in EV-Docs reports (called by scripts/embed-evidence.js).
# Input: a text file with one "<source path>|<target .jpg path>" pair per line.
# Images wider than MaxWidth are scaled down; quality is the JPEG quality (0-100).
param(
  [Parameter(Mandatory = $true)][string]$ListFile,
  [int]$MaxWidth = 1100,
  [int]$Quality = 60
)
Add-Type -AssemblyName System.Drawing
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$params = New-Object System.Drawing.Imaging.EncoderParameters(1)
$params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]$Quality)

foreach ($line in [System.IO.File]::ReadAllLines($ListFile)) {
  if (-not $line) { continue }
  $parts = $line.Split('|')
  $src = $parts[0]; $dst = $parts[1]
  $dir = [System.IO.Path]::GetDirectoryName($dst)
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
  $img = [System.Drawing.Image]::FromFile($src)
  try {
    $w = $img.Width; $h = $img.Height
    if ($w -gt $MaxWidth) { $h = [int]($h * $MaxWidth / $w); $w = $MaxWidth }
    $bmp = New-Object System.Drawing.Bitmap($w, $h)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.Clear([System.Drawing.Color]::White)   # PNG transparency -> white
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.DrawImage($img, 0, 0, $w, $h)
    $bmp.Save($dst, $codec, $params)
    $g.Dispose(); $bmp.Dispose()
  } finally { $img.Dispose() }
}
