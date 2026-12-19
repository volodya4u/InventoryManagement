# Agent harness

The rules, hooks, scripts and checks that coding agents work under in this repository. This text was part of `README.md` until 2026-12-13, so older documents that quote the README may mean this page.

The repository carries a Claude Code harness adapted from the Agentic Engineering Crash Course day 1 demo. It needs only Node.js 20+ on `PATH`. The Node that Maven installs into `target/frontend-tooling` is not on `PATH`; `scripts/ng-mcp.mjs` starts the Angular CLI MCP server with it when it exists, because the Angular CLI refuses Node releases older than 22.22.3 or 24.15.

## Static vs dynamic context

The harness feeds agents two kinds of context:

- **Static** — committed rules that load the same way every session: `AGENTS.md` (shared by every agent and tool),
  `CLAUDE.md` (Claude Code only), and `.claude/rules/frontend.md`, which loads **only when the change touches
  `frontend/`**. These encode team policy: conventions, boundaries, the Definition of done. A static rule that took
  effect: in PR [#37](https://github.com/volodya4u/InventoryManagement/pull/37) the agent moved money and quantity math into `core/decimal.ts` because `frontend.md` requires it.
- **Dynamic** — data assembled at request time: `scripts/session-start.mjs` (cloud only) installs the pinned toolchain
  and prints a setup summary into the session's context; the MCP servers in `.mcp.json` — `context7` (Spring Boot and
  other libraries) and `angular-cli` (the Angular version actually installed in `frontend/`) — answer version-specific
  questions when asked, instead of relying on model memory that Dependabot keeps moving; the `dod-fresh` Stop hook
  recomputes a code fingerprint at session end and injects a reminder only when the code changed since the last green
  `dod.mjs`.

Policy that must not drift lives in static files under review; facts that go stale (library versions, what ran this
session) are fetched fresh so they are never wrong in the prompt.

Both kinds run in every CI build, with their output as the example. The "Dynamic context (angular-cli MCP)" step
(`scripts/mcp-smoke.mjs`) asks the server what an agent asks, and puts the `list_projects` answer in the job summary.
A server that does not answer fails the build. The harness self-test prints the reminder `dod-fresh` injects and the
reasons `protect-env` gives when it blocks. A dynamic source can fail. On 2026-10-05 the `angular-cli` server timed out
when one local session started, while the same server answered `mcp-smoke` in 3 s. The Angular 22 facts agents need
most are therefore also in the static `frontend.md`.

## What is in the harness

