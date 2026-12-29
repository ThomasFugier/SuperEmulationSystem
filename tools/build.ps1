param(
    [string] $Output,
    [switch] $TestBuild
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$build = Join-Path $root '.build'
if (!$Output) { $Output = Join-Path $build 'Product' }
$Output = [IO.Path]::GetFullPath($Output)
if ((Test-Path -LiteralPath $Output) -and (Get-ChildItem -LiteralPath $Output -Force | Where-Object Name -ne '.git')) {
    throw 'Build into a fresh output directory so no local data can enter a release.'
}
$manifest = [xml](Get-Content -LiteralPath (Join-Path $root 'windows/app.manifest') -Raw)
$appVersion = [version]$manifest.assembly.assemblyIdentity.version
if ($appVersion.Revision -ne 0) { throw 'Use Major.Minor.Patch.0 in the Windows manifest.' }
$version = '1.0.2903.40'
$expected = 'EF128016DD1E51C59178C827ED5B8AA3322C57AFA8675D930F8109505542AD74'
$sdk = Join-Path $build "WebView2-$version.zip"
[IO.Directory]::CreateDirectory($build) | Out-Null
if (!(Test-Path -LiteralPath $sdk)) {
    Invoke-WebRequest "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile $sdk -UseBasicParsing
}
if ((Get-FileHash -LiteralPath $sdk -Algorithm SHA256).Hash -ne $expected) { throw 'Unexpected WebView2 package digest' }
$system = Join-Path $Output 'System'
$licenses = Join-Path $system 'Licenses'
[IO.Directory]::CreateDirectory($licenses) | Out-Null
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::OpenRead($sdk)
try {
    foreach ($item in @('lib/net462/Microsoft.Web.WebView2.Core.dll','lib/net462/Microsoft.Web.WebView2.WinForms.dll','runtimes/win-x64/native/WebView2Loader.dll','LICENSE.txt','NOTICE.txt')) {
        $entry = $archive.GetEntry($item)
        if (!$entry) { throw "Missing $item" }
        $target = if ($item.EndsWith('.txt')) { Join-Path $licenses "WebView2-$item" } else { Join-Path $system $entry.Name }
        [IO.Compression.ZipFileExtensions]::ExtractToFile($entry,$target)
    }
} finally { $archive.Dispose() }
$credits = @{
    'lib/LICENSE.txt'='binjgb.txt'
    'lib/mgba/LICENSE.txt'='mGBA.txt'
    'lib/n64/LICENSE.txt'='N64Wasm.txt'
    'lib/n64/COPYING'='ParaLLEl-N64.txt'
    'lib/n64/OFL.txt'='PressStart2P.txt'
    'lib/THREE-LICENSE.txt'='Three.txt'
    'THIRD-PARTY.md'='Sources.txt'
}
foreach ($item in $credits.Keys) { Copy-Item -LiteralPath (Join-Path $root $item) -Destination (Join-Path $licenses $credits[$item]) }
Copy-Item -LiteralPath (Join-Path $root 'windows/Product.md') -Destination (Join-Path $Output 'README.md')
$csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$exe = Join-Path $Output 'Super Emulation System.exe'
$options = @('/nologo','/target:winexe','/platform:x64','/optimize+','/debug-','/codepage:65001',"/out:$exe",
    "/win32icon:$root\SES.ico","/win32manifest:$root\windows\app.manifest",
    "/reference:$system\Microsoft.Web.WebView2.Core.dll","/reference:$system\Microsoft.Web.WebView2.WinForms.dll",
    "$root\windows\Launcher.cs","$root\windows\ConsoleWindow.cs","$root\windows\DataFolder.cs")
if ($TestBuild) { $options += @('/define:SES_TEST',"$root\tests\Desktop.cs") }
$resource = Join-Path ([IO.Path]::GetTempPath()) ('ses-' + [Guid]::NewGuid().ToString('N') + '.tmp')
$assembly = $resource + '.cs'
try {
    @"
using System.Reflection;
[assembly: AssemblyVersion("$appVersion")]
[assembly: AssemblyFileVersion("$appVersion")]
[assembly: AssemblyInformationalVersion("$($appVersion.ToString(3))")]
"@ | Set-Content -LiteralPath $assembly -Encoding ASCII
    $options += $assembly
    & node (Join-Path $root 'pico/build.cjs') --embed $resource
    if ($LASTEXITCODE -ne 0) { throw 'Failed to build embedded interface' }
    & $csc @options "/resource:$resource,SES.html"
    if ($LASTEXITCODE -ne 0) { throw 'Windows compilation failed' }
    if ((Get-Item -LiteralPath $exe).VersionInfo.ProductVersion -ne $appVersion.ToString(3)) { throw 'Version mismatch' }
} finally {
    if (Test-Path -LiteralPath $assembly) { Remove-Item -LiteralPath $assembly -Force }
    if (Test-Path -LiteralPath $resource) { Remove-Item -LiteralPath $resource -Force }
}
Write-Output $exe
