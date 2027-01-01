param(
  [string]$CentralUrl = "http://62.201.232.190:3002",
  [string]$AdminPassword = $env:ADMIN_PASSWORD
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

if (-not $AdminPassword) {
  $sec = Read-Host "Enter Admin Password for $CentralUrl" -AsSecureString
  $AdminPassword = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
}

$files = @(
  "version.json",
  "package.json",
  "server.js",
  "central-sync.js",
  "local-backup.js",
  "auto-updater.js",
  "public/index.html",
  "public/app.js",
  "public/config.js",
  "public/rdlc-report.js",
  "public/styles.css",
  "android-system/www/index.html",
  "android-system/www/app.js",
  "android-system/www/rdlc-report.js",
  "android-system/www/styles.css",
  "android-system/android/app/src/main/assets/public/index.html",
  "android-system/android/app/src/main/assets/public/app.js",
  "android-system/android/app/src/main/assets/public/rdlc-report.js",
  "android-system/android/app/src/main/assets/public/styles.css"
)

$apkPath = Join-Path $root "android-system\android\app\build\outputs\apk\release\app-release.apk"

function Upload-UpdateFile([string]$LocalFile, [string]$RelPath) {
  if (-not (Test-Path $LocalFile)) {
    Write-Host "SKIP (not found): $RelPath" -ForegroundColor Yellow
    return
  }
  $encoded = [Uri]::EscapeDataString($RelPath)
  $uri = "$($CentralUrl.TrimEnd('/'))/api/updates/publish-file?path=$encoded"
  $bytes = [System.IO.File]::ReadAllBytes($LocalFile)
  $res = Invoke-RestMethod -Method Post -Uri $uri -Headers @{ "x-admin-password" = $AdminPassword } -Body $bytes -ContentType "application/octet-stream"
  if ($res.success) {
    Write-Host "OK: $RelPath ($($res.bytes) bytes)" -ForegroundColor Green
  } else {
    throw "Failed to upload $RelPath"
  }
}

foreach ($rel in $files) {
  Upload-UpdateFile (Join-Path $root ($rel -replace "/", "\")) $rel
}

if (Test-Path $apkPath) {
  Upload-UpdateFile $apkPath "app-release.apk"
}

Write-Host "`nAll updates published to $CentralUrl/updates/" -ForegroundColor Cyan
