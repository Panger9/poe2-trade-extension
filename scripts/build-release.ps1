$ErrorActionPreference = "Stop"

$Root = Resolve-Path (Join-Path $PSScriptRoot "..")
$ReleaseDir = Join-Path $Root "release"
$PackageDir = Join-Path $ReleaseDir "poe2-trade-weight-autofill"
$ZipPath = Join-Path $ReleaseDir "poe2-trade-weight-autofill.zip"

if (Test-Path $PackageDir) {
    Remove-Item -LiteralPath $PackageDir -Recurse -Force
}
if (Test-Path $ZipPath) {
    Remove-Item -LiteralPath $ZipPath -Force
}

New-Item -ItemType Directory -Path $PackageDir | Out-Null

$items = @(
    "manifest.json",
    "src"
)

foreach ($item in $items) {
    $source = Join-Path $Root $item
    $destination = Join-Path $PackageDir $item
    if ((Get-Item $source).PSIsContainer) {
        Copy-Item -LiteralPath $source -Destination $destination -Recurse
    } else {
        Copy-Item -LiteralPath $source -Destination $destination
    }
}

Compress-Archive -Path (Join-Path $PackageDir "*") -DestinationPath $ZipPath -Force
Write-Host "Wrote $ZipPath"
