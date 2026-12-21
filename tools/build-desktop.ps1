# Dựng GEO Workspace .exe (docs/APP-DANG-NHAP-DONG-BO.md mục 15). Chạy: powershell -File tools\build-desktop.ps1
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $root "desktop\dist"
if (Test-Path $dist) { Remove-Item -Recurse -Force $dist }
New-Item -ItemType Directory -Force $dist | Out-Null
foreach ($f in "index.html","manifest.json","sw.js","changelog.json","notices.json") { if (Test-Path (Join-Path $root $f)) { Copy-Item (Join-Path $root $f) $dist } }
Copy-Item (Join-Path $root "desktop\boot.html") $dist
foreach ($d in "assets","src") { Copy-Item -Recurse (Join-Path $root $d) (Join-Path $dist $d) }
$env:RUSTUP_HOME = "D:\dev\rust\rustup"; $env:CARGO_HOME = "D:\dev\rust\cargo"; $env:Path = "D:\dev\rust\cargo\bin;" + $env:Path
$key = "D:\dev\keys\geo-updater.key"
if (Test-Path $key) { $env:TAURI_SIGNING_PRIVATE_KEY = Get-Content -Raw $key; $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = "" } else { throw "Thiếu khóa ký $key (mục 16)" }
Push-Location (Join-Path $root "desktop\src-tauri")
try { cargo tauri build; if ($LASTEXITCODE -ne 0) { throw "Dựng thất bại" } } finally { Pop-Location }
$conf = Get-Content -Raw -Encoding UTF8 (Join-Path $root "desktop\src-tauri\tauri.conf.json") | ConvertFrom-Json
$ver = $conf.version
$nsis = Join-Path $root "desktop\src-tauri\target\release\bundle\nsis"
$exe = Join-Path $nsis ("GEO Workspace_" + $ver + "_x64-setup.exe")
$rel = Join-Path $root "desktop\release"
New-Item -ItemType Directory -Force $rel | Out-Null
Copy-Item $exe (Join-Path $rel "GEO-Workspace-setup.exe") -Force
Copy-Item $exe (Join-Path $root "desktop\GEO-Setup-thu.exe") -Force
$sig = (Get-Content -Raw ($exe + ".sig")).Trim()
$json = [ordered]@{ version = $ver; notes = "GEO Workspace $ver"; pub_date = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ"); platforms = @{ "windows-x86_64" = @{ signature = $sig; url = "https://github.com/steveseo/geoworkspace/releases/latest/download/GEO-Workspace-setup.exe" } } } | ConvertTo-Json -Depth 5
[IO.File]::WriteAllText((Join-Path $rel "latest.json"), $json)
Write-Host "Xong $ver -> desktop\release (GEO-Workspace-setup.exe + latest.json)"
