# Report a compile failure only when the compiler goal failed

Status: Approved by the owner in chat on 2026-12-19 ("Fix it here"), after the reviewer of #188 flagged it
Kind: hardening

Criterion 1 is a fix and went red before it. Criterion 2 pins behaviour the fix already has, so it is shown red by a
recorded controlled break (`docs/evidence/break-runs/`); that is what the `Kind: hardening` line allows.

## Why

Since #188 (ADR-0014), `compileFailure` in `scripts/dod-checks.mjs` reports "compilation failed" as soon as the words
"COMPILATION ERROR" or "Compilation failure" appear anywhere in Maven's output. A passing build whose tests print either
phrase, for example a test that logs an expected compiler message, would show a red backend row in `node scripts/dod.mjs`
with "compilation failed: 0 errors, 0 warnings", and that red run would fail the `pr-evidence` Definition of done gate
with a message that points away from the real state. It fails safe (a false red, never a false green), and no test
prints those words today.

## What changes

- **Harness.** `compileFailure` reports a compile failure only when Maven's own failure line for the compiler goal is in
  the output: a line that starts with `[ERROR] Failed to execute goal` and names `maven-compiler-plugin`. Maven prints
  that line for every failed `compile` or `testCompile`, and a test's output does not start a line with it. The
  diagnostics it counts and the first one it names are unchanged.
- **Tests.** Two new tests in `scripts/dod-checks.test.mjs` (the second one at the owner's request, after the
  reviewer suggested it), and the warnings-only fixture of "backend verdict names a
  compile failure" gains the goal line that Maven prints after it.

No requirement row, baseline spec or product code changes.

## Out of scope

- Passing Maven's exit status to `backendVerdict`. `ci-test-guard.mjs` calls it without the output, and the output alone
  settles the question.

## Acceptance criteria

| # | Given / When / Then | Test |
| - | ------------------- | ---- |
| 1 | Given a backend run whose Maven output contains the words "COMPILATION ERROR" and "Compilation failure" but no failed compiler goal, when the Definition of done judges it, then it is judged by the test classes that ran, not reported as a failed compilation | `scripts/dod-checks.test.mjs` › "backend verdict ignores compile-failure words outside a failed compiler goal" |
| 2 | Given a backend run whose output contains those words and whose failed goal is another plugin's (Surefire), when the Definition of done judges it, then it is judged by the test classes that ran and their failures, not reported as a failed compilation | `scripts/dod-checks.test.mjs` › "backend verdict leaves another goal's failure to the test-class count" |

## Changed after approval

Criterion 2 was added at the owner's request in chat on 2026-12-19 ("add the Surefire assertion too"), after the reviewer
of #194 suggested it, so that loosening the check to any failed goal fails a test.

## Impact

- Affected files: `scripts/dod-checks.mjs`, `scripts/dod-checks.test.mjs`, `docs/autonomy-log.md`,
  `docs/current-state.md`.
- Harness work with no MVP FR row or baseline spec delta, like `add-linters`.
