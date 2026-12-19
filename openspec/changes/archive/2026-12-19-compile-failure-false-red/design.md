# Design — report a compile failure only when the compiler goal failed

## Signal

Maven ends a failed `compile` or `testCompile` with its own error summary, one line that starts with
`[ERROR] Failed to execute goal` and names the plugin, for example
`[ERROR] Failed to execute goal org.apache.maven.plugins:maven-compiler-plugin:3.16.0:compile (default-compile) on project inventory: Compilation failure`.
`compileFailure` now requires that line (`/^\[ERROR\] Failed to execute goal \S*:maven-compiler-plugin:/m`) instead of
the words "COMPILATION ERROR" or "Compilation failure" anywhere. The line must start the output line and name the
compiler plugin, so a test's log line does not match it, and a failure of another goal (Surefire, the frontend build)
is left to the test-class count as before. Everything after the gate (the distinct diagnostics, the first error or else
the first warning) is unchanged.

`BUILD FAILURE` alone was the first idea, but every failed goal prints it, so it would not tell a compile failure from a
failed test run.

## Checked against real output

The Error Prone runs of #188 left their Maven logs in `target/` (not committed). Over those logs the new check reports
the same four compile failures as before, with the same counts and first diagnostic, and none for the two passing builds.

## Criterion 2

The second test is a passing assertion from the start, since the fix already leaves a Surefire failure to the
test-class count. Its controlled break loosens `compilerGoalFailed` to any `Failed to execute goal` line: the test must
then fail on its assertion, and the restore must bring back the exact code of the head commit. The run is committed
under `docs/evidence/break-runs/` and replays with `node scripts/break-replay.mjs <run-id>`.

## Test fixture

The warnings-only case of "backend verdict names a compile failure" had no goal line, which real Maven always prints
after `warnings found and -Werror specified`. It gains `[INFO] BUILD FAILURE` and the `testCompile` goal line; its
expected result is unchanged.
