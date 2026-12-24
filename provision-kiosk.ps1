# Sets this machine's kiosk identity for the installed Kiosk App.
# No Node / project needed — copy this file to the kiosk and run it.
#
# Usage (PowerShell):
#   powershell -ExecutionPolicy Bypass -File provision-kiosk.ps1 W002
#   powershell -ExecutionPolicy Bypass -File provision-kiosk.ps1 W003 -ShopId 3
#
#   W001 = 북인사마당   W002 = 인사동센터   W003 = 남인사마당
#   W004 = 오산 오색시장  W005 = 화성휴게소   W008 = 제주국제공항
#   W009 = 제주국제여객터미널   W011 = 세계자연유산본부
#   W012 = 롯데월드몰   W013 = 롯데백화점 청량리점   W014 = 롯데시네마 홍대입구점
#   W015 = 혜화
#
#   -ShopId is the witteria shop-API id for this kiosk. LEAVE IT OFF unless the
#   API tells you otherwise: without it the app uses the digits of the kiosk id
#   (W003 -> 3, W008 -> 8, W009 -> 9, W011 -> 11). Passing it overrides that,
#   so a wrong value silently empties every shop list.
#
# Tip: launch the app once first so its data folder exists, then run this,
# then restart the app.

#
# -Beta provisions the SIDE-BY-SIDE beta install (%APPDATA%\kiosk-app-beta)
# instead of production (%APPDATA%\kiosk-app). The two builds keep completely
# separate state, so each needs provisioning once — see
# src/main/core/appIdentity.ts and electron-builder.beta.yml.

param(
  [Parameter(Mandatory = $true)][string]$KioskId,
  [int]$ShopId = 0,
  [switch]$Beta
)

$id = $KioskId.ToUpper()
if ($id -notmatch '^W\d{3}$') {
  Write-Error "Kiosk id must look like W001 / W002 / W003 (got '$KioskId')."
  exit 1
}

# Production's userData dir is Electron's default, derived from the package name
# ("kiosk-app"); an older Electron briefly used "Kiosk App", so that fossil is
# still probed. The beta build sets its own path explicitly (kiosk-app-beta).
$names = if ($Beta) { @('kiosk-app-beta') } else { @('kiosk-app', 'Kiosk App') }
$candidates = $names | ForEach-Object { Join-Path $env:APPDATA $_ }
$dir = $candidates | Where-Object { Test-Path (Join-Path $_ 'data\kiosk.db') } | Select-Object -First 1
if (-not $dir) { $dir = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1 }
if (-not $dir) {
  $dir = $candidates[0]
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
}

$file = Join-Path $dir 'kiosk-config.json'
# The id given here is already in today's numbering. Without every flag the app's one-shot
# renumbers (src/shared/config/kioskRenumber.ts) would move it: W015 -> W014, W011 -> W012.
$flags = ',"jejuIdShift202610":true,"kioskIdShift202611":true,"testRigIdShift202611":true,"lotteIdShift202612":true'
if ($ShopId -gt 0) {
  $json = '{"kioskId":"' + $id + '","shopApiKioskId":' + $ShopId + $flags
} else {
  $json = '{"kioskId":"' + $id + '"' + $flags
}
# Keep the card-terminal settings provision-payment.ps1 wrote: this script
# rewrites the whole file, and losing paymentTerminalId stops the payment agent.
if (Test-Path $file) {
  try {
    $old = [System.IO.File]::ReadAllText($file) | ConvertFrom-Json
    foreach ($key in @('paymentTerminalId', 'paymentPort', 'paymentBaudRate')) {
      $v = $old.$key
      if ($null -ne $v -and "$v" -ne '') { $json += ',"' + $key + '":"' + ("$v" -replace '"', '') + '"' }
    }
  } catch { }
}
$json += '}'

# WriteAllText = UTF-8 without BOM (a BOM breaks JSON.parse / electron-store).
[System.IO.File]::WriteAllText($file, $json)

Write-Host "OK -> $file"
Write-Host $json
Write-Host ("Now restart " + $(if ($Beta) { 'Kiosk App Beta' } else { 'the Kiosk App' }) + ".")
