# Runs ctl.sh (same verbs as the server's scripts/ctl.sh) with Git's bash, so it works from PowerShell.
#   local-deploy\ctl.ps1 <action> [service] [options]      (see ctl.sh for the actions)
param([Parameter(ValueFromRemainingArguments = $true)][string[]]$Rest)

$ErrorActionPreference = 'Stop'

# Not the first "bash" on the PATH: on Windows that can be the WSL one.
$bash = $null
$git = Get-Command git -ErrorAction SilentlyContinue
if ($git) {
    $candidate = Join-Path (Split-Path (Split-Path $git.Source)) 'bin\bash.exe'
    if (Test-Path $candidate) { $bash = $candidate }
}
if (-not $bash) { $candidate = "$env:ProgramFiles\Git\bin\bash.exe"; if (Test-Path $candidate) { $bash = $candidate } }
if (-not $bash) { [Console]::Error.WriteLine('error: Git for Windows (Git Bash) is needed to run ctl.sh'); exit 1 }

$script = Join-Path $PSScriptRoot 'ctl.sh'
& $bash $script @Rest
exit $LASTEXITCODE
