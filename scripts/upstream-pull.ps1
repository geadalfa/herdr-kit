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
function FirstLine($value) {
  $hit = @($value) | Where-Object { $null -ne $_ -and "$_".Trim() -ne "" } | Select-Object -First 1
  if ($null -eq $hit) { return "" }
  return "$hit".Trim()
}

# Resolve the repo without relying on a .git folder: worktrees have a .git file.
$insideRaw = & git -C $root rev-parse --is-inside-work-tree 2>$null
$insideCode = $LASTEXITCODE
$inside = FirstLine $insideRaw
if ($insideCode -ne 0 -or $inside -ne "true") { Stop-With 2 "Not a git repository: $root" }

$branchRaw = & git -C $root rev-parse --abbrev-ref HEAD 2>$null
$branchCode = $LASTEXITCODE
$branch = FirstLine $branchRaw
if ($branchCode -ne 0) { Stop-With 2 "Not a git repository: $root" }
if ($branch -ne "main") { Stop-With 5 "Current branch is '$branch'; switch to main first." }

$statusRaw = & git -C $root status --porcelain 2>$null
$statusCode = $LASTEXITCODE
if ($statusCode -ne 0) { Stop-With 2 "Not a git repository: $root" }
$dirty = @($statusRaw) | Where-Object { $null -ne $_ -and "$_".Trim() -ne "" }
if (@($dirty).Count -gt 0) { Stop-With 4 "Working tree is dirty; commit or stash changes first." }

& git -C $root rev-parse --verify -q MERGE_HEAD 2>$null | Out-Null
$mergeHeadCode = $LASTEXITCODE
if ($mergeHeadCode -eq 0) { Stop-With 4 "A merge is already in progress; finish or abort it first." }

$remotesRaw = & git -C $root remote 2>$null
$remotesCode = $LASTEXITCODE
if ($remotesCode -ne 0) { Stop-With 2 "Not a git repository: $root" }
$remotes = @($remotesRaw) | Where-Object { $null -ne $_ -and "$_".Trim() -ne "" } | ForEach-Object { "$_".Trim() }
if ($remotes -notcontains "upstream") {
  $addOut = & git -C $root remote add upstream $upstreamUrl 2>&1
  $addCode = $LASTEXITCODE
  if ($addCode -ne 0) { Stop-With 3 "Could not add upstream remote: $addOut" }
  Say "Added upstream remote: $upstreamUrl"
} else {
  $urlRaw = & git -C $root remote get-url upstream 2>$null
  $urlCode = $LASTEXITCODE
  $url = FirstLine $urlRaw
  if ($urlCode -ne 0 -or $url -eq "") { Stop-With 3 "Remote upstream has no URL. Fix it first." }
  $norm = $url.ToLowerInvariant()
  if ($norm.EndsWith(".git")) { $norm = $norm.Substring(0, $norm.Length - 4) }
  if ($want -notcontains $norm) { Stop-With 3 "Remote upstream points to '$url', expected $upstreamUrl. Fix it first." }
}

$fetchOut = & git -C $root fetch upstream --prune 2>&1
$fetchCode = $LASTEXITCODE
if ($fetchCode -ne 0) { Stop-With 6 "git fetch upstream failed." }

$newRaw = & git -C $root log --format="%h %s" "HEAD..upstream/main" 2>$null
$newCode = $LASTEXITCODE
if ($newCode -ne 0) { Stop-With 6 "Could not list upstream commits." }
$new = @($newRaw) | Where-Object { $null -ne $_ -and "$_".Trim() -ne "" }
if (@($new).Count -eq 0) {
  Say "Already up to date with upstream/main."
  exit 0
}

Say "New upstream commits ($(@($new).Count)):"
$new | ForEach-Object { Say "  $_" }
Say ""
$statRaw = & git -C $root diff --stat "HEAD...upstream/main" 2>$null
$stat = @($statRaw) | Where-Object { $null -ne $_ }
$stat | ForEach-Object { Say "$_" }
Say ""

$mergeRaw = & git -C $root merge --no-ff --no-edit upstream/main 2>&1
$mergeCode = $LASTEXITCODE
$merge = @($mergeRaw) | Where-Object { $null -ne $_ }
$merge | ForEach-Object { Say "$_" }
if ($mergeCode -ne 0) {
  $conflictRaw = & git -C $root diff --name-only --diff-filter=U 2>$null
  $conflicts = @($conflictRaw) | Where-Object { $null -ne $_ -and "$_".Trim() -ne "" }
  $abortOut = & git -C $root merge --abort 2>&1
  Say "Merge conflict in $(@($conflicts).Count) file(s):"
  $conflicts | ForEach-Object { Say "  $_" }
  Say "Merge aborted; the repository is clean again."
  exit 7
}
Say "Merged upstream/main into main."

$bun = Get-Command bun -ErrorAction SilentlyContinue
if ($null -eq $bun) {
  if ($Push) { Stop-With 8 "bun not found; cannot verify tests before -Push" }
  Say "Warning: bun not found; tests skipped."
} else {
  $wanted = @("tests/upstream.test.ts", "tests/lang.test.ts")
  $testFiles = @($wanted | ForEach-Object { Join-Path $root $_ } | Where-Object { Test-Path $_ })
  if (@($testFiles).Count -eq 0) {
    if ($Push) { Stop-With 8 "no gate test files found; cannot verify tests before -Push" }
    Say "Warning: no gate test files found; tests skipped."
  } else {
    Push-Location $root
    $testRaw = & bun test @testFiles 2>&1
    $testCode = $LASTEXITCODE
    Pop-Location
    $testOut = @($testRaw) | Where-Object { $null -ne $_ }
    $testOut | ForEach-Object { Say "$_" }
    if ($testCode -ne 0) { Stop-With 8 "tests failed after merge; fix before pushing" }
    Say "Tests passed."
  }
}

if ($Push) {
  $pushRaw = & git -C $root push origin main 2>&1
  $pushCode = $LASTEXITCODE
  $pushOut = @($pushRaw) | Where-Object { $null -ne $_ }
  $pushOut | ForEach-Object { Say "$_" }
  if ($pushCode -ne 0) { Stop-With 9 "git push origin main failed." }
  Say "Pushed main to origin."
} else {
  Say "Merged locally. Push with: git push origin main (or re-run with -Push)."
}
exit 0
