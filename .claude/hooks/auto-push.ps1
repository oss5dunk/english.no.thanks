# Stop: auto commit + push if changes exist
Set-Location $PSScriptRoot/../..
$status = git status --porcelain
if ($status) {
  git add -A
  $ts = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
  git commit -q -m "auto: update $ts" -m "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
}
$ahead = git rev-list --count '@{u}..HEAD' 2>$null
if ($status -or $LASTEXITCODE -ne 0 -or $ahead -gt 0) {
  git push -u origin main
}
exit 0
