# Installs the build beside this script for the current Windows user: the fork
# build's zip ships it as install.ps1, next to herdr-app.exe (run install.cmd).
$ErrorActionPreference = "Stop"
# Only the file swap from the checkout installer: a running Herdr keeps running.
. "$PSScriptRoot\install-files.ps1"

$dir = Join-Path $env:LOCALAPPDATA "Programs\herdr-app"
Install-HerdrAppFiles "$PSScriptRoot\herdr-app.exe" "$PSScriptRoot\herdr-app.svg" $dir

$menu = Join-Path ([Environment]::GetFolderPath("Programs")) "Herdr.lnk"
$link = (New-Object -ComObject WScript.Shell).CreateShortcut($menu)
$link.TargetPath = Join-Path $dir "herdr-app.exe"
$link.WorkingDirectory = $env:USERPROFILE
$link.Description = "Terminals and coding agents that keep running"
$link.Save()
Write-Host "Installed herdr-app to $dir. Quit and reopen Herdr to use the new build."