- `AGENTS.md` and `CLAUDE.md`: project rules, commands, definition of done, and boundaries for coding agents.
- `.claude/settings.json`: trust level 1 (`defaultMode: default`), allow/ask/deny rules, and hooks.
- `.claude/hooks/protect-env.mjs`: blocks agents from reading or editing `.env*` files, including through a Grep glob and through shell routes that never name the file (`cat .e*`, also inside `$(...)`; `git diff --no-index` or git run outside the project; `git grep --no-index`; recursive `grep` or `diff`; `rg -u`). Text checks are not a sandbox, and native Windows has none, so `sh -c`, a script that opens the file itself, names fed through `xargs` or `find -exec`, and other readers such as `findstr /s` or `tar` still get through; the hook's header lists them all.
- `.claude/hooks/log-action.mjs`: appends every proposed and executed tool call to `.agent-log/pending.jsonl`, in the copy of the project the tool runs in (a git worktree resolves to its own root, not the session's `CLAUDE_PROJECT_DIR`). `.claude/hooks/agent-log-fold.mjs` folds that gitignored buffer into the committed `.agent-log/actions.jsonl`, staged, on every `git commit`, so the working tree stays clean between commits.
- `.claude/hooks/dod-fresh.mjs`: `Stop` hook that reminds (never blocks) when the project's code changed since the last green `node scripts/dod.mjs`. dod.mjs writes a code fingerprint to `target/dod/last-green.json` on a green run (`scripts/dod-fingerprint.mjs`); the hook recomputes it at session end and prints a reminder if it differs. Docs, Markdown and the agent log are excluded from the fingerprint; untracked files that are not ignored count. It hashes git blob ids, so a Windows (CRLF) checkout and CI give the same fingerprint for the same content.
- `.agents/skills/agent-log-report`: skill that reports the agent log; `node scripts/skills-sync.mjs` copies it to `.claude/skills/`.
- `.agents/skills/test-first-loop`: skill that runs a change as a loop (failing test, smallest fix, `node scripts/dod.mjs`, reviewer) and reports the evidence. `scripts/dod.mjs` runs the Definition of done in CI order and prints a Markdown table of commands, exit codes and test counts; a test check also fails when its runner exits 0 but did not run every test class or spec file on disk, and the backend and harness checks when they ran no test at all (`scripts/dod-checks.mjs`). CI runs the same guard after its backend and frontend test steps (`scripts/ci-test-guard.mjs`), so a silent partial run fails the build, not only `dod.mjs`.
- Loop records: every `dod.mjs` run appends a `DodRun` record, and `scripts/test-run.mjs` (the loop's red and green runs of one test) a `TestRun` record, to the agent log buffer (`scripts/loop-record.mjs`). The next commit folds them in with the work, so a loop's iterations are the tools' own record (`.agent-log/README.md`).
- `scripts/pr-evidence.mjs` and the `pr-evidence` CI job: check the records a branch carries against its head commit. The gates are: the reviewer's last verdict is APPROVE on these files; a green dod run covers this code; the specs agree with their tests; each criterion of a new spec went red, then green; significant work adds an autonomy-log row; an import of a third-party library the code does not use yet comes with a recorded docs lookup (context7, or the Angular docs for `@angular/*`). The job writes a report of the loop, the review rounds, the sessions and modes, and the proposals that never ran to its summary. Run it before pushing: `node scripts/pr-evidence.mjs origin/main HEAD`.
- `docs/specs/TEMPLATE.md`: one-screen spec for features that change the schema, an API and a page together. Each acceptance criterion names its test, and text in "double quotes" is exact copy. `scripts/check-specs.mjs` checks in CI that each named test exists and holds the quoted text, and that the status is approved. It also checks that a new spec is committed before the code. A spec that drifts from the code therefore fails the build, as the reorder-level spec did in [#58](https://github.com/volodya4u/InventoryManagement/pull/58).
- Linters ([ADR-0014](adr/0014-lint-frontend-and-backend.md)): ESLint through `ng lint` in `frontend/` (`frontend/eslint.config.mjs`: type-checked TypeScript rules, Angular's rules, template accessibility rules) and Error Prone with javac's `-Xlint` warnings in every backend compile (`pom.xml`, `.mvn/jvm.config`), both with warnings treated as errors. `dod.mjs` has a "Frontend lint" row that passes only on the builder's "All files pass linting." line, and its backend row names a failed compilation and its first finding (`scripts/dod-checks.mjs`). CI's `build-and-test` job has the same "Frontend lint" step. A rule that is turned off says why where it is turned off; the list is in `openspec/changes/archive/2026-12-19-add-linters/design.md`.
- Project Factory: the spec-and-evidence gates from the onboarding (`docs/adr/0001`–`0003`). Requirements live in `docs/requirements.md` (ids `FR-n`, `NFR-n`; `OQ-n` are open questions for the owner, not defects) and the shipped behavior in the baseline specs under `openspec/specs/`. A feature that changes the schema, an API and a page together is specified in `docs/specs/<feature>.md`; a smaller change or a test-hardening slice goes under `openspec/changes/<slice>/`. A test that proves a requirement carries a `// @trace FR-n` comment, and a requirement that cannot have a test needs an open waiver in `docs/qa/waivers/` with a disposition in `retro/corrections/`. The `.githooks/` pre-commit hook (activate with `git config core.hooksPath .githooks`) refreshes the traceability reports and refuses secrets and open corrections; the `Factory gates` workflow (`.github/workflows/factory-gates.yml`) fails a pull request on a stale report or broken chain, a requirement with no tagged test or waiver, an open correction, and drift from the integrity lock (`factory-lock.json`) on the gate scripts and hooks, which only a `Refs: PD-n` commit or a re-seal changes. `AGENTS.md` has the rules agents follow.
- `evals/`: behaviour checks for the harness itself — six injected-defect reviews for the `reviewer`, three scenario cases that check an agent applies the "Project Factory" rules of `AGENTS.md`, and two cases per skill (`claude plugin eval`, see `evals/README.md`). A local gate run when `reviewer.md`, a skill, `AGENTS.md` or the model changes; CI only checks the suite is present and well-formed (`scripts/check-evals.mjs`, via `node --test`).
- `.claude/agents/reviewer.md`: read-only reviewer subagent with a fresh context (maker ≠ checker). `scripts/reviewer-bash-guard.mjs`, a `PreToolUse` hook in `.claude/settings.json` that acts only inside that subagent, limits its shell to `git diff`, `git log`, `git show` and `git status`. Dependabot updates that the `dependabot-auto-merge` CI job merges skip the reviewer; the ones it leaves open get a review before a human merges them. `log-action.mjs` records the reviewer's own verdict from the report it hands back: the verdict, the blocking count, the first findings, and the fingerprint of the files it saw. `scripts/check-review.mjs`, run locally and in the `pr-evidence` job, requires the last verdict to be APPROVE on the files being merged. That fingerprint covers every entry of the tree, with the mode of an executable file, a symlink or a submodule pointer, and leaves out only `.agent-log/actions.jsonl`; a tree that holds an earlier version of `scripts/dod-fingerprint.mjs` keeps the earlier, narrower rule, which counts for merged history only: `pr-evidence` refuses an open pull request whose head commit holds one (ADR-0005). A hand-written line naming the reviewer ([#52](https://github.com/volodya4u/InventoryManagement/pull/52)) no longer passes. Dependabot PRs skip it.
- `.codex/`, `scripts/codex-log.mjs` and `scripts/codex-guard.mjs`: the same recording and guards for Codex, with a copy of the reviewer's instructions. [docs/codex.md](codex.md) explains how to set it up and what it cannot do; [ADR-0013](adr/0013-accept-codex-evidence.md) explains the design. Tried live in the Windows desktop app, and two pull requests made with Codex have passed the evidence checks in CI ([record](evidence/codex/2026-12-15-records-in-ci.md)).
- `.github/pull_request_template.md`: every pull request description carries the `dod.mjs` evidence table and the reviewer's verdict; `.github/workflows/pr-description.yml` (`scripts/check-pr-description.mjs`) fails a PR whose Evidence or Reviewer verdict section is missing or empty, or whose final verdict is not APPROVE. Dependabot PRs skip the check.
- `.mcp.json`: documentation servers for agents, so they look up the library versions Dependabot keeps updating instead of relying on model memory. `context7` covers Spring Boot and other libraries; `angular-cli` (`ng mcp --read-only`) searches the Angular documentation for the version installed in `frontend/`. When a branch imports a library the code does not use yet, the `pr-evidence` **Docs lookup** gate requires one of these lookups in its agent log.

## Run and connect it

Run from the project root:

```powershell
node scripts/hooks-selftest.mjs        # verify the hooks without an agent
node scripts/agent-log-summary.mjs     # summarize what the agent did
```

Check the active hooks with `/hooks` in Claude Code; restart Claude Code if they are missing after a change to `.claude/settings.json`.

To use the MCP servers:

1. Get a free Context7 API key at https://context7.com/dashboard and store it in your user environment, then open a new terminal. Never commit the key; `.mcp.json` only references the variable.

   ```powershell
   setx CONTEXT7_API_KEY "<your-key>"
   ```

2. Install the frontend dependencies once (`mvn package`, or `pnpm install` in `frontend`); the `angular-cli` server runs from `frontend/node_modules`.
3. Start Claude Code in the project root, trust the folder and approve the project servers, then check `/mcp`.

Tools from the JetBrains IDE MCP server (`idea`) always ask for permission in this project, even after "always allow": its file and terminal tools work outside the `protect-env` hook and the `.env` deny rules.

In Claude Code cloud sessions, allow `mcp.context7.com`, `*.algolia.net` (Angular documentation search) and `angular.dev` (full text of the top documentation result) in the environment's network access settings and add `CONTEXT7_API_KEY` as an environment variable. The `SessionStart` hook (`scripts/session-start.mjs`, cloud only) installs the pinned Node, pnpm and `frontend/node_modules`, compiles the backend to fetch the Maven dependencies, and puts the pinned Node first on `PATH`, so tests, Prettier and the `angular-cli` server work in a fresh container.
