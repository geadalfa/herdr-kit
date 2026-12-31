# Pull new commits from KirillSachkov/herdr-kit main into this fork. Never touches Herdr.
# Usage: powershell -NoProfile -File scripts/upstream-pull.ps1 [-Push]
# Exit codes: 0 ok or up to date, 2 not a git repo, 3 upstream remote mismatch,
# 4 dirty worktree or merge in progress, 5 not on main, 6 fetch failed,
# 7 merge conflict (merge aborted), 8 tests failed after merge, 9 push failed.
param([switch]$Push)

$ErrorActionPreference = "Continue"
$root = Split-Path -Parent $PSScriptRoot
$upstreamUrl = "https://github.com/KirillSachkov/herdr-kit.git"
$want = @("https://github.com/kirillsachkov/herdr-kit", "http://github.com/kirillsachkov/herdr-kit", "git@github.com:kirillsachkov/herdr-kit", "ssh://git@github.com/kirillsachkov/herdr-kit")

function Say([string]$line) { Write-Host $line }
function Stop-With([int]$code, [string]$text) { Write-Host $text; exit $code }

if (-not (Test-Path (Join-Path $root ".git"))) { Stop-With 2 "Not a git repository: $root" }

$branch = (& git -C $root rev-parse --abbrev-ref HEAD 2>$null | Select-Object -First 1)
if ($LASTEXITCODE -ne 0) { Stop-With 2 "Not a git repository: $root" }
if ($branch -ne "main") { Stop-With 5 "Current branch is '$branch'; switch to main first." }

$dirty = @(& git -C $root status --porcelain 2>$null)
if ($dirty.Count -gt 0) { Stop-With 4 "Working tree is dirty; commit or stash changes first." }
if (Test-Path (Join-Path $root ".git\MERGE_HEAD")) { Stop-With 4 "A merge is already in progress; finish or abort it first." }

$remotes = @(& git -C $root remote 2>$null)
if ($remotes -notcontains "upstream") {
  & git -C $root remote add upstream $upstreamUrl 2>$null | Out-Null
  if ($LASTEXITCODE -ne 0) { Stop-With 3 "Could not add upstream remote." }
  Say "Added upstream remote: $upstreamUrl"
} else {
  $url = (& git -C $root remote get-url upstream 2>$null | Select-Object -First 1)
  $norm = $url.Trim().ToLowerInvariant()
  if ($norm.EndsWith(".git")) { $norm = $norm.Substring(0, $norm.Length - 4) }
  if ($want -notcontains $norm) { Stop-With 3 "Remote upstream points to '$url', expected $upstreamUrl. Fix it first." }
}

& git -C $root fetch upstream --prune 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) { Stop-With 6 "git fetch upstream failed." }

$new = @(& git -C $root log --format="%h %s" "HEAD..upstream/main" 2>$null)
if ($LASTEXITCODE -ne 0) { Stop-With 6 "Could not list upstream commits." }
if ($new.Count -eq 0) {
  Say "Already up to date with upstream/main."
  exit 0
}

Say "New upstream commits ($($new.Count)):"
$new | ForEach-Object { Say "  $_" }
Say ""
$stat = @(& git -C $root diff --stat "HEAD...upstream/main" 2>$null)
$stat | ForEach-Object { Say "$_" }
Say ""

$merge = @(& git -C $root merge --no-ff --no-edit upstream/main 2>&1)
$mergeCode = $LASTEXITCODE
$merge | ForEach-Object { Say "$_" }
if ($mergeCode -ne 0) {
  $conflicts = @(& git -C $root diff --name-only --diff-filter=U 2>$null)
  & git -C $root merge --abort 2>&1 | Out-Null
  Say "Merge conflict in $($conflicts.Count) file(s):"
  $conflicts | ForEach-Object { Say "  $_" }
  Say "Merge aborted; the repository is clean again."
  exit 7
}
Say "Merged upstream/main into main."

$bun = Get-Command bun -ErrorAction SilentlyContinue
if ($null -eq $bun) {
  Say "Warning: bun not found; tests skipped."
} else {
  $tests = @(Get-ChildItem -Path (Join-Path $root "tests") -Filter "*.test.ts" | ForEach-Object { $_.FullName })
  Push-Location $root
  $testOut = @(& bun test @tests 2>&1)
  $testCode = $LASTEXITCODE
  Pop-Location
  $testOut | ForEach-Object { Say "$_" }
  if ($testCode -ne 0) { Stop-With 8 "tests failed after merge; fix before pushing" }
  Say "Tests passed."
}

if ($Push) {
  $pushOut = @(& git -C $root push origin main 2>&1)
  $pushCode = $LASTEXITCODE
  $pushOut | ForEach-Object { Say "$_" }
  if ($pushCode -ne 0) { Stop-With 9 "git push origin main failed." }
  Say "Pushed main to origin."
} else {
  Say "Merged locally. Push with: git push origin main (or re-run with -Push)."
}
exit 0
