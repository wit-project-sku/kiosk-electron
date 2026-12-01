# Locks down a Windows 11 Pro touch kiosk so nothing covers or escapes the Kiosk App.
#
# WHY THIS EXISTS:
#   The app keeps its windows always on top and takes focus back, but Windows'
#   own surfaces sit ABOVE every app: toast notifications, the notification
#   centre, Start, widgets, full-screen update/"finish setting up" pages, UAC.
#   Touch edge swipes and the Win key reach them from the screen itself. Only
#   OS settings stop those. This script applies them (Windows 11 Pro - no
#   Enterprise-only policies), reports what is and is not in place, and can
#   undo exactly what it changed.
#
# RUN (signed in as the KIOSK account - HKCU settings go to the account that
# runs the script; elevate that same account):
#   powershell -ExecutionPolicy Bypass -File lockdown-kiosk.ps1 -Check     # report only, changes nothing
#   powershell -ExecutionPolicy Bypass -File lockdown-kiosk.ps1            # apply (Administrator)
#   powershell -ExecutionPolicy Bypass -File lockdown-kiosk.ps1 -Revert    # restore what apply changed (Administrator)
#
#   -BlockTaskManager  also disables Task Manager (off by default: technicians
#                      need it, and the touch screen has no keyboard anyway).
#
# REMOTE WORK: press Ctrl+Alt+Shift+K (e.g. from TeamViewer) - the kiosk app
# hides for 15 minutes, then returns by itself. Press again to bring it back.
#
# A SIGN-OUT (or reboot) is required for some settings to take effect.
# The values that were there before the first apply are saved to
# %ProgramData%\WitKiosk\lockdown-backup.json; -Revert restores them.

param(
  [switch]$Check,
  [switch]$Revert,
  [switch]$BlockTaskManager
)

# 'Continue': PowerShell 5.1 turns a native command's stderr (powercfg) into a
# terminating error under 'Stop'. Cmdlets that must fail loudly pass -ErrorAction.
$ErrorActionPreference = 'Continue'

$BackupDir  = Join-Path $env:ProgramData 'WitKiosk'
$BackupFile = Join-Path $BackupDir 'lockdown-backup.json'

# ---------------------------------------------------------------------------
# Registry settings. Each: Path, Name, Value, Type (DWord|String), What.
# ---------------------------------------------------------------------------
$CDM = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager'
$WU  = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsUpdate'

