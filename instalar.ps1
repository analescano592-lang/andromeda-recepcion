$ErrorActionPreference = 'Stop'
try {
  $src  = Split-Path -Parent $MyInvocation.MyCommand.Path
  $dest = Join-Path $env:LOCALAPPDATA 'Andromeda'
  New-Item -ItemType Directory -Force $dest | Out-Null
  foreach ($f in 'index.html', 'app.js', 'styles.css', 'icono.png', 'icono.ico', 'logo.png') {
    Copy-Item (Join-Path $src $f) $dest -Force
  }
  $edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") |
    Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $edge) { throw 'No se encontró Microsoft Edge en esta computadora.' }
  $url = 'file:///' + ($dest -replace '\\', '/') + '/index.html'
  $sh = New-Object -ComObject WScript.Shell
  foreach ($dir in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
    $lnk = $sh.CreateShortcut((Join-Path $dir 'Andrómeda Recepción.lnk'))
    $lnk.TargetPath = $edge
    $lnk.Arguments = "--app=`"$url`" --window-size=1300,880"
    $lnk.IconLocation = (Join-Path $dest 'icono.ico') + ',0'
    $lnk.WorkingDirectory = $dest
    $lnk.Description = 'Andrómeda · Recepción'
    $lnk.Save()
  }
  Write-Host ''
  Write-Host '  Listo. La app quedó instalada.' -ForegroundColor Green
  Write-Host '  Abrila con el ícono "Andrómeda Recepción" del escritorio o del menú Inicio.'
  Write-Host '  (Si ya estaba instalada, se actualizó y los datos cargados se conservan.)'
  Write-Host ''
} catch {
  Write-Host ''
  Write-Host ('  No se pudo instalar: ' + $_.Exception.Message) -ForegroundColor Red
  Write-Host '  Asegurate de haber descomprimido el ZIP antes de ejecutar el instalador.'
  Write-Host ''
}
