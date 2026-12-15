# Flower Shop Inventory

[![CI](https://github.com/volodya4u/InventoryManagement/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/volodya4u/InventoryManagement/actions/workflows/ci.yml)
[![Factory gates](https://github.com/volodya4u/InventoryManagement/actions/workflows/factory-gates.yml/badge.svg?branch=main)](https://github.com/volodya4u/InventoryManagement/actions/workflows/factory-gates.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**A worked example of evidence-gated, spec-driven development with coding agents, on a real Spring Boot and Angular
application.**

The application is a local inventory system for tracking raw materials and finished products for a flower shop. Coding
agents wrote much of it. This repository shows one way to check their work: the tools record what an agent did, CI
compares those records with the pull request, and a person merges it.

> **Status: early, and not accepted yet.** The application works and its checks run on every pull request. The owner has
> not accepted the MVP: most manual test cases have not been run, and most product questions are still open. There is no
> release. The [acceptance report](docs/qa/mvp-acceptance-report.md) lists what is missing.

![Inventory overview page with cards for raw materials, products, stock units, sales and low stock](docs/qa/vision/dashboard-1280.png)

## How a change reaches `main`

```mermaid
flowchart LR
  A[Owner approves<br/>the scope or spec] --> B[Agent writes<br/>a failing test]
  B --> C[Smallest change<br/>that passes]
  C --> D[Full local checks]
  D --> E[Separate read-only<br/>reviewer agent]
  E -- changes requested --> C
  E -- approved --> F[Pull request:<br/>CI checks the evidence]
  F --> G[Owner merges<br/>by hand]
```

Tools and hooks write each result to [`.agent-log/actions.jsonl`](.agent-log/README.md), which is committed with the change.
CI then checks the records against the exact files in the pull request, so a written claim is not enough:

| An agent's claim | What checks it |
| --- | --- |
| "The change was reviewed." | [`check-review.mjs`](scripts/check-review.mjs): a hook records the reviewer's verdict, and it counts only for the exact files it covered. |
| "All checks pass." | [`dod.mjs`](scripts/dod.mjs) records the run. [`pr-evidence.mjs`](scripts/pr-evidence.mjs) checks that it covers the code being merged. |
| "I wrote the test first." | [`test-run.mjs`](scripts/test-run.mjs) records the failing run and the passing run. [`pr-evidence.mjs`](scripts/pr-evidence.mjs) requires both, in that order, for each new acceptance criterion. Behaviour that already existed can use a recorded break run instead, and an approved waiver stays visible. |
| "This test would catch a bug." | [`break-run.mjs`](scripts/break-run.mjs) records a deliberate break that turns the test red. A reviewer can repeat it with [`break-replay.mjs`](scripts/break-replay.mjs); CI does not. |
| "The code matches the spec." | [`check-specs.mjs`](scripts/check-specs.mjs): every criterion names a test that exists and contains the text the spec quotes. |
| "Every requirement is tested." | [`check-traceability.mjs`](scripts/check-traceability.mjs) links each functional requirement to its spec and tests in a [generated report](docs/qa/traceability-report.md). [`check-acceptance-methods.mjs`](scripts/check-acceptance-methods.mjs) fails a requirement that has neither a tagged test nor a visible [waiver](docs/qa/waivers/). |
| "I looked up the current docs." | [`check-docs-lookup.mjs`](scripts/check-docs-lookup.mjs): a new library import needs a recorded documentation lookup. |

People keep the decisions. The owner approves scope and specs, answers the
[open product questions](docs/requirements.md), and merges every pull request an agent writes. The one exception is
Dependabot: CI merges its patch updates and most minor ones when the checks pass.

### Static vs dynamic context

Agents get their rules from committed files that a person reviews: [`AGENTS.md`](AGENTS.md), [`CLAUDE.md`](CLAUDE.md) and
[`frontend.md`](.claude/rules/frontend.md). Facts that go out of date, such as library versions or the last test run, are
fetched when they are needed through documentation servers and hooks. The
[agent harness guide](docs/agent-harness.md#static-vs-dynamic-context) explains both, with examples.

## What went wrong, and what the checks do not prove

The repository keeps its failures on record:

- **A hand-written log line once passed the review gate.** In
  [#52](https://github.com/volodya4u/InventoryManagement/pull/52) no reviewer agent had run. The gate now needs the
  reviewer's own recorded verdict, and that fake line is a test case. The [autonomy log](docs/autonomy-log.md) has the
  full story.
- **Some process gaps could not be repaired.** They are listed as [waived, not passed](docs/qa/historical-gaps.md).
- **Most requirements were written after the code.** They describe behaviour that already existed, so their tests show what
  the code does, not that the tests came first. The [acceptance report](docs/qa/mvp-acceptance-report.md) says so too.

Known limits:

- The log is a plain file in the repository. The gates catch missing, stale and inconsistent records, but not a careful
  forgery. Approval signed with a hardware key is built ([ADR-0005](docs/adr/0005-evidence-integrity.md)) but not enabled.
- Only the hooks of Claude Code and Codex record a review and add the records to the committed
  [agent log](.agent-log/README.md). Work done by hand or with another agent cannot pass the evidence checks on its own;
  [CONTRIBUTING.md](CONTRIBUTING.md#open-the-pull-request) explains what happens then. [Codex support](docs/codex.md) is
  new: it has been tried live in the Windows desktop app, and two pull requests made with it have passed the evidence checks in CI.
- Most gate scripts need only Node.js, but they expect this repository's layout. They are not packaged for reuse.

## Architecture

```mermaid
flowchart LR
  B[Browser] --> A[Angular application]
  A -- REST, session cookie, CSRF token --> S[Spring Boot services]
  S -- plain SQL through JdbcTemplate --> D[(SQLite file)]
```

The Angular build is packaged into the Spring Boot JAR, so the whole application is one process and one database file.

| Path | Contents |
| --- | --- |
| `src/main/java/` | Backend: one package per feature (Java 21, Spring Boot, no JPA) |
| `frontend/` | Angular application, unit-tested with Vitest |
| `e2e/` | Playwright tests for Chromium, Firefox and WebKit, with accessibility checks |
| `openspec/`, `docs/specs/` | Specs: current behaviour and approved changes |
| `scripts/`, `.claude/`, `.codex/`, `.agents/` | Agent harness: gates, hooks, the reviewer and skills |
| `evals/` | Tests of the agent instructions themselves, such as reviews of planted defects |

## Run it

You need Java 21 and Maven. Maven downloads the pinned Node.js and pnpm for the frontend build.

```bash
git clone https://github.com/volodya4u/InventoryManagement.git
cd InventoryManagement
mvn package
```

Set a password for the first start. The application has no default one, and stores only a bcrypt hash.

```powershell
# PowerShell
$env:APP_ADMIN_INITIAL_PASSWORD = "<strong-random-password>"
```

```bash
# bash
export APP_ADMIN_INITIAL_PASSWORD="<strong-random-password>"
```

Then start it in the same terminal:

```bash
java -jar target/inventory-0.1.0-SNAPSHOT.jar
```

Open http://localhost:8081 and sign in as `admin`. By default the server accepts connections from this computer only. It
uses plain HTTP and does not limit sign-in attempts, so do not expose it to a network; see
[Local Profile](docs/user-guide.md#local-profile).

## Develop

The `node` and `pnpm` commands need Node.js and pnpm on your `PATH`: the copies that Maven downloads are not added to it. The
scripts run on Node.js 20 or newer, but the Angular commands need a newer one; 24.15, the version Maven uses, works for both.
Run `pnpm install` in `frontend/` once before the frontend tests.

| Task | Command |
| --- | --- |
| Backend tests and the full build | `mvn -B -ntp verify` |
| Frontend unit tests | `pnpm exec ng test --watch=false` in `frontend/` |
| The Definition of done, as an evidence table | `node scripts/dod.mjs` |
| Summary of what agents did | `node scripts/agent-log-summary.mjs` |

The [development guide](docs/development.md) covers the frontend dev server and the browser tests.
[CONTRIBUTING.md](CONTRIBUTING.md) explains how to propose a change. [`AGENTS.md`](AGENTS.md) has the full rules for people
and agents, with the Factory checks to run before a review.

## Documentation

| Read | For |
| --- | --- |
| [Contributing](CONTRIBUTING.md) | How to report a bug or propose a change |
| [Security](SECURITY.md) | How to report a problem privately, and the known limits |
| [Changelog](CHANGELOG.md) | What has been built so far |
| [User guide](docs/user-guide.md) | Features, inventory concepts and how costs and prices are calculated |
| [Agent harness](docs/agent-harness.md) | The main rules, hooks, scripts and gates, and how to connect the documentation servers |
| [Working with Codex](docs/codex.md) | Setting up Codex, asking it for a review, and the limits |
| [Current state](docs/current-state.md) | Where the project stands and what is open |
| [Requirements](docs/requirements.md) | Numbered requirements and the owner's decisions |
| [Decision records](docs/adr/) | Why the process and tools are the way they are |
| [Autonomy log](docs/autonomy-log.md) | How much freedom agents had for each piece of work, and who decided |
| [QA pack](docs/qa/) | Acceptance report, manual tests, risks, waivers and generated reports |

## Credits

The process builds on [Project Factory](https://github.com/koldovsky/project-factory) and the Agentic Engineering Crash
Course demo, both by Vyacheslav Koldovskyy, and on [OpenSpec](https://github.com/Fission-AI/OpenSpec).

## License

This project's own work is under the [MIT License](LICENSE). Parts of the agent harness, the Factory gates, the
OpenSpec workflows and the Angular workspace files come from other MIT-licensed projects;
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) lists those files with their authors' notices. The executable JAR carries
these texts in `META-INF/licenses/`, with the licenses of the libraries that do not hold their own.
