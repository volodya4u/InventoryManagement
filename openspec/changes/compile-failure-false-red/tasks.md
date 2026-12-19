# Tasks — compile-failure-false-red

## 1. Test first

- [x] 1.1 Write the acceptance test, give the warnings-only fixture its goal line, and record the test red on an
  assertion through `node scripts/test-run.mjs harness scripts/dod-checks.test.mjs`.

## 2. Fix

- [x] 2.1 Make `compileFailure` require Maven's failure line for the compiler goal, and record the test green.

## 3. Verify and deliver

- [x] 3.1 Add an autonomy-log row and update `docs/current-state.md`.
- [ ] 3.2 Run `node scripts/dod.mjs` and each Factory check from `AGENTS.md` on its own, get a fresh read-only review,
  commit, check `node scripts/pr-evidence.mjs origin/main HEAD`, and open a pull request.
