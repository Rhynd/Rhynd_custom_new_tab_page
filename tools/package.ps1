# Builds the extension for testing and for the Edge Add-ons store.
#
#   dist\unpacked\                         Only the files the extension needs (use "Load unpacked" to test it).
#   dist\NewTab_Extension-<version>.zip    The package to upload in Microsoft Partner Center.
#
# Usage, from the project root:  powershell -ExecutionPolicy Bypass -File tools\package.ps1

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot

# Run the tests first. They need Node.js, so they're skipped with a warning if it isn't installed.
if (Get-Command node -ErrorAction SilentlyContinue) {
    Write-Host "Running tests..."
    $testFiles = Get-ChildItem -Path (Join-Path $root 'tests') -Filter '*.test.mjs' | ForEach-Object { $_.FullName }
    & node --test @testFiles
    if ($LASTEXITCODE -ne 0) {
        throw "Tests failed (exit code $LASTEXITCODE). Packaging aborted."
    }
} else {
    Write-Warning "Node.js not found: tests skipped."
}

$manifest = Get-Content -Raw -Path (Join-Path $root 'manifest.json') | ConvertFrom-Json
$version = $manifest.version

# Everything the extension loads at runtime. README, store assets, tools and screenshots are left out.
$files = @(
    'manifest.json',
    'new_tab.html',
    'style.css',
    'script',
    'icons',
    '_locales',
    'src\SC_BG.webp'
)
$dist = Join-Path $root 'dist'
$unpacked = Join-Path $dist 'unpacked'
$zipPath = Join-Path $dist "NewTab_Extension-$version.zip"

if (Test-Path $unpacked) { Remove-Item -Recurse -Force $unpacked }
if (Test-Path $zipPath) { Remove-Item -Force $zipPath }
New-Item -ItemType Directory -Force -Path $unpacked | Out-Null

foreach ($file in $files) {
    $source = Join-Path $root $file
    if (-not (Test-Path $source)) { throw "Missing file: $file" }
    $destination = Join-Path $unpacked $file
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $destination) | Out-Null
    Copy-Item -Recurse -Force -Path $source -Destination $destination
}

# Build the zip with forward-slash entry names (Compress-Archive in Windows PowerShell 5.1 can write
# backslashes, which some stores reject).
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open($zipPath, 'Create')
try {
    Get-ChildItem -Path $unpacked -Recurse -File | ForEach-Object {
        $entryName = $_.FullName.Substring($unpacked.Length + 1).Replace('\', '/')
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $entryName, 'Optimal') | Out-Null
    }
} finally {
    $zip.Dispose()
}

$sizeMb = [math]::Round((Get-Item $zipPath).Length / 1MB, 2)
Write-Host "Version $version"
Write-Host "Unpacked build: $unpacked"
Write-Host "Store package:  $zipPath ($sizeMb MB)"
