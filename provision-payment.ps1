# Sets this machine's card-terminal (TL-3800) settings for the payment agent
# built into the Kiosk App, and optionally retires the old pm2 payment agent.
# No project needed on the kiosk — this file ships next to the app
# (resources\provision-payment.ps1).
#
# Why per machine: every terminal has its own 단말기 ID, but the app's .env is
# the same file on every kiosk. The app reads these from kiosk-config.json and
# does NOT start the payment agent until a terminal ID is set here.
#
# Usage (PowerShell):
#   # Kiosk that still runs the pm2 agent — copy its settings, remove pm2:
#   powershell -ExecutionPolicy Bypass -File provision-payment.ps1 -RemovePm2
#
#   # Settings by hand (new kiosk, no pm2):
#   powershell -ExecutionPolicy Bypass -File provision-payment.ps1 -TerminalId 1234567890
#   powershell -ExecutionPolicy Bypass -File provision-payment.ps1 -TerminalId 1234567890 -Port COM3
#
#   # Read them from a specific agent .env:
#   powershell -ExecutionPolicy Bypass -File provision-payment.ps1 -FromAgentEnv C:\node-payment-agent\.env
#
#   -TerminalId    TL-3800 단말기 ID (TL3800_TERMINAL_ID)
#   -Port          COM port, e.g. COM3. Leave off to let the agent find it.
#   -BaudRate      Leave off unless the terminal is not on 9600.
#   -FromAgentEnv  Read TL3800_TERMINAL_ID / _PORT / _BAUD_RATE from that .env.
#                  Without it (and without -TerminalId) the script looks for the
#                  pm2 payment agent and reads ITS .env.
#   -RemovePm2     After saving, `pm2 delete` the payment agent and `pm2 save`,
#                  so it does not come back at boot. The app's own agent takes
#                  port 8080 over within a minute — no app restart needed.
#   -Beta          The side-by-side beta install (%APPDATA%\kiosk-app-beta).
#   -Lab           The side-by-side lab install (%APPDATA%\kiosk-app-lab).

param(
  [string]$TerminalId = '',
  [string]$Port = '',
  [string]$BaudRate = '',
  [string]$FromAgentEnv = '',
  [switch]$RemovePm2,
  [switch]$Beta,
  [switch]$Lab
)

$ErrorActionPreference = 'Stop'

function Read-DotEnv([string]$path) {
  $map = @{}
  foreach ($line in [System.IO.File]::ReadAllLines($path)) {
    if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$') {
      $map[$Matches[1]] = $Matches[2].Trim('"').Trim("'")
    }
  }
  return $map
}

# pm2 apps whose folder or script looks like the payment agent: name|cwd lines.
# Parsed with node (pm2 needs it anyway): PowerShell 5.1's ConvertFrom-Json
# chokes on pm2's env block, which has keys differing only by case (Path/PATH).
function Find-Pm2PaymentAgents {
  if (-not (Get-Command pm2 -ErrorAction SilentlyContinue)) { return @() }
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) { return @() }
  $raw = (& pm2 jlist 2>$null) -join "`n"
  if (-not $raw) { return @() }
  $js = 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const a=JSON.parse(s.slice(s.indexOf("[")));' +
        'for(const p of a){const e=p.pm2_env||{};const where=(e.pm_cwd||"")+" "+(e.pm_exec_path||"");' +
        'if(/payment/i.test(where+" "+p.name))console.log(p.name+"|"+(e.pm_cwd||""))}})'
  $out = $raw | & node -e $js
  return @($out | Where-Object { $_ })
}

# 1. Where to read settings from, if not given by hand.
$pm2Agents = Find-Pm2PaymentAgents
if (-not $TerminalId -and -not $FromAgentEnv) {
  foreach ($a in $pm2Agents) {
    $cwd = $a.Split('|')[1]
    $candidate = Join-Path $cwd '.env'
    if ($cwd -and (Test-Path $candidate)) { $FromAgentEnv = $candidate; break }
  }
}
if ($FromAgentEnv) {
  if (-not (Test-Path $FromAgentEnv)) { Write-Error "Agent .env not found: $FromAgentEnv"; exit 1 }
  $envMap = Read-DotEnv $FromAgentEnv
  if (-not $TerminalId) { $TerminalId = "$($envMap['TL3800_TERMINAL_ID'])" }
  if (-not $Port) { $Port = "$($envMap['TL3800_PORT'])" }
  if (-not $BaudRate) { $BaudRate = "$($envMap['TL3800_BAUD_RATE'])" }
  Write-Host "Read settings from $FromAgentEnv"
}
$TerminalId = $TerminalId.Trim()
if (-not $TerminalId) {
  Write-Error 'No terminal ID. Pass -TerminalId <단말기 ID> (or -FromAgentEnv <path to the agent .env>).'
  exit 1
}

# 2. Merge into kiosk-config.json (same folder lookup as provision-kiosk.ps1).
$names = if ($Lab) { @('kiosk-app-lab') } elseif ($Beta) { @('kiosk-app-beta') } else { @('kiosk-app', 'Kiosk App') }
$candidates = $names | ForEach-Object { Join-Path $env:APPDATA $_ }
$dir = $candidates | Where-Object { Test-Path (Join-Path $_ 'data\kiosk.db') } | Select-Object -First 1
if (-not $dir) { $dir = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1 }
if (-not $dir) {
  $dir = $candidates[0]
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
}
$file = Join-Path $dir 'kiosk-config.json'

$config = [ordered]@{}
if (Test-Path $file) {
  $text = [System.IO.File]::ReadAllText($file)
  if ($text.Trim()) {
    $obj = $text | ConvertFrom-Json
    foreach ($p in $obj.PSObject.Properties) { $config[$p.Name] = $p.Value }
  }
}
$config['paymentTerminalId'] = $TerminalId
foreach ($pair in @(@('paymentPort', $Port), @('paymentBaudRate', $BaudRate))) {
  $v = "$($pair[1])".Trim()
  if ($v) { $config[$pair[0]] = $v } elseif ($config.Contains($pair[0])) { $config.Remove($pair[0]) }
}
$json = $config | ConvertTo-Json -Compress -Depth 10
# WriteAllText = UTF-8 without BOM (a BOM breaks JSON.parse / electron-store).
[System.IO.File]::WriteAllText($file, $json)
Write-Host "OK -> $file"
Write-Host "  paymentTerminalId = $TerminalId"
Write-Host ("  paymentPort       = " + $(if ($Port) { $Port } else { '(auto-detect)' }))
if ($BaudRate) { Write-Host "  paymentBaudRate   = $BaudRate" }

# 3. Retire the pm2 agent.
if ($RemovePm2) {
  if ($pm2Agents.Count -eq 0) {
    Write-Host 'pm2: no payment agent found (already removed, or pm2 not on PATH for this user).'
  } else {
    foreach ($a in $pm2Agents) {
      $name = $a.Split('|')[0]
      Write-Host "pm2 delete $name"
      & pm2 delete $name | Out-Null
    }
    & pm2 save --force | Out-Null
    Write-Host 'pm2 saved. The app''s built-in agent takes over port 8080 within a minute.'
  }
} elseif ($pm2Agents.Count -gt 0) {
  Write-Host ''
  Write-Host 'NOTE: the pm2 payment agent is still running and keeps port 8080 + the COM port.'
  Write-Host '      The app''s built-in agent stands by until it is gone. Re-run with -RemovePm2.'
}
Write-Host ''
Write-Host 'A running app picks the terminal ID up within a minute; no restart needed.'
