# Installs what the project needs on Windows (Node.js + MongoDB), then prepares the project.
# Started by 1-SETUP-Windows.bat (as administrator). Safe to run again.
$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Set-Location (Split-Path -Parent $PSScriptRoot)

function Say($m) { Write-Host $m }
function Refresh-Path {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
}
function Has($c) { return [bool](Get-Command $c -ErrorAction SilentlyContinue) }
function NodeOk {
  if (-not (Has 'node')) { return $false }
  $v = (& node -p "process.versions.node") 2>$null
  if (-not $v) { return $false }
  $p = $v.Split('.')
  $major = [int]$p[0]; $minor = [int]$p[1]
  return ($major -gt 20) -or ($major -eq 20 -and $minor -ge 6)
}
function Download($url, $out) {
  Say "  downloading $url"
  Invoke-WebRequest -Uri $url -OutFile $out -UseBasicParsing
}
function Stop-With($m) {
  Write-Host ""
  Write-Host "STOPPED: $m" -ForegroundColor Red
  exit 1
}

Say "======================================================="
Say "  RoadGuard AI - Windows setup"
Say "======================================================="

# ---------- Node.js ----------
Say ""
Say "[1/3] Node.js"
Refresh-Path
if (NodeOk) {
  Say "Node.js $(& node -v) is installed - OK"
} else {
  Say "Installing Node.js (LTS)... this takes a minute or two."
  $done = $false
  if (Has 'winget') {
    winget install --id OpenJS.NodeJS.LTS -e --silent --accept-package-agreements --accept-source-agreements
    Refresh-Path
    $done = NodeOk
  }
  if (-not $done) {
    try {
      $idx = Invoke-RestMethod -Uri 'https://nodejs.org/dist/index.json'
      $ver = ($idx | Where-Object { $_.lts } | Select-Object -First 1).version
      $msi = Join-Path $env:TEMP "node-$ver-x64.msi"
      Download "https://nodejs.org/dist/$ver/node-$ver-x64.msi" $msi
      Start-Process msiexec.exe -ArgumentList "/i `"$msi`" /qn /norestart" -Wait
      Refresh-Path
    } catch { Say "Download failed: $($_.Exception.Message)" }
  }
  if (-not (NodeOk)) { Stop-With "Node.js could not be installed automatically. Install the LTS version from https://nodejs.org, then run this setup again." }
  Say "Node.js $(& node -v) installed - OK"
}

# ---------- MongoDB ----------
Say ""
Say "[2/3] MongoDB"
$svc = Get-Service -Name 'MongoDB' -ErrorAction SilentlyContinue
if (-not $svc) {
  Say "Installing MongoDB Community Server... this can take several minutes."
  if (Has 'winget') {
    winget install --id MongoDB.Server -e --silent --accept-package-agreements --accept-source-agreements
  }
  $svc = Get-Service -Name 'MongoDB' -ErrorAction SilentlyContinue
  if (-not $svc) {
    try {
      $msi = Join-Path $env:TEMP 'mongodb-install.msi'
      Download 'https://fastdl.mongodb.org/windows/mongodb-windows-x86_64-8.0.4-signed.msi' $msi
      Start-Process msiexec.exe -ArgumentList "/i `"$msi`" /qn /norestart" -Wait
    } catch { Say "Download failed: $($_.Exception.Message)" }
    $svc = Get-Service -Name 'MongoDB' -ErrorAction SilentlyContinue
  }
}
if ($svc) {
  Set-Service -Name 'MongoDB' -StartupType Automatic
  if ((Get-Service -Name 'MongoDB').Status -ne 'Running') { Start-Service -Name 'MongoDB' }
  Start-Sleep -Seconds 3
  Say "MongoDB service is running - OK"
} else {
  Say "MongoDB could not be installed automatically."
  Say "That is fine: the next step will ask you for a free MongoDB Atlas connection string instead."
}

# ---------- Project ----------
Say ""
Say "[3/3] Project (packages, settings, demo data)"
Refresh-Path
& node scripts/setup-start.mjs --setup-only
if ($LASTEXITCODE -ne 0) { Stop-With "Project setup did not finish. Read the message above." }
exit 0