$Settings = @(
  # --- escape routes from the touch screen ---
  @{ Path = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\EdgeUI'; Name = 'AllowEdgeSwipe'; Value = 0; What = 'Touch edge swipes off (Task View, notification centre, widgets)' }
  @{ Path = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Policies\Explorer'; Name = 'NoWinKeys'; Value = 1; What = 'Win key shortcuts off' }

  # --- notifications ---
  @{ Path = 'HKCU:\Software\Policies\Microsoft\Windows\CurrentVersion\PushNotifications'; Name = 'NoToastApplicationNotification'; Value = 1; What = 'App notification pop-ups off (policy)' }
  @{ Path = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\PushNotifications'; Name = 'ToastEnabled'; Value = 0; What = 'Notifications off (Settings switch)' }
  @{ Path = 'HKCU:\Software\Policies\Microsoft\Windows\Explorer'; Name = 'DisableNotificationCenter'; Value = 1; What = 'Notification centre off' }

  # --- Windows tips, suggestions, ads ---
  @{ Path = $CDM; Name = 'SubscribedContent-338389Enabled'; Value = 0; What = 'Windows tips off' }
  @{ Path = $CDM; Name = 'SubscribedContent-310093Enabled'; Value = 0; What = 'Welcome experience after updates off' }
  @{ Path = $CDM; Name = 'SubscribedContent-338393Enabled'; Value = 0; What = 'Suggested content in Settings off' }
  @{ Path = $CDM; Name = 'SubscribedContent-353694Enabled'; Value = 0; What = 'Suggested content in Settings off (2)' }
  @{ Path = $CDM; Name = 'SubscribedContent-353696Enabled'; Value = 0; What = 'Suggested content in Settings off (3)' }
  @{ Path = $CDM; Name = 'SoftLandingEnabled'; Value = 0; What = 'Tips about Windows off' }
  @{ Path = $CDM; Name = 'SystemPaneSuggestionsEnabled'; Value = 0; What = 'Start suggestions off' }
  @{ Path = $CDM; Name = 'SilentInstalledAppsEnabled'; Value = 0; What = 'Silent install of suggested apps off' }
  @{ Path = $CDM; Name = 'ContentDeliveryAllowed'; Value = 0; What = 'Content delivery off' }
  @{ Path = $CDM; Name = 'OemPreInstalledAppsEnabled'; Value = 0; What = 'OEM promoted apps off' }
  @{ Path = $CDM; Name = 'PreInstalledAppsEnabled'; Value = 0; What = 'Promoted apps off' }
  @{ Path = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\UserProfileEngagement'; Name = 'ScoobeSystemSettingEnabled'; Value = 0; What = '"Finish setting up your device" full screen off' }
  @{ Path = 'HKLM:\SOFTWARE\Policies\Microsoft\Dsh'; Name = 'AllowNewsAndInterests'; Value = 0; What = 'Widgets off' }
  @{ Path = 'HKCU:\Software\Policies\Microsoft\Windows\WindowsCopilot'; Name = 'TurnOffWindowsCopilot'; Value = 1; What = 'Copilot off (older builds; newer: uninstall the app)' }
  @{ Path = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\DataCollection'; Name = 'DoNotShowFeedbackNotifications'; Value = 1; What = 'Feedback requests off' }

  # --- other pop-ups ---
  @{ Path = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Policies\Explorer'; Name = 'NoLowDiskSpaceChecks'; Value = 1; What = 'Low disk space balloon off (check disk space yourself)' }
  @{ Path = 'HKLM:\SOFTWARE\Microsoft\Windows\Windows Error Reporting'; Name = 'DontShowUI'; Value = 1; What = 'Error report dialogs off' }
  @{ Path = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\AutoplayHandlers'; Name = 'DisableAutoplay'; Value = 1; What = 'AutoPlay (USB pop-up) off' }
  @{ Path = 'HKCU:\Control Panel\Desktop'; Name = 'ForegroundLockTimeout'; Value = 0; What = 'Kiosk may take focus back immediately' }
  @{ Path = 'HKCU:\Control Panel\Desktop'; Name = 'ScreenSaveActive'; Value = '0'; Type = 'String'; What = 'Screen saver off' }

  # --- Windows Update: keep updating, never notify or restart by day ---
  @{ Path = $WU; Name = 'SetUpdateNotificationLevel'; Value = 1; What = 'Update notifications: use the level below' }
  @{ Path = $WU; Name = 'UpdateNotificationLevel'; Value = 2; What = 'Update notifications off (restart warnings included)' }
  @{ Path = "$WU\AU"; Name = 'NoAutoRebootWithLoggedOnUsers'; Value = 1; What = 'No automatic restart while signed in' }
  @{ Path = $WU; Name = 'SetActiveHours'; Value = 1; What = 'Active hours on' }
  @{ Path = $WU; Name = 'ActiveHoursStart'; Value = 6; What = 'Active hours from 06:00' }
  @{ Path = $WU; Name = 'ActiveHoursEnd'; Value = 23; What = 'Active hours to 23:00' }
  @{ Path = $WU; Name = 'DeferFeatureUpdates'; Value = 1; What = 'Defer feature (big) updates' }
  @{ Path = $WU; Name = 'DeferFeatureUpdatesPeriodInDays'; Value = 365; What = 'Defer feature updates 365 days' }

  # --- Office, OneDrive, Windows Security ---
  @{ Path = 'HKLM:\SOFTWARE\Policies\Microsoft\Office\16.0\Common\OfficeUpdate'; Name = 'HideUpdateNotifications'; Value = 1; What = 'Office update notifications off' }
  @{ Path = 'HKLM:\SOFTWARE\Policies\Microsoft\Office\16.0\Common\OfficeUpdate'; Name = 'HideEnableDisableUpdates'; Value = 1; What = 'Office update switch hidden' }
  @{ Path = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\OneDrive'; Name = 'DisableFileSyncNGSC'; Value = 1; What = 'OneDrive off' }
  @{ Path = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender Security Center\Notifications'; Name = 'DisableNotifications'; Value = 1; What = 'Windows Security notifications off (protection stays on)' }
)

if ($BlockTaskManager) {
  $Settings += @{ Path = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Policies\System'; Name = 'DisableTaskMgr'; Value = 1; What = 'Task Manager off' }
}

# ---------------------------------------------------------------------------
function Get-RegValue($path, $name) {
  try { return (Get-ItemProperty -Path $path -Name $name -ErrorAction Stop).$name } catch { return $null }
}

function Get-RegKind($path, $name) {
  try { return (Get-Item -Path $path -ErrorAction Stop).GetValueKind($name).ToString() } catch { return $null }
}

function Set-RegValue($path, $name, $value, $type) {
  if (-not (Test-Path $path)) { New-Item -Path $path -Force -ErrorAction Stop | Out-Null }
  New-ItemProperty -Path $path -Name $name -Value $value -PropertyType $type -Force -ErrorAction Stop | Out-Null
}

function Test-Admin {
  $p = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
  return $p.IsInRole([Security.Principal.WindowsBuiltinRole]::Administrator)
}

function Key($s) { return "$($s.Path)\$($s.Name)" }

function Read-Backup {
  if (Test-Path $BackupFile) {
    $h = @{}
    (Get-Content $BackupFile -Raw | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $h[$_.Name] = $_.Value }
    return $h
  }
  return @{}
}

# Line helpers: [OK] in place, [--] not in place, [!!] needs a person.
function Ok($t)   { Write-Host "  [OK] $t" }
function Miss($t) { Write-Host "  [--] $t" }
function Warn($t) { Write-Host "  [!!] $t" }

function Get-PowerIndex($sub, $setting) {
  # "Current AC Power Setting Index: 0x00000000" (the Korean UI line also contains "AC")
  # -> the line with "AC" and a hex value, whatever the display language.
  $lines = & powercfg /q SCHEME_CURRENT $sub $setting
  foreach ($l in $lines) {
    if ("$l" -match '\bAC\b.*(0x[0-9a-fA-F]{8})\s*$') { return [Convert]::ToInt64($Matches[1], 16) }
  }
  return $null
}

# ---------------------------------------------------------------------------
function Invoke-Check {
  $missing = 0
  Write-Host ''
  Write-Host "Kiosk lockdown report  ($env:COMPUTERNAME, user $env:USERNAME)"
  Write-Host ''
  Write-Host 'Registry settings'
  foreach ($s in $Settings) {
    $cur = Get-RegValue $s.Path $s.Name
    if ($null -ne $cur -and "$cur" -eq "$($s.Value)") { Ok $s.What } else { Miss "$($s.What)   ($(Key $s) = $(if ($null -eq $cur) { '(not set)' } else { $cur }), want $($s.Value))"; $missing++ }
  }
  $tm = Get-RegValue 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Policies\System' 'DisableTaskMgr'
  Write-Host ("  [..] Task Manager: {0}" -f $(if ("$tm" -eq '1') { 'disabled' } else { 'enabled (default; -BlockTaskManager disables it)' }))

  Write-Host ''
  Write-Host 'Power and sign-in'
  $video = Get-PowerIndex 'SUB_VIDEO' 'VIDEOIDLE'
  $sleep = Get-PowerIndex 'SUB_SLEEP' 'STANDBYIDLE'
  if ($video -eq 0) { Ok 'Screen never turns off (AC)' } else { Miss "Screen turns off after $video s (AC)"; $missing++ }
  if ($sleep -eq 0) { Ok 'PC never sleeps (AC)' } else { Miss "PC sleeps after $sleep s (AC)"; $missing++ }
  $auto = Get-RegValue 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Winlogon' 'AutoAdminLogon'
  if ("$auto" -eq '1') { Ok 'Automatic sign-in on' } else { Warn 'Automatic sign-in OFF - set it up by hand (netplwiz or Sysinternals Autologon); this script never stores a password' }
  $tz = (Get-TimeZone).Id
  if ($tz -eq 'Korea Standard Time') { Ok 'Time zone Seoul' } else { Miss "Time zone is $tz"; $missing++ }
  $w32 = Get-Service w32time -ErrorAction SilentlyContinue
  if ($w32 -and $w32.Status -eq 'Running') { Ok 'Time sync service running' } else { Warn 'Time sync service (w32time) not running - check Settings > Time > Set time automatically' }

  Write-Host ''
  Write-Host 'Kiosk app'
  $prod = Test-Path (Join-Path $env:LOCALAPPDATA 'Programs\witworldwide')
  $beta = Test-Path (Join-Path $env:LOCALAPPDATA 'Programs\witworldwide-beta')
  $kinds = @()
  if ($prod) { $kinds += 'production' }
  if ($beta) { $kinds += 'beta/test' }
  if ($kinds.Count -gt 0) { Ok ('Installed for this account: ' + ($kinds -join ', ')) }
  else { Warn 'Kiosk app is NOT installed for this account - HKCU settings above belong to the account that runs the kiosk' }
  if ($prod -and $beta) { Warn 'Production and beta both installed - a site PC should have production only' }

  Write-Host ''
  Write-Host 'Start-up programs (review by hand; keep the kiosk app, card payment program, remote support, drivers)'
  foreach ($run in 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run', 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Run') {
    if (Test-Path $run) {
      $props = (Get-ItemProperty $run).PSObject.Properties | Where-Object { $_.Name -notlike 'PS*' }
      $scope = if ($run -like 'HKCU:*') { 'this account' } else { 'all accounts' }
      foreach ($p in $props) { Write-Host ("  [..] {0}  ({1})" -f $p.Name, $scope) }
    }
  }

  Write-Host ''
  Write-Host 'Installed programs that can show pop-ups (remove or silence by hand)'
  $patterns = 'Microsoft 365', 'Microsoft Office', 'OneDrive', 'Teams', 'TeamViewer', 'ALYac', 'V3 Lite', 'AhnLab', 'Hancom', 'Google Chrome', 'Java', 'Copilot'
  $uninstall = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*'
  $apps = Get-ItemProperty $uninstall -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName } | Select-Object -ExpandProperty DisplayName -Unique
  $found = $apps | Where-Object { $n = $_; $patterns | Where-Object { $n -like "*$_*" } }
  if ($found) { $found | Sort-Object | ForEach-Object { Write-Host "  [..] $_" } } else { Write-Host '  (none found)' }

  Write-Host ''
  Write-Host 'By hand (this script cannot set these)'
  Write-Host '  - Touch monitor = main display; portrait orientation'
  Write-Host '  - BIOS: Power On by RTC Alarm (sites that shut down at night), ErP off; Restore on AC power loss = On'
  Write-Host '  - Settings > Accounts > Sign-in options > "If you have been away, when should Windows require you to sign in again" = Never'
  Write-Host '  - Card payment program starts with Windows (card-terminal sites)'
  Write-Host ''
  if ($missing -eq 0) { Write-Host 'All settings this script manages are in place.' } else { Write-Host "$missing setting(s) not in place - run without -Check (as Administrator) to apply." }
}

function Invoke-Apply {
  if (-not (Test-Admin)) { Write-Error 'Run this in an ELEVATED PowerShell (Run as administrator), signed in as the kiosk account.'; exit 1 }
  if (-not (Test-Path (Join-Path $env:LOCALAPPDATA 'Programs\witworldwide')) -and -not (Test-Path (Join-Path $env:LOCALAPPDATA 'Programs\witworldwide-beta'))) {
    Write-Warning 'The kiosk app is not installed for this account. HKCU settings would go to the wrong account. Sign in as the kiosk account and run again.'
    exit 1
  }
  if (-not (Test-Path $BackupDir)) { New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null }
  $backup = Read-Backup
  Write-Host 'Applying kiosk lockdown...'
  foreach ($s in $Settings) {
    $k = Key $s
    if (-not $backup.ContainsKey($k)) {
      # First apply: remember what was there, so -Revert restores it exactly.
      $backup[$k] = @{ Path = $s.Path; Name = $s.Name; Value = (Get-RegValue $s.Path $s.Name); Kind = (Get-RegKind $s.Path $s.Name) }
    }
    $type = if ($s.Type) { $s.Type } else { 'DWord' }
    Set-RegValue $s.Path $s.Name $s.Value $type
    Write-Host "  $($s.What)"
  }
  $backup | ConvertTo-Json -Depth 4 | Set-Content -Path $BackupFile -Encoding UTF8

  # Power: screen and sleep never (AC), no sign-in after wake.
  & powercfg /change monitor-timeout-ac 0 | Out-Null
  & powercfg /change standby-timeout-ac 0 | Out-Null
  & powercfg /SETACVALUEINDEX SCHEME_CURRENT SUB_NONE CONSOLELOCK 0 | Out-Null
  & powercfg /SETACTIVE SCHEME_CURRENT | Out-Null
  Write-Host '  Screen off / sleep: never (AC); no sign-in after wake'

  if ((Get-TimeZone).Id -ne 'Korea Standard Time') { Set-TimeZone -Id 'Korea Standard Time'; Write-Host '  Time zone: Seoul' }

  Write-Host ''
  Write-Host "Done. Previous values saved to $BackupFile"
  Write-Host 'SIGN OUT or REBOOT for every setting to take effect, then run with -Check.'
  Write-Host 'Remote work: Ctrl+Alt+Shift+K hides the kiosk app for 15 minutes (press again to bring it back).'
}

function Invoke-Revert {
  if (-not (Test-Admin)) { Write-Error 'Run this in an ELEVATED PowerShell (Run as administrator).'; exit 1 }
  $backup = Read-Backup
  if ($backup.Count -eq 0) { Write-Host "No backup at $BackupFile - nothing to revert."; exit 0 }
  Write-Host 'Reverting kiosk lockdown...'
  foreach ($k in $backup.Keys) {
    $b = $backup[$k]
    if ($null -eq $b.Value) {
      Remove-ItemProperty -Path $b.Path -Name $b.Name -ErrorAction SilentlyContinue
      Write-Host "  removed  $k"
    } else {
      $kind = if ($b.Kind) { $b.Kind } else { 'DWord' }
      Set-RegValue $b.Path $b.Name $b.Value $kind
      Write-Host "  restored $k = $($b.Value)"
    }
  }
  Remove-Item $BackupFile -Force
  Write-Host 'Reverted (power and time zone left as they are). Sign out / reboot to apply.'
}

if ($Check) { Invoke-Check; exit 0 }
if ($Revert) { Invoke-Revert; exit 0 }
Invoke-Apply
