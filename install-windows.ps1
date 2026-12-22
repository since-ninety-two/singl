# singl installer for Windows.
#   Double-click install-windows.bat (asks for administrator rights), or in PowerShell:
#   .\install-windows.ps1 [-ProfileDir "C:\path\to\profile"] [-FirefoxDir "C:\Program Files\Mozilla Firefox"]
# Administrator rights are needed to copy the loader into the Firefox install folder.
param(
  [string]$ProfileDir = "",
  [string]$FirefoxDir = ""
)
$ErrorActionPreference = "Stop"
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path

function Fail($msg) { Write-Host $msg -ForegroundColor Red; Read-Host "Press Enter to close"; exit 1 }

# Firefox install folder
if (-not $FirefoxDir) {
  foreach ($c in @("$env:ProgramFiles\Mozilla Firefox", "${env:ProgramFiles(x86)}\Mozilla Firefox")) {
    if ($c -and (Test-Path "$c\firefox.exe")) { $FirefoxDir = $c; break }
  }
}
if (-not $FirefoxDir -or -not (Test-Path "$FirefoxDir\firefox.exe")) {
  Fail "Firefox not found. Run again with -FirefoxDir `"C:\path\to\Mozilla Firefox`"."
}

# Profile folder: argument, or the default profile from installs.ini / profiles.ini
$FfData = "$env:APPDATA\Mozilla\Firefox"
if (-not $ProfileDir) {
  $rel = $null
  if (Test-Path "$FfData\installs.ini") {
    $defs = Select-String -Path "$FfData\installs.ini" -Pattern '^Default=(.+)$' | ForEach-Object { $_.Matches[0].Groups[1].Value }
    $rel = ($defs | Where-Object { $_ -like "*default-release*" } | Select-Object -First 1)
    if (-not $rel) { $rel = $defs | Select-Object -First 1 }
  }
  if (-not $rel) { Fail "Couldn't find your default profile. Run again with -ProfileDir (see about:profiles)." }
  $rel = $rel.Trim()
  if ([System.IO.Path]::IsPathRooted($rel)) { $ProfileDir = $rel } else { $ProfileDir = Join-Path $FfData ($rel -replace '/', '\') }
}
if (-not (Test-Path $ProfileDir)) { Fail "Profile folder not found: $ProfileDir" }

if (Get-Process firefox -ErrorAction SilentlyContinue) {
  Fail "Please close Firefox first, then run this again."
}

# 1) Loader (global, but only does something in profiles that have chrome\*.uc.js)
try {
  Copy-Item "$Here\loader\config.js" "$FirefoxDir\config.js" -Force
  New-Item -ItemType Directory -Force "$FirefoxDir\defaults\pref" | Out-Null
  Copy-Item "$Here\loader\config-prefs.js" "$FirefoxDir\defaults\pref\config-prefs.js" -Force
} catch {
  Fail "Couldn't write to $FirefoxDir. Run as administrator (use install-windows.bat)."
}

# 2) Profile files (an existing userChrome.css is backed up, not merged)
$Chrome = Join-Path $ProfileDir "chrome"
New-Item -ItemType Directory -Force $Chrome | Out-Null
$Css = Join-Path $Chrome "userChrome.css"
if ((Test-Path $Css) -and ((Get-FileHash $Css).Hash -ne (Get-FileHash "$Here\chrome\userChrome.css").Hash)) {
  $Bk = "$Css.before-singl-" + (Get-Date -Format "yyyyMMdd-HHmmss")
  Move-Item $Css $Bk
  Write-Host "Your old userChrome.css was backed up to: $Bk"
}
Copy-Item "$Here\chrome\userChrome.css", "$Here\chrome\singl.uc.js" $Chrome -Force

# 3) Prefs: enable userChrome.css; don't close tabs on double-click (that gesture opens the bar)
$UserJs = Join-Path $ProfileDir "user.js"
if (-not (Test-Path $UserJs)) { New-Item -ItemType File $UserJs | Out-Null }
$existing = [System.IO.File]::ReadAllText($UserJs)
foreach ($p in @('user_pref("toolkit.legacyUserProfileCustomizations.stylesheets", true);',
                 'user_pref("browser.tabs.closeTabByDblclick", false);')) {
  # .NET writes UTF-8 without a BOM (Windows PowerShell's Add-Content would add one)
  if (-not $existing.Contains($p)) { [System.IO.File]::AppendAllText($UserJs, "`r`n$p`r`n") }
}

Write-Host "singl installed into: $ProfileDir" -ForegroundColor Green
Write-Host "Start Firefox. Double-click a tab (or press Ctrl+L) to open the address bar."
Read-Host "Press Enter to close"
