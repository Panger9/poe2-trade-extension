$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "..")
$profile = Join-Path $env:TEMP "poe2-trade-weight-autofill-chrome-profile"
$url = "https://www.pathofexile.com/trade2/search/poe2"

$chromeCandidates = @(
  "C:\Program Files\Google\Chrome\Application\chrome.exe",
  "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
  "C:\Program Files\Microsoft\Edge\Application\msedge.exe",
  "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
)

$browser = $chromeCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not $browser) {
  throw "Could not find Chrome or Edge. Load this folder manually as an unpacked extension instead: $root"
}

Start-Process -FilePath $browser -ArgumentList @(
  "--user-data-dir=$profile",
  "--disable-extensions-except=$root",
  "--load-extension=$root",
  $url
)

Write-Host "Started browser with extension:"
Write-Host "  Extension: $root"
Write-Host "  Profile:   $profile"
