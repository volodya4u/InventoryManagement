# Tasks

## Slice 0: this plan

- [x] 1. Get the owner's approval of the plan.
- [x] 2. Record a controlled break for each criterion with `scripts/break-run.mjs`. Each one edits `scripts/check-review.mjs`, which the
  owner allowed, and restores it. The locked file is the same before and after.
- [x] 3. Point `docs/current-state.md` at this change.
- [ ] 4. Run `node scripts/dod.mjs`, the Factory checks and the `reviewer` subagent, then commit, run
  `node scripts/pr-evidence.mjs origin/main HEAD` and open the pull request.

## Later slices

Each one starts only after the owner approves it, and is ticked when its pull request is merged.

- [ ] 5. Slice 1: the owner chooses the name and approves creating the repository. Then the Review gate.
- [ ] 6. Slice 2: the Definition of done gate and the CI report.
- [ ] 7. Slice 3: the guide, the live check and version 0.1.0. The owner approves the release.
- [ ] 8. Slice 4: this repository uses version 0.1.0, through an OpenSpec change of its own. The owner approves the edit to the lock.
- [ ] 9. Archive this change. Slice 5 is planned in the new repository.
