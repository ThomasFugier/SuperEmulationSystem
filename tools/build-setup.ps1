# Wraps a verified Product folder into SES-Setup.exe with Inno Setup 6.
param([string] $Source, [string] $Output)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$build = Join-Path $root '.build'
if (!$Source) { $Source = Join-Path $build 'Product' }
if (!$Output) { $Output = Join-Path $build 'Setup' }
$Source = [IO.Path]::GetFullPath($Source)
$Output = [IO.Path]::GetFullPath($Output)
$exe = Join-Path $Source 'Super Emulation System.exe'
if (!(Test-Path -LiteralPath $exe)) { throw 'Build the product first.' }
$iscc = @("${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe","$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe") | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (!$iscc) { throw 'Install Inno Setup 6 from https://jrsoftware.org/isdl.php' }
# The small WebView2 bootstrapper only runs on PCs that miss the runtime.
$runtime = Join-Path $build 'WebView2Setup.exe'
if (!(Test-Path -LiteralPath $runtime)) { Invoke-WebRequest 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' -OutFile $runtime -UseBasicParsing }
$sig = Get-AuthenticodeSignature -LiteralPath $runtime
if ($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notlike '*Microsoft Corporation*') { throw 'Invalid WebView2 installer signature' }
$version = (Get-Item -LiteralPath $exe).VersionInfo.ProductVersion
& $iscc /Qp "/DVersion=$version" "/DSource=$Source" "/DRuntime=$runtime" "/DOutput=$Output" (Join-Path $root 'windows/setup/SES.iss')
if ($LASTEXITCODE -ne 0) { throw 'Setup compilation failed' }
$setup = Join-Path $Output 'SES-Setup.exe'
if ((Get-Item -LiteralPath $setup).VersionInfo.ProductVersion.Trim() -ne $version) { throw 'Setup version mismatch' }
Write-Output $setup
