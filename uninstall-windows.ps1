# singl uninstaller for Windows.
#   Double-click uninstall-windows.bat, or: .\uninstall-windows.ps1 [-ProfileDir "..."] [-FirefoxDir "..."]
# Removes the loader from the Firefox folder and singl.uc.js from the profile.
# Your userChrome.css is left alone: delete it or restore your backup
# (userChrome.css.before-singl-*) yourself.
param(
  [string]$ProfileDir = "",
  [string]$FirefoxDir = ""
)
if (-not $FirefoxDir) {
  foreach ($c in @("$env:ProgramFiles\Mozilla Firefox", "${env:ProgramFiles(x86)}\Mozilla Firefox")) {
    if ($c -and (Test-Path "$c\firefox.exe")) { $FirefoxDir = $c; break }
  }
}
if ($FirefoxDir) {
  Remove-Item "$FirefoxDir\config.js", "$FirefoxDir\defaults\pref\config-prefs.js" -ErrorAction SilentlyContinue
  Write-Host "Loader removed from $FirefoxDir"
}
$FfData = "$env:APPDATA\Mozilla\Firefox"
if (-not $ProfileDir -and (Test-Path "$FfData\installs.ini")) {
  $defs = Select-String -Path "$FfData\installs.ini" -Pattern '^Default=(.+)$' | ForEach-Object { $_.Matches[0].Groups[1].Value }
  $rel = ($defs | Where-Object { $_ -like "*default-release*" } | Select-Object -First 1)
  if (-not $rel) { $rel = $defs | Select-Object -First 1 }
  if ($rel) {
    $rel = $rel.Trim()
    if ([System.IO.Path]::IsPathRooted($rel)) { $ProfileDir = $rel } else { $ProfileDir = Join-Path $FfData ($rel -replace '/', '\') }
  }
}
if ($ProfileDir -and (Test-Path "$ProfileDir\chrome\singl.uc.js")) {
  Remove-Item "$ProfileDir\chrome\singl.uc.js"
  Write-Host "Removed singl.uc.js from $ProfileDir"
  Write-Host "Now remove or restore $ProfileDir\chrome\userChrome.css (singl's CSS hides the address bar without the script)."
}
Read-Host "Press Enter to close"
