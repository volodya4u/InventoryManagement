# Tasks

## 1. Harden the license assertion

- [x] 1.1 After owner approval, make `buildFileNamesTheProjectLicense` read the project licenses as XML. Start a
  recorded backend break run and confirm the test passes on the repository POM.
- [x] 1.2 Add a temporary URL-first second license. Record the assertion failure with `scripts/break-run.mjs break`,
  then run `restore` and confirm the test passes with `pom.xml` back to its original contents. Keep the run artifacts.
- [x] 1.3 Update `docs/current-state.md` with the hardened check and a link to the run evidence.

## 2. Verify the slice

- [x] 2.1 Run `node scripts/dod.mjs` and the individual Factory checks in `AGENTS.md`. Confirm the checks pass and
  keep the generated reports.

## Delivery

- The independent reviewer approved the slice, and `node scripts/pr-evidence.mjs origin/main HEAD` passed.
  [PR #185](https://github.com/volodya4u/InventoryManagement/pull/185) merged into `main` on 2026-12-15.
- The test failed on the license assertion during the controlled break and passed after restoring `pom.xml`.
  [Run record](../../../../docs/evidence/break-runs/20261215T071524Z-7448/run.json)
