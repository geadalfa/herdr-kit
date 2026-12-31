# Upstream updates (fork)

This fork lives at `geadalfa/herdr-kit` on `main` and follows `KirillSachkov/herdr-kit` on `main`. Herdr Kit asks the GitHub compare API when the window opens and every 15 minutes after that. Nothing from upstream is ever installed automatically.

## What the window shows

- A toast when upstream `main` has a head commit the fork does not have, at most once per head commit per app session.
- An accent dot on the arrow button beside Settings while upstream is ahead, with the tooltip `Upstream updates available`.
- An `Upstream` row in the Kit updates dialog with the number of new commits, a `Check upstream` button and the latest commits in the notes area. It never offers an install button.

## Pulling upstream

Run the pull script in the fork checkout and let Gemi merge the result:

```powershell
powershell -NoProfile -File scripts/upstream-pull.ps1
```

- Without `-Push` the script merges locally only and prints the push command.
- With `-Push` it pushes `main` to `origin` after the merge and the tests pass.
- After a merge it runs `bun test tests/upstream.test.ts tests/lang.test.ts`; a failure exits with code 8. Without bun it only warns unless `-Push` is set, and `-Push` then exits with code 8 instead of pushing unverified.
- On a conflict it aborts the merge, lists the files and exits with code 7.

## Engine updates

- Set the Kit updates channel to `Manual` (`off`) so the built-in updater does not offer an upstream engine build that would replace the fork mods.

```powershell
herdr-kitd update set channel off
```

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | Up to date or merged |
| 2 | Not a git repository |
| 3 | Upstream remote mismatch |
| 4 | Dirty worktree or merge in progress |
| 5 | Not on `main` |
| 6 | Fetch failed |
| 7 | Merge conflict, merge aborted |
| 8 | Tests failed after merge |
| 9 | Push failed |

See [README](../README.md) and [CHANGELOG](../CHANGELOG.md).
