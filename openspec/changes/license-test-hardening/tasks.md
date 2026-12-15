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

## Workflow follow-up

- Stage the slice, run the read-only reviewer with `fork_turns` set to `none`, and resolve blocking findings before
  committing. Run `node scripts/pr-evidence.mjs origin/main HEAD` after the commit.
- Push `codex/license-test-hardening` and open a draft pull request into `main`.
