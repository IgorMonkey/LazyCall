# Production NSIS identity. Run each baseline in a separate disposable Windows job.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('full', 'web')][string]$InstallerKind,
    [Parameter(Mandatory)][string]$Assets
)
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:GITHUB_REPOSITORY -ne 'IgorMonkey/LazyCall' -or
    $env:GITHUB_EVENT_NAME -ne 'workflow_dispatch' -or $env:RUNNER_ENVIRONMENT -ne 'self-hosted' -or
    $env:RUNNER_OS -ne 'Windows' -or $env:RUNNER_ARCH -ne 'X64' -or
    $env:LAZYCALL_DISPOSABLE_MIGRATION -ne '1' -or -not $env:RUNNER_TEMP) {
    throw 'Only run on a dedicated, disposable LazyCall Windows x64 migration runner.'
}

$guid = '66f72dfa-b7dc-5cec-b3f0-c6302236ff6e' # local.callme.app
$uninstall = "Microsoft\Windows\CurrentVersion\Uninstall\$guid"
$work = Join-Path $env:RUNNER_TEMP 'lazycall-migration'
$install = Join-Path $work 'installed'
$profilePath = Join-Path $env:APPDATA 'CallMe'
# The two published NSIS packages store different files under different names.
$webCache = Join-Path $env:LOCALAPPDATA 'lazycall-updater'
$fullCache = Join-Path $env:LOCALAPPDATA 'callme-updater'
foreach ($path in @($work, $profilePath, "$env:APPDATA\LazyCall", $webCache, $fullCache,
    "$env:LOCALAPPDATA\Programs\LazyCall", "$env:ProgramFiles\LazyCall",
    "HKCU:\Software\$guid", "HKCU:\Software\$uninstall", "HKLM:\Software\$guid",
    "HKLM:\Software\$uninstall", "HKLM:\Software\WOW6432Node\$guid", "HKLM:\Software\WOW6432Node\$uninstall")) {
    if (Test-Path -LiteralPath $path) { throw "Prior installation or test state at $path" }
}
if (Get-Process -Name LazyCall -ErrorAction SilentlyContinue) { throw 'LazyCall is already running.' }
$null = New-Item -ItemType Directory -Path $work
$baselineVersion = '0.6.0'
$candidateVersion = (Get-Content -Raw -LiteralPath "$PSScriptRoot\..\package.json" | ConvertFrom-Json).version
if ([version]($candidateVersion.Split('-')[0]) -le [version]$baselineVersion) {
    throw "Candidate $candidateVersion must be newer than the published baseline $baselineVersion."
}
$candidateName = "LazyCall-Setup-$candidateVersion.exe"
$candidate = (Get-Item -LiteralPath (Join-Path $Assets $candidateName)).FullName
$candidateHash = (Get-FileHash -LiteralPath $candidate -Algorithm SHA256).Hash
$sums = Get-Content -LiteralPath (Join-Path $Assets 'SHA256SUMS.txt')
if ($sums -notcontains "$candidateHash  $candidateName") {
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
    if ($Version -eq $candidateVersion) {
        Assert-Digest "$fullCache\installer.exe" $candidateHash
    } elseif ($InstallerKind -eq 'web') {
        # No adjacent archive was supplied. Verify the payload the bootstrap downloaded.
        Assert-Digest "$webCache\package.7z" 'a0fa1f0146dc8cd2f2cddbeea27b0be63e7821e4f48b30e19b285315257ae2b5'
    } else {
        Assert-Digest "$fullCache\installer.exe" $baselineHash
    }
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

$release = "https://github.com/IgorMonkey/LazyCall/releases/download/v$baselineVersion"
if ($InstallerKind -eq 'web') {
    $name = "LazyCall-Web-Setup-$baselineVersion.exe"
    $baselineHash = '578f70216856bfdf2200e86768ad9e031e5894f7525cf7447861b505dd29d28e'
} else {
    $name = "LazyCall-Setup-$baselineVersion.exe"
    $baselineHash = '8da0a884e925d747efb4fe7ca72b2b96730b9378cce5dec3adfbfe96c90fb109'
}
Get-PinnedDownload "$release/$name" "$work\$name" $baselineHash
Invoke-Setup "$work\$name" "/currentuser /S /D=$install"
Test-Installation $baselineVersion 'seed'

# Let the installer rediscover the registered location, just as on an updater launch.
Invoke-Setup $candidate '--updated /S'
Test-Installation $candidateVersion 'upgrade'
if ($InstallerKind -eq 'full') {
    Invoke-Setup "$work\$name" '/currentuser /S'
    Test-Installation $baselineVersion 'manual-rollback'
    Invoke-Setup $candidate '/currentuser /S'
    Test-Installation $candidateVersion 'reinstall'
}
Write-Host "Passed $baselineVersion $InstallerKind to $candidateVersion full on a fresh Windows runner."
