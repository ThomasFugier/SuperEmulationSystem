# Installs, plays, updates and uninstalls on a disposable Windows account.
param([Parameter(Mandatory=$true)][string]$Setup, [Parameter(Mandatory=$true)][string]$Product)
$ErrorActionPreference = 'Stop'
if (!$env:CI) { throw 'This test installs and removes SES for the current user. Run it on a CI machine.' }
$name = 'Super Emulation System'
$app = Join-Path $env:LOCALAPPDATA "Programs\$name"
$data = Join-Path $app 'Data'
$exe = Join-Path $app "$name.exe"
$links = @((Join-Path ([Environment]::GetFolderPath('Programs')) "$name.lnk"),(Join-Path ([Environment]::GetFolderPath('Desktop')) "$name.lnk"))
if (Test-Path -LiteralPath $app) { throw 'SES is already installed' }
function Invoke-Quiet($file) {
    $log = Join-Path $env:RUNNER_TEMP 'setup.log'
    $proc = Start-Process -FilePath $file -ArgumentList '/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART',"/LOG=`"$log`"" -PassThru
    if (!$proc.WaitForExit(180000) -or $proc.ExitCode -ne 0) { Get-Content -LiteralPath $log -Tail 40; throw "Failed: $file $($proc.ExitCode)" }
}
function Assert-Installed {
    foreach ($file in Get-ChildItem -LiteralPath $Product -Recurse -File | Where-Object { $_.Name -ne 'README.md' -and $_.FullName -notlike '*\.git*' }) {
        $copy = Join-Path $app $file.FullName.Substring([IO.Path]::GetFullPath($Product).Length + 1)
        if ((Get-FileHash -LiteralPath $copy).Hash -ne (Get-FileHash -LiteralPath $file.FullName).Hash) { throw "Different file: $copy" }
    }
    foreach ($link in $links) { if (!(Test-Path -LiteralPath $link)) { throw "Missing shortcut $link" } }
}
function Start-Player {
    $proc = Start-Process -FilePath $exe -WorkingDirectory $app -PassThru
    $db = Join-Path $data 'Profile\EBWebView\Default\IndexedDB\https_ses.localhost_0.indexeddb.leveldb\CURRENT'
    for ($i = 0; $i -lt 120 -and !(Test-Path -LiteralPath $db); $i++) {
        if ($proc.HasExited) { throw 'SES closed while starting' }
        Start-Sleep -Milliseconds 500
    }
    if (!(Test-Path -LiteralPath $db)) { throw 'The library did not open' }
    Start-Sleep -Seconds 4
    if ($proc.HasExited) { throw 'SES closed after starting' }
    $proc
}
function Stop-Player($proc) {
    $proc.CloseMainWindow() | Out-Null
    if (!$proc.WaitForExit(15000)) { Stop-Process -Id $proc.Id -Force; throw 'SES did not close' }
    Start-Sleep -Seconds 2
}
Invoke-Quiet $Setup
Assert-Installed
Stop-Player (Start-Player)
Write-Output 'Install, shortcuts and first launch OK'
$save = Join-Path $data ('Saves\' + ('a' * 64) + '.sav')
[IO.File]::WriteAllText($save, 'Keep me')
Remove-Item -LiteralPath (Join-Path $app 'System\WebView2Loader.dll')
Invoke-Quiet $Setup
Assert-Installed
if ([IO.File]::ReadAllText($save) -ne 'Keep me') { throw 'The update touched a save' }
Stop-Player (Start-Player)
Write-Output 'Update over an existing library OK'
Invoke-Quiet (Join-Path $app 'unins000.exe')
for ($i = 0; $i -lt 40 -and (Test-Path -LiteralPath $exe); $i++) { Start-Sleep -Milliseconds 500 }
if ((Test-Path -LiteralPath $exe) -or (Test-Path -LiteralPath (Join-Path $app 'System'))) { throw 'Program files left behind' }
foreach ($link in $links) { if (Test-Path -LiteralPath $link) { throw 'Shortcut left behind' } }
if (!(Test-Path -LiteralPath $save)) { throw 'The uninstaller removed a save' }
Write-Output 'Uninstall keeps the library OK'
