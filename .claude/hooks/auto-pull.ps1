# SessionStart: pull latest from origin
Set-Location $PSScriptRoot/../..
git remote get-url origin *> $null
if ($LASTEXITCODE -ne 0) { exit 0 }
$remote = git ls-remote --heads origin 2>$null
if (-not $remote) { exit 0 }  # empty remote
git pull --rebase --autostash origin main
exit 0
