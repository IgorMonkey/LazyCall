# Production NSIS identity. Run each baseline in a separate disposable Windows job.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('full', 'web')][string]$InstallerKind,
    [Parameter(Mandatory)][string]$Assets
)
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:GITHUB_REPOSITORY -ne 'IgorMonkey/LazyCall' -or
    $env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows' -or
    $env:ImageOS -ne 'win22' -or -not $env:RUNNER_TEMP) {
    throw 'Only run on a fresh LazyCall GitHub-hosted windows-2022 runner.'
}

$guid = '66f72dfa-b7dc-5cec-b3f0-c6302236ff6e' # local.callme.app
$uninstall = "Microsoft\Windows\CurrentVersion\Uninstall\$guid"
$work = Join-Path $env:RUNNER_TEMP 'lazycall-migration'
$install = Join-Path $work 'installed'
$profilePath = Join-Path $env:APPDATA 'CallMe'
$oldCache = Join-Path $env:LOCALAPPDATA 'lazycall-updater'
$cache = Join-Path $env:LOCALAPPDATA 'callme-updater'
foreach ($path in @($work, $profilePath, "$env:APPDATA\LazyCall", $oldCache, $cache,
    "$env:LOCALAPPDATA\Programs\LazyCall", "$env:ProgramFiles\LazyCall",
    "HKCU:\Software\$guid", "HKCU:\Software\$uninstall", "HKLM:\Software\$guid",
    "HKLM:\Software\$uninstall", "HKLM:\Software\WOW6432Node\$guid", "HKLM:\Software\WOW6432Node\$uninstall")) {
    if (Test-Path -LiteralPath $path) { throw "Prior installation or test state at $path" }
}
if (Get-Process -Name LazyCall -ErrorAction SilentlyContinue) { throw 'LazyCall is already running.' }
$null = New-Item -ItemType Directory -Path $work
$candidate = (Get-Item -LiteralPath (Join-Path $Assets 'LazyCall-Setup-0.6.0.exe')).FullName
$candidateHash = (Get-FileHash -LiteralPath $candidate -Algorithm SHA256).Hash
$sums = Get-Content -LiteralPath (Join-Path $Assets 'SHA256SUMS.txt')
if ($sums -notcontains "$candidateHash  LazyCall-Setup-0.6.0.exe") {
    throw 'The downloaded full installer does not match the build checksums.'
}

function Assert-Digest([string]$File, [string]$Expected) {
    if ((Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash -ne $Expected) {
        throw "Unexpected SHA-256 for $File"
    }
}

function Get-PinnedDownload([string]$Url, [string]$File, [string]$Hash) {
    curl.exe --fail --silent --show-error --location --proto '=https' --retry 2 --max-time 480 --output $File $Url
    if ($LASTEXITCODE -ne 0) { throw "Download failed for $File" }
    Assert-Digest $File $Hash
}

function Invoke-Setup([string]$File, [string]$Options) {
    Write-Host "Running $(Split-Path -Leaf $File) $Options"
    $process = Start-Process -FilePath $File -ArgumentList $Options -WorkingDirectory $work -WindowStyle Hidden -PassThru
    if (-not $process.WaitForExit(600000)) {
        $process.Kill($true)
        throw "Setup timed out for $File"
    }
    if ($process.ExitCode -ne 0) { throw "Setup failed for $File with exit code $($process.ExitCode)" }
}

function Test-Installation([string]$Version, [string]$Stage) {
    $location = Get-ItemPropertyValue -LiteralPath "HKCU:\Software\$guid" -Name InstallLocation
    $versionInRegistry = Get-ItemPropertyValue -LiteralPath "HKCU:\Software\$uninstall" -Name DisplayVersion
    if ($location -ne $install -or $versionInRegistry -ne $Version) { throw "Unexpected per-user installation at $location, $versionInRegistry" }
    if ($Version -eq '0.6.0') { Assert-Digest "$cache\installer.exe" $candidateHash }
    Assert-Digest "$install\resources\whisper\ggml-large-v3-turbo-q5_0.bin" '394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2'
    node "$PSScriptRoot\fixtures\migration-profile.cjs" $Version $Stage
    if ($LASTEXITCODE -ne 0) { throw "Installed profile check failed during $Stage" }
}

# The published silent installers require the VC runtime to be present already.
$vc = Get-ItemProperty -LiteralPath 'HKLM:\SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64' -ErrorAction SilentlyContinue
if ($vc.Installed -ne 1 -or [version]$vc.Version.TrimStart('v') -lt [version]'14.51.36247.0') {
    $digest = '843068991daaa1f73ad9f6239bce4d0f6a07a51f18c37ea2a867e9beca71295c'
    Get-PinnedDownload "https://download.visualstudio.microsoft.com/download/pr/ebdab8e5-1d7b-4d9f-a11b-cbb1720c3b12/$($digest.ToUpperInvariant())/VC_redist.x64.exe" "$work\vc_redist.x64.exe" $digest
    Invoke-Setup "$work\vc_redist.x64.exe" '/install /quiet /norestart'
}

$release = 'https://github.com/IgorMonkey/LazyCall/releases/download/v0.5.0'
if ($InstallerKind -eq 'web') {
    $name = 'LazyCall-Web-Setup-0.5.0.exe'
    $hash = 'd92437763fa42d4ecd0a834f389ab7f7e5130e6d295bbdf0ffa6be58f19189ce'
} else {
    $name = 'LazyCall-Setup-0.5.0.exe'
    $hash = 'f912e2c2e70266e630bd422776c6338f7509c9bf9b207a16f8c309f6135cf1cd'
}
Get-PinnedDownload "$release/$name" "$work\$name" $hash
Invoke-Setup "$work\$name" "/currentuser /S /D=$install"
if ($InstallerKind -eq 'web') {
    # No adjacent archive was supplied. Check the payload the old web installer fetched.
    Assert-Digest "$oldCache\package.7z" '67a2f9111731144cd5f91365468babf546eed5f79d72a7ac8b245162d3961a65'
} else {
    Assert-Digest "$oldCache\installer.exe" $hash
}
Test-Installation '0.5.0' 'seed'

# Let the installer rediscover the registered location, just as on an updater launch.
Invoke-Setup $candidate '--updated /S'
Test-Installation '0.6.0' 'upgrade'
if ($InstallerKind -eq 'full') {
    Invoke-Setup "$work\$name" '/currentuser /S'
    Test-Installation '0.5.0' 'manual-rollback'
    Invoke-Setup $candidate '/currentuser /S'
    Test-Installation '0.6.0' 'reinstall'
}
Write-Host "Passed 0.5.0 $InstallerKind to 0.6.0 full on a fresh hosted runner."
