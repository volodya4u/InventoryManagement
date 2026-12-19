# ADR-0014: Lint the frontend with ESLint and the backend with Error Prone

- **Status:** Accepted
- **Date:** 2026-12-19
- **Deciders:** volodya4u (user), Claude

## Context

The repository had no linter. `prettier --check` in `frontend/` formats code but finds no bugs, and ADR-0002 dropped the
factory's ESLint and `tsc` steps because neither tool was installed. The Definition of done and CI therefore accepted
code that a linter rejects: a promise nobody awaits, an `any` that spreads through a component, a template control with
no accessible name, a Java return value that is thrown away. Agents write most of the code here, and a linter gives
them a fast, deterministic signal that the reviewer would otherwise have to catch by reading.

## Decision

- **Frontend:** ESLint through `ng lint` (`@angular-eslint/builder:lint`) over `src/**/*.ts` and `src/**/*.html`, with
  `maxWarnings: 0`. The flat config in `frontend/eslint.config.mjs` applies `@eslint/js` recommended, `typescript-eslint`
  `recommendedTypeChecked` (type-aware rules through the project service), `angular-eslint`'s TypeScript and template
  recommended rules, and its template accessibility rules. No stylistic preset, so ESLint never disagrees with Prettier.
- **Backend:** Error Prone as a javac plugin (`-Xplugin:ErrorProne`, `error_prone_core` on the annotation processor path),
  plus `-Xlint:all,-processing,-serial`, with `-Werror`, so every Error Prone or javac warning fails compilation. It runs inside
  `mvn verify`; no separate goal is needed. The JDK internals Error Prone uses are opened in `.mvn/jvm.config`.
- **No baseline:** every finding in the existing code is fixed in the change that adds the linters. A rule, a lint
  category or a check that is turned off is turned off where it applies, with the reason next to it, and listed in
  `openspec/changes/archive/2026-12-19-add-linters/design.md`.
- **Where it runs:** a "Frontend lint" row in `node scripts/dod.mjs` and a "Frontend lint" step in CI's `build-and-test`
  job. The backend's findings fail the existing "Backend build and tests" row and the "Build and test" step, and the row
  now names a failed compilation. No hook lints files while an agent edits them.
- **Scope:** the application code. `scripts/`, `.claude/hooks/`, `.codex/` and `e2e/` are not linted.

## Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| ESLint and Error Prone, all findings fixed (chosen) | Catches real bugs on both sides; one rule for old and new code | A large first diff; Error Prone needs JVM flags |
| PMD or SpotBugs for Java | No JVM flags; SpotBugs reads bytecode | More style noise (PMD) or false alarms on records and Spring beans (SpotBugs) |
| `-Xlint` only for Java | No new tool | Finds the least |
| A baseline that fails only on new findings | Small first diff | Old findings stay, and a baseline file to maintain |
| Lint each file after an agent edits it | Fastest feedback | Seconds added to every edit; a `.claude/settings.json` hook to maintain |

## Consequences

- `node scripts/dod.mjs` and CI fail on any lint error or warning on either side.
- A Dependabot update of Error Prone or the ESLint packages can add a check that fails on existing code. Its pull request
  then stays red, and a human decides whether to fix the code or turn the check off with a reason. angular-eslint's major
  follows Angular's, through `ng update`, so Dependabot ignores its majors.
- `-Xlint:all` with `-Werror` makes javac's `deprecation` and `removal` warnings fail the build too. A Dependabot update
  of Spring Boot, Mockito or another library that deprecates an API the code uses leaves its pull request red until the
  code moves off that API.
- Maven now reads `.mvn/jvm.config`. Every Maven run on this project, `spring-boot:run` included, starts with those
  `--add-exports` and `--add-opens` flags.
- `AGENTS.md` is unchanged: it names `node scripts/dod.mjs` as the whole Definition of done. The lint command is in
  `.claude/rules/frontend.md` and `docs/development.md`.
