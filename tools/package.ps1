# Builds the extension for testing and for the Edge Add-ons store and the Chrome Web Store.
#
#   dist\unpacked\                                Edge: only the files the extension needs (for "Load unpacked").
#   dist\NewTab_Extension-<version>.zip           Edge: the package to upload in Microsoft Partner Center.
#   dist\unpacked-chrome\                         Chrome: the same, for "Load unpacked".
#   dist\NewTab_Extension-<version>-chrome.zip    Chrome: the package to upload in the Chrome Web Store dashboard.
#
# The code is the same in both. The Chrome manifest adds the `search` permission, which makes the browser's own
# search engine the default (a Chrome Web Store rule for new tab pages, see script\settings.js), and only asks for
# access to Google's suggestions when the user chooses Google.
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

function Build-Package([string]$unpacked, [string]$zipPath, [bool]$forChrome) {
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

    if ($forChrome) {
        $chromeManifest = Get-Content -Raw -Encoding UTF8 -Path (Join-Path $root 'manifest.json') | ConvertFrom-Json
        $chromeManifest.permissions = @($chromeManifest.permissions) + 'search'
        $chromeManifest.optional_host_permissions = @($chromeManifest.host_permissions) + @($chromeManifest.optional_host_permissions)
        $chromeManifest.PSObject.Properties.Remove('host_permissions')
        # Without a byte order mark, which Windows PowerShell's Set-Content would add.
        [System.IO.File]::WriteAllText((Join-Path $unpacked 'manifest.json'), ($chromeManifest | ConvertTo-Json -Depth 10))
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
    Write-Host "Unpacked build: $unpacked"
    Write-Host "Store package:  $zipPath ($sizeMb MB)"
}

Write-Host "Version $version"
Build-Package (Join-Path $dist 'unpacked') (Join-Path $dist "NewTab_Extension-$version.zip") $false
Build-Package (Join-Path $dist 'unpacked-chrome') (Join-Path $dist "NewTab_Extension-$version-chrome.zip") $true
