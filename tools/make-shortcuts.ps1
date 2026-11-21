$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$electron = Join-Path $root 'node_modules\electron\dist\electron.exe'
if (-not (Test-Path $electron)) { throw "Electron was not found. Run 'npm install' in this folder first." }
$icon = Join-Path $root 'build\icon.ico'

$shell = New-Object -ComObject WScript.Shell
$dirs = @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))

# The app used to be called "Rich Notepad": remove its old shortcuts so there are no duplicates.
foreach ($d in $dirs) {
  $old = Join-Path $d 'Rich Notepad.lnk'
  if (Test-Path $old) { Remove-Item $old -Force; Write-Host "Removed old shortcut $old" }
}

foreach ($d in $dirs) {
  $t = Join-Path $d 'aRTE.lnk'
  $s = $shell.CreateShortcut($t)
  $s.TargetPath = $electron
  $s.Arguments = '"' + $root + '"'
  $s.WorkingDirectory = $root
  $s.IconLocation = $icon
  $s.Description = 'aRTE - a Rich Text Editor'
  $s.Save()
  Write-Host "Created $t"
}
