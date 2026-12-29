param([Parameter(Mandatory=$true)][string]$Folder)
$ErrorActionPreference = 'Stop'
if (!(Test-Path -LiteralPath $Folder)) { throw 'Test build is missing' }
$exe = Join-Path $Folder 'Super Emulation System.exe'
$log = Join-Path $Folder 'test.log'
if (Test-Path -LiteralPath $log) { throw 'Use a fresh test directory' }
foreach ($run in 1,2) {
    $proc = Start-Process -FilePath $exe -WorkingDirectory $Folder -PassThru -WindowStyle Hidden
    if (!$proc.WaitForExit(55000)) { throw "Desktop smoke test timed out on launch $run" }
    if (Test-Path -LiteralPath $log) { Get-Content -LiteralPath $log }
    if ($proc.ExitCode -ne 0) { throw "Desktop test exited with $($proc.ExitCode)" }
    if (!(Test-Path -LiteralPath $log)) { throw 'No report from the test window' }
    foreach ($slot in 0,1) {
        $saves = @(Get-ChildItem -LiteralPath (Join-Path $Folder 'Saves') -Filter "*-$slot.ses" -File)
        if ($saves.Count -ne 1 -or $saves[0].Length -lt 397389) { throw "Invalid save in slot $slot" }
    }
    Start-Sleep -Seconds 1
}
if (!(Select-String -LiteralPath $log -SimpleMatch 'Profile persistence and auto-save OK')) { throw 'Profile did not persist' }
