---
description: Cut a reIS release — version bump and agreed What's new on test, the test→main release PR; merging it ships to the App Store, Google Play (production) and Chrome/Firefox in one run.
---

# /release

Ships a release off `test`: version bump + release notes → release PR into
`main` → merge tags `vX.Y.Z` → **`ship.yml` takes it to all three stores in the
same run**: the App Store (build, upload, submit for review), Google Play
production, and Chrome + Firefox. One summary table says what reached
each. Setup, secrets and the dry run: `docs/release-pipeline.md`.

A store submission cannot be recalled, and the merge is what triggers it. So the
release PR is the last gate: walk its checklist before merging.

## Steps

1. **Preflight** — run these and abort if anything is wrong:
   - `git status` — clean working tree
   - on `test`, up to date with `personal/test`
   - no release PR into `main` already open (`gh pr list --base main`)
   - read the current version from `package.json`
   - the repository secrets in `docs/release-pipeline.md` exist (a missing one
     fails its store's job first, naming it, but find out before the merge)

2. **Ask the user** (AskUserQuestion, all in one message):
   - New version number (suggest the next patch increment)
   - One-line description for the commit
   - The **What's new** text, in Czech: agreed with Dominik per release. It
     becomes `release-notes/<version>.cs.txt` (max 500 characters; one text feeds
     the App Store and Google Play).

3. **`npm run release:preflight -- --version X.Y.Z`**, with the version agreed in
   step 2 (never a guess: the new version's own App Store draft is left out of the
   blocker check). Read-only. It catches the two traps that each cost a manual
   detour after the 5.7.2 merge:
   - **main/test drift**: the release PR would conflict, now or after the bump.
     Sync first, *before* the bump: nothing may merge into `test` once the
     release PR is open.
   - **another iOS version in review, editable, or pending release**: `ship.yml`
     would upload the build and stop at the submit, and nobody notices (5.7.1,
     5.7.2). Tell Dominik and let him choose (wait, withdraw, or rename a stale
     record). Changing a version in App Store Connect never happens without his
     explicit OK.
   The recipes for both are in `docs/release-preflight.md`.
   Do not carry on past a finding.

4. **Bump on a branch off `test`**:
   - `package.json` `version`, `package-lock.json` (the root `version` in two
     places) and `wxt.config.ts` `manifest.version` — same value, or
     `release-tag.yml` refuses to tag
   - `release-notes/<version>.cs.txt` with the agreed text — the Release gate
     fails the PR without it
   - `npx wxt build && npx wxt build --browser firefox && npm run check:manifest -- --write`:
     `scripts/manifest-baseline.json` becomes this release's permissions. CI's
     `check:manifest` compares every later PR with it. If the file changes for
     any reason other than the `release` line or a warning-free permission (in
     `WARNING_FREE`, `scripts/lib/manifestPermissions.ts`), stop: a required host
     or static match changed, and that disables reIS for existing Chrome installs.
   - Commit `chore: bump to X.Y.Z - <description>`, PR into `test`, merge it

5. **Re-run `npm run release:preflight -- --version X.Y.Z`**, then **open the
   release PR** `test` → `main`. `release-checklist.yml` injects the
   checklist; `release-gate.yml` requires CI's *Build web preview* to have passed
   for that exact SHA, and the release notes file. Walk the checklist — the
   device item is the one that actually catches things. The Release gate fails
   the first time, every time: it runs before CI's build has reported. Rerun it.

6. **Merge it with a merge commit, never squash**: `gh pr merge <N> --merge
   --match-head-commit <sha>`, or the REST merge with `merge_method=merge`. This
   overrides the usual squash-merge habit for this one PR (and for a main→test
   sync PR). A squash puts a commit on `main` that `test` never had, and the next
   release PR conflicts (5.7.1 and 5.7.2 were squashed; 5.4.0–5.7.0 were not).
   `release-tag.yml` reads the merge commit's first parent, so tagging works the same.
   `release-tag.yml` pushes `vX.Y.Z`, then `ship.yml` runs in the
   same run. **This submits to the stores.** Nothing to run on a Mac.

7. **Read the summary** at the bottom of the run (`gh run list --workflow
   release-tag.yml`): App Store, Google Play, Chrome + Firefox. A red row names
   what failed; "Re-run failed jobs" is safe, because each step reads the store's
   state first. A store that needs a human (another App Store version stuck in
   review, a Play permission) says so in its job.

## Rules
- Never skip the preflight — a dirty tree means uncommitted work ships as part of the release.
- The release PR merges with a merge commit, never squash.
- Withdrawing an App Store version from review needs Dominik's OK, every time.
- `package.json`, `package-lock.json` and `wxt.config.ts` move together.
- Merging without a version change releases nothing, on purpose. The bump is the release.
- The release notes file is part of the release PR. No notes, no tag.
- A change to the pipeline itself (`ship.yml` and friends) is exercised by
  `ship-dryrun.yml` on its own PR: it builds and signs for real and releases
  nothing (Play opens and deletes a temporary edit). Do not merge it red.

## Running the pieces by hand

Each store job is a script, so a retry or an odd case does not need the workflow:

```bash
# iOS (on the Mac): build + upload, then attach and submit
git fetch --tags && git checkout vX.Y.Z && npm ci
npm run release:ios -- --tag vX.Y.Z
npx tsx scripts/release/ios-submit.ts --version X.Y.Z [--dry-run]

# Extension only
gh workflow run publish.yml --ref vX.Y.Z -f tag=vX.Y.Z
```

The whole pipeline can also be dispatched against an existing tag, with
`dry_run` on by default: Actions → Ship → Run workflow.
