# Lint the frontend and the backend

Status: Approved by the owner in plan mode on 2026-12-19

## Why

Nothing in the repository lints code. The only static check is `prettier --check` in `frontend/`, which formats code but
finds no bugs. The factory onboarding dropped its ESLint and `tsc` steps because there was no linter to call (ADR-0002).
So `node scripts/dod.mjs` and CI accept code that a linter would reject: a promise nobody awaits, an `any` that spreads,
a template control with no accessible name, a Java return value that is thrown away.

## What changes

- **Frontend.** ESLint with `typescript-eslint` (type-checked rules), `angular-eslint` (TypeScript and template rules)
  and the template accessibility rules, run by `ng lint` over `frontend/src` with no warnings allowed.
- **Backend.** Error Prone runs as a javac plugin in every `mvn verify`, together with javac's own `-Xlint` warnings, and
  `-Werror` turns every warning into an error.
- **Existing code.** Every finding on both sides is fixed in this change, without changing behaviour. A rule or check that
  is turned off has its reason next to it.
- **Harness.** `node scripts/dod.mjs` gets a "Frontend lint" row, and its backend row names a failed compilation instead of
  only counting test classes. CI's `build-and-test` job runs the same lint step. `.claude/settings.json` allows
  `pnpm exec ng lint`, Dependabot groups the ESLint packages, and the factory lock is re-sealed for the `ci.yml` edit.
- **Documents.** ADR-0014, `docs/agent-harness.md`, `docs/development.md`, `.claude/rules/frontend.md`,
  `docs/current-state.md`, `CHANGELOG.md` and an autonomy-log row.

This changes the build and the process gates, not product behaviour. No requirement row and no baseline spec changes.

## Out of scope

- Linting `scripts/`, `.claude/hooks/`, `.codex/` and `e2e/` (the owner left them out).
- A hook that lints each file as an agent edits it (the owner chose `dod.mjs` and CI only).
- `AGENTS.md`. It already names `node scripts/dod.mjs` as the whole Definition of done, so the new row needs no edit
  there, and an edit would require a paid eval run.
- A Java formatter or a style checker such as Checkstyle.

## Acceptance criteria

| # | Given / When / Then | Test |
| - | ------------------- | ---- |
| 1 | Given the output of a lint run, when the Definition of done judges it, then it passes only when the output says that all files pass linting, so a run that linted nothing or printed no summary fails | `scripts/dod-checks.test.mjs` › "lint verdict passes only when every file passes linting" |
| 2 | Given a lint run that found problems, when the Definition of done judges it, then it fails and its result gives ESLint's count of problems, errors and warnings | `scripts/dod-checks.test.mjs` › "lint verdict reports the problems ESLint found" |
| 3 | Given a backend run whose compilation failed, when the Definition of done judges it, then its result says the compilation failed, how many distinct errors and warnings with a source position it reported, and the first error, or the first warning when it reported no error, not only how many test classes ran | `scripts/dod-checks.test.mjs` › "backend verdict names a compile failure" |
| 4 | Given the CI workflow, when `build-and-test` runs, then a step after the formatting check runs `pnpm exec ng lint` in `frontend/` on the Node that Maven pinned | `scripts/ci-workflow.test.mjs` › "build-and-test lints the frontend" |
| 5 | Given `pom.xml` and `.mvn/jvm.config`, when the compiler runs, then Error Prone is on the annotation processor path and loaded with its required flags, javac's lint warnings are on and every warning is an error, and the JVM exports Error Prone needs are set | `scripts/lint-config.test.mjs` › "the compiler runs Error Prone with warnings as errors" |
| 6 | Given `frontend/angular.json` and the ESLint config, when `ng lint` runs, then it lints the TypeScript and HTML files under `src/`, allows no warnings, and applies the type-checked TypeScript rules and the template accessibility rules | `scripts/lint-config.test.mjs` › "the frontend lint target covers TypeScript and templates with no warnings" |

## Impact

- Affected files: `pom.xml`, the new `.mvn/jvm.config`, `frontend/package.json`, `frontend/pnpm-lock.yaml`,
  `frontend/angular.json`, the new `frontend/eslint.config.mjs`, `.github/workflows/ci.yml`, `.github/dependabot.yml`,
  `.claude/settings.json`, `scripts/dod.mjs`, `scripts/dod-checks.mjs`, their tests, the new `scripts/lint-config.test.mjs`,
  `factory-lock.json`, and the files under `frontend/src` and `src/` that the linters flag.
- Harness work with no MVP FR row or baseline spec delta.

## What the owner approved with this plan

1. New frontend devDependencies: `eslint`, `@eslint/js`, `typescript-eslint` and `angular-eslint`, with their lockfile
   change.
2. `pom.xml`: the compiler configuration and `error_prone_core` on the annotation processor path, and a new
   `.mvn/jvm.config`.
3. CI: the lint step in `ci.yml`, the Dependabot group, and the re-seal of `factory-lock.json`.
4. `.claude/settings.json`: allow exactly `pnpm exec ng lint`.
5. Fixes across `frontend/src` and `src/` that keep behaviour as it is. A fix that would change behaviour is a question for
   the owner, not part of this change.

## Changed after approval

Criterion 3 was reworded, with the same test and the same behaviour. It said the result gives "how many errors it
reported", but the result counts the distinct errors and warnings that carry a source position (Maven repeats each one),
and names the first error, or the first warning when there is none; the criterion now says so. `design.md` lists three
changes made while building it: `@angular-eslint/builder` became a direct
devDependency, because pnpm does not hoist it and `ng lint` could not find it; the javac lint category `serial` is off
too; and the accessibility and vision reports, made stale by the edits under `frontend/src`, were refreshed on
this branch with a new axe run and a fresh vision-judge round, as the owner chose. Besides the group the plan named,
`.github/dependabot.yml` also ignores the majors of `angular-eslint` and `@angular-eslint/*`, which follow Angular's
major through `ng update`, as Angular's own packages already are.
