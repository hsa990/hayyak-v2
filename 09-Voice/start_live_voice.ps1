# Live voices for another device (the judges' screen on the Netlify site), in one go:
#   live ElevenLabs (5186) + OmniVoice (5182, if set up) + the voice gateway (5190) + a Cloudflare tunnel.
# Then it prints the address to open on the judges' device and copies it to the clipboard.
#
#   powershell -ExecutionPolicy Bypass -File 09-Voice\start_live_voice.ps1
#   options: -Budget 5000 (most ElevenLabs credits this run)  -Site https://hayyak-syntra.netlify.app
#            -OmniPython <path to the python.exe that has omnivoice installed>
# Needs: Python, cloudflared (winget install Cloudflare.cloudflared), the ElevenLabs key in ELEVENLABS_API_KEY
# or in 09-Voice\elevenlabs_key.txt (gitignored). Keep this window open during the demo; Ctrl+C stops everything.
param(
  [int]$Budget = 5000,
  [string]$Site = 'https://hayyak-syntra.netlify.app',
  [string]$OmniPython = ''
)
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$logs = Join-Path $here 'cache'
New-Item -ItemType Directory -Force $logs | Out-Null
$py = if (Get-Command py -ErrorAction SilentlyContinue) { 'py' } else { 'python' }
$started = @()

function Up($port) {
  try { (Invoke-WebRequest "http://127.0.0.1:$port/health" -UseBasicParsing -TimeoutSec 3).StatusCode -eq 200 } catch { $false }
}
function Start-Bg($exe, $argList, $name) {
  $p = Start-Process $exe -ArgumentList $argList -WorkingDirectory $here -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput (Join-Path $logs "$name.log") -RedirectStandardError (Join-Path $logs "$name.err.log")
  $script:started += $p
  $p
}

# 1. Live ElevenLabs
if (Up 5186) { Write-Host 'ElevenLabs server already running (its own credit cap applies)' }
else {
  if (-not $env:ELEVENLABS_API_KEY -and -not (Test-Path (Join-Path $here 'elevenlabs_key.txt'))) {
    Write-Host 'No ElevenLabs key: set ELEVENLABS_API_KEY or put it in 09-Voice\elevenlabs_key.txt' -ForegroundColor Red; exit 1
  }
  $env:ELEVEN_BUDGET = "$Budget"
  Start-Bg $py @('-u', 'eleven_server.py') 'eleven' | Out-Null
  Start-Sleep 2
  if (Up 5186) { Write-Host "ElevenLabs server on (cap $Budget credits)" } else { Write-Host 'ElevenLabs server did not start: see 09-Voice\cache\eleven.err.log' -ForegroundColor Red }
}

# 2. OmniVoice (optional, needs an NVIDIA GPU)
if (Up 5182) { Write-Host 'OmniVoice already running' }
else {
  if (-not $OmniPython) { $OmniPython = Join-Path $here '.venv-omni\Scripts\python.exe' }
  if (Test-Path $OmniPython) {
    Start-Bg $OmniPython @('-u', 'omni_server.py') 'omni' | Out-Null
    Write-Host 'OmniVoice starting (the model takes about a minute to load)'
  } else { Write-Host 'OmniVoice not set up here: live lines will use ElevenLabs, then the browser voice' -ForegroundColor Yellow }
}

# 3. Gateway: one door to both servers
if (-not (Up 5190)) { Start-Bg $py @('-u', 'voice_gateway.py') 'gateway' | Out-Null; Start-Sleep 1 }

# 4. Cloudflare tunnel (free, no account): gives a temporary https link to the gateway
$cf = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $cf) { $cf = @("$env:ProgramFiles\cloudflared\cloudflared.exe", "${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1 }
if (-not $cf) { Write-Host 'cloudflared missing: winget install Cloudflare.cloudflared' -ForegroundColor Red; exit 1 }
$cfLog = Join-Path $logs 'tunnel.err.log'
if (Test-Path $cfLog) { Remove-Item $cfLog }
Start-Bg $cf @('tunnel', '--no-autoupdate', '--url', 'http://127.0.0.1:5190') 'tunnel' | Out-Null
$link = $null
for ($i = 0; $i -lt 40 -and -not $link; $i++) {
  Start-Sleep 1
  if (Test-Path $cfLog) { $m = Select-String -Path $cfLog -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' | Select-Object -First 1; if ($m) { $link = $m.Matches[0].Value } }
}
if (-not $link) { Write-Host 'No tunnel link after 40 s: check the internet, see 09-Voice\cache\tunnel.err.log' -ForegroundColor Red; $started | Stop-Process -ErrorAction SilentlyContinue; exit 1 }

$open = "$Site/?voice=$link#/call"
Set-Clipboard $open
Write-Host ''
Write-Host 'Voice link:         ' $link -ForegroundColor Green
Write-Host 'Open on the judges'' device (copied to the clipboard):' -ForegroundColor Green
Write-Host "   $open"
Write-Host 'The Voice box there should say "(via link)". Keep this window open. Ctrl+C stops everything.'
try { while ($true) { Start-Sleep 5 } }
finally { $started | Stop-Process -ErrorAction SilentlyContinue; Write-Host 'Live voice stopped.' }
