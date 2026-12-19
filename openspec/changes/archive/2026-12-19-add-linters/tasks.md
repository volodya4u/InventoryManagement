# Tasks — add-linters

## 1. Tests first

- [x] 1.1 Write the six acceptance tests and record each one red on an assertion through
  `node scripts/test-run.mjs harness <file>`.

## 2. Harness

- [x] 2.1 Add `lintVerdict` and the compile-failure message of `backendVerdict` to `scripts/dod-checks.mjs`, and the
  "Frontend lint" row to `scripts/dod.mjs`.
- [x] 2.2 Add the "Frontend lint" step to `.github/workflows/ci.yml`, the ESLint group to `.github/dependabot.yml`, and
  `Bash(pnpm exec ng lint)` to the allow list in `.claude/settings.json`.

## 3. Linters

- [x] 3.1 Add the ESLint packages with pnpm, `frontend/eslint.config.mjs`, the `lint` target in `frontend/angular.json`
  and the `lint` script.
- [x] 3.2 Add Error Prone and the javac lint flags to `pom.xml`, and the JVM exports to `.mvn/jvm.config`.
- [x] 3.3 Run the linters on the existing code before fixing anything, then fix every finding without changing
  behaviour. Record each rule or check that is turned off, and why, in `design.md`. *As done:* the findings came from
  `ng lint` and `mvn test-compile` runs whose logs stayed in `target/`. The one red `dod.mjs` run recorded on the branch
  failed on a bug in `scripts/lint-config.test.mjs`, not on a lint finding, so the agent log holds no lint-red DodRun.
- [x] 3.4 Record the green runs of the six acceptance tests.

## 4. Verify and deliver

- [x] 4.1 Write ADR-0014 and update `docs/agent-harness.md`, `docs/development.md`, `.claude/rules/frontend.md`,
  `docs/current-state.md`, `CHANGELOG.md` and `docs/autonomy-log.md`.
- [x] 4.2 Re-seal `factory-lock.json` for the `ci.yml` edit.
- [x] 4.2a Bring `docs/qa/a11y-report.json` and `docs/qa/vision-report.json` up to date with the edited `frontend/src`,
  as the owner decides (`design.md`, "Changed after approval").
- [x] 4.3 Run `node scripts/dod.mjs` and each Factory check from `AGENTS.md` on its own, get a fresh read-only review
  and a security review, commit, check `node scripts/pr-evidence.mjs origin/main HEAD`, and open a pull request.

## Delivery

- The independent reviewer and the security review approved the slice, and `node scripts/pr-evidence.mjs origin/main HEAD`
  passed. [PR #188](https://github.com/volodya4u/InventoryManagement/pull/188) merged into `main` on 2026-12-19.
- The compile-failure false red its reviewer flagged was fixed in the
  [compile-failure-false-red slice](../2026-12-19-compile-failure-false-red/proposal.md).
