<#
.SYNOPSIS
  Downloads all third-party libraries and fonts into libs/ so the application
  runs without any external CDN.

.DESCRIPTION
  Run once after cloning, and again when upgrading a library version.
  Versions are pinned here on purpose: change a version, run the script,
  test, and commit the updated files in libs/.

  Usage (from the project root):
    powershell -ExecutionPolicy Bypass -File tools\fetch-libs.ps1
#>
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

$PDFJS_VERSION  = '3.11.174'   # pdf.js: rendering + vector extraction
$PDFLIB_VERSION = '1.17.1'     # pdf-lib: writing the output pdf's

$files = @(
  @{ Url = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/$PDFJS_VERSION/pdf.min.js";        Out = 'libs/pdfjs/pdf.min.js' },
  @{ Url = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/$PDFJS_VERSION/pdf.worker.min.js"; Out = 'libs/pdfjs/pdf.worker.min.js' },
  @{ Url = "https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/$PDFLIB_VERSION/pdf-lib.min.js";  Out = 'libs/pdf-lib/pdf-lib.min.js' }
)

# Fonts (latin subset, woff2) from Fontsource; referenced by css/fonts.css
$fonts = @(
  @{ Family = 'barlow';           Weights = 400, 500, 600 },
  @{ Family = 'barlow-condensed'; Weights = 500, 600 }
)
foreach ($f in $fonts) {
  foreach ($w in $f.Weights) {
    $files += @{ Url = "https://cdn.jsdelivr.net/fontsource/fonts/$($f.Family)@latest/latin-$w-normal.woff2"; Out = "libs/fonts/$($f.Family)-$w.woff2" }
  }
}

foreach ($f in $files) {
  $dest = Join-Path $root $f.Out
  New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null
  Invoke-WebRequest -Uri $f.Url -OutFile $dest -UseBasicParsing
  $hash = (Get-FileHash $dest -Algorithm SHA256).Hash.Substring(0, 16)
  Write-Host ("OK  {0,-38} {1,9:N0} bytes  sha256:{2}" -f $f.Out, (Get-Item $dest).Length, $hash)
}
