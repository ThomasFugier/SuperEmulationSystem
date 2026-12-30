param([Parameter(Mandatory=$true)][string]$Folder)
$ErrorActionPreference = 'Stop'
if (!(Test-Path -LiteralPath $Folder)) { throw 'Test build is missing' }
$exe = Join-Path $Folder 'Super Emulation System.exe'
$log = Join-Path $Folder 'test.log'
if (Test-Path -LiteralPath $log) { throw 'Use a fresh test directory' }
$original = $Folder
# Another window in front would hide the test: SES then pauses the game, as it should.
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--disable-features=CalculateNativeWinOcclusion'
# Players extract a downloaded ZIP, so every file carries Windows' internet mark.
Get-ChildItem -LiteralPath $Folder -Recurse -File | Where-Object Extension -ne '.exe' | ForEach-Object {
    Set-Content -LiteralPath $_.FullName -Stream Zone.Identifier -Value "[ZoneTransfer]`r`nZoneId=3"
}
foreach ($run in 1,2,3) {
    if ($run -eq 2) {
        $legacy = Join-Path $Folder 'Saves'
        [IO.Directory]::CreateDirectory($legacy) | Out-Null
        [IO.File]::WriteAllText((Join-Path $legacy (('a' * 64) + '.sav')), 'Test legacy save')
    }
    if ($run -eq 3) {
        $library = [IO.File]::ReadAllText((Join-Path $original '.ses-location'))
        if (!(Test-Path -LiteralPath (Join-Path $library 'Saves'))) { throw 'Copy did not complete' }
        $Folder = Join-Path $original 'Updated'
        [IO.Directory]::CreateDirectory($Folder) | Out-Null
        Copy-Item -LiteralPath $exe -Destination $Folder
        Copy-Item -LiteralPath (Join-Path $original 'System') -Destination $Folder -Recurse
        [IO.File]::WriteAllText((Join-Path $Folder 'reconnect.txt'), $library)
        $exe = Join-Path $Folder 'Super Emulation System.exe'
        $log = Join-Path $Folder 'test.log'
    }
    $proc = Start-Process -FilePath $exe -WorkingDirectory $Folder -PassThru -WindowStyle Hidden
    if (!$proc.WaitForExit(55000)) { throw "Desktop smoke test timed out on launch $run" }
    if (Test-Path -LiteralPath $log) { Get-Content -LiteralPath $log }
    if ($proc.ExitCode -ne 0) { throw "Desktop test exited with $($proc.ExitCode)" }
    if (!(Test-Path -LiteralPath $log)) { throw 'No report from the test window' }
    $data = if ($run -eq 1) { Join-Path $Folder 'Data' } else { [IO.File]::ReadAllText((Join-Path $Folder '.ses-location')) }
    if ($run -eq 3 -and $library -ne $data) { throw 'Update did not reconnect the library' }
    foreach ($slot in 0,1) {
        $saves = @(Get-ChildItem -LiteralPath (Join-Path $data 'Saves') -Filter "*-$slot.ses" -File)
        if ($saves.Count -ne 1 -or $saves[0].Length -lt 397389) { throw "Invalid save in slot $slot" }
    }
    Start-Sleep -Seconds 1
}
if (!(Select-String -LiteralPath $log -SimpleMatch 'Profile persistence and auto-save OK')) { throw 'Profile did not persist' }
