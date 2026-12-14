# Design — package-evidence-gates

## What moves

The first version takes eight files, 616 lines on 2026-12-14. They import only each other and Node's own modules.

| File | Local imports | Assumption about this repository | Smallest change |
| ---- | ------------- | -------------------------------- | --------------- |
| `scripts/check-review.mjs` | `dod-fingerprint` | Agent named `reviewer`, base `origin/main`, messages that name this project's documents | Two settings; messages that fit any project |
| `scripts/dod-fingerprint.mjs` | none | `docs/` and Markdown are not code; output goes to `target/dod` | One setting; take the fix for the gap named in the proposal |
| `scripts/loop-record.mjs` | none | The log is in `.agent-log/` | Keep it as a fixed rule |
| `.claude/hooks/agent-log-lib.mjs` | none | Finds the project by looking for Claude's hook file | Look for the package's own folder |
| `.claude/hooks/agent-log-fold.mjs` | `agent-log-lib` | The log is in `.agent-log/` | None |
| `scripts/codex-log.mjs` | `agent-log-lib`, `dod-fingerprint`; runs `agent-log-fold` | Needs `.claude/hooks/`, even in a project that uses only Codex | Import from its own folder |
| `scripts/codex-guard.mjs` | `codex-log`; runs `reviewer-bash-guard` and `protect-env` | Agent named `reviewer`; needs this project's `.env` hook | Move only the rules for the reviewer |
| `scripts/reviewer-bash-guard.mjs` | none | Agent named `reviewer` | The same setting |

Four parts are written new: a recorder for Claude Code, a small runner for a project's own check commands, general
reviewer instructions, and a short CI report that reuses `dodProblems` and `gateStatus` from `scripts/pr-evidence.mjs`.

The second version takes `test-run`, `test-results`, `break-run`, `break-replay` and the Red → green part of `pr-evidence`.
They are tied to Maven, Angular and `src/test/java` today.

No commit trailer needs a setting. `Slice:` and `Refs:` are read only by scripts that stay here.

## What a project configures

One `config.json` in the copied folder:

| Setting | Meaning | Default |
| ------- | ------- | ------- |
| `checks` | The commands that must pass | None. The gate fails until it is set |
| `reviewer` | The reviewer agent's name | `reviewer` |
| `base` | The branch to compare with | `origin/main` |
| `notCode` | Paths whose change needs no new check run | `docs/` and Markdown files |

The project also adds the hook entries and a reviewer file for each tool it uses, a line in `.gitignore` and one in
`.gitattributes`, and a CI step.

**CI runs the base branch's copy of the folder**, settings included, so a pull request cannot loosen the gate that judges it.
It can still edit the workflow file that starts the gate. The guide has to say so.

The pull request that first adds the folder has no base copy to be judged by. CI then runs the copy in that pull request, and the
report says so, because a person has to read that change with more care.

## Where it lives

| Option | Why or why not |
| ------ | -------------- |
| A new repository, copied by version (chosen) | Works for a project in any language. The hooks stay local and readable. It has its own tests, license and releases |
| An npm package | A project without Node packages has nowhere to install it. The hooks run on every tool call, so each update would need trust |
| A folder here | It has no versions of its own, and it sits inside an application whose MVP is not accepted |

The name is still open. `agent-evidence-gates` is the suggestion, and the owner decides before slice 1.

## Authorship and licenses

Checked on 2026-12-14 with `git blame -C -C -C` and a comparison of lines with Project Factory (`0d7286a`) and with the
commit that ported the crash-course demo (`63d04f5`).

- The eight files are this project's own work. Their only commit authors are the owner and Claude, and they share only a few
  boilerplate lines with those sources, such as reading standard input.
- `.claude/hooks/log-action.mjs` does not move: 65 of its 131 lines are still the demo's. The new recorder follows
  `codex-log.mjs` instead. The log's format comes from the demo, so the new repository credits it and carries its notice.
- No file that `THIRD_PARTY_NOTICES.md` lists moves. Improvements to those files are better offered to their author, each with
  the owner's approval.
- The files are imported without their git history. The first commit names the commit they came from.

## How this repository uses it later

- A tagged version is copied into a folder here. The current `scripts/*.mjs` paths stay as thin files that call it, because
  CI, `.claude/settings.json`, `.codex/hooks.json`, the skills and the documents name them.
- `scripts/check-factory-integrity.mjs` locks `scripts/check-*.mjs`. Code that moves out of those files would leave the lock, so
  the lock must cover the new folder too. That script is locked itself, so the change needs the owner's approval.
- The hooks in `.claude/hooks/` stay as they are. `log-action.mjs` loads `scripts/dod-fingerprint.mjs` by its path.
- Old verdicts must stay valid. `scripts/check-trajectory.mjs` computes the fingerprints of past merges again and compares them
  with the recorded ones. This repository tracks `.agent-log/README.md` and two executable files in `.githooks/`, so once the
  fingerprint counts file modes and that folder, as slice 1 asks, the past fingerprints change too. The fix here therefore has to
  keep the old rule for verdicts recorded before it.
- The new repository keeps its Codex guide at `docs/codex.md`, because a test here expects the Review gate's message to name it.

## Slices

| # | Where | Done when |
| - | ----- | --------- |
| 0 | Here | This plan is merged |
| 1 | New repository: the Review gate | See below |
| 2 | New repository: the Definition of done gate and the CI report | See below |
| 3 | New repository: the guide, the live check and version 0.1.0 | See below |
| 4 | Here: use version 0.1.0 | See below. It gets an OpenSpec change of its own |
| 5 | New repository: Red → green, version 0.2.0 | See below |

**Slice 1**

- An approval recorded by either tool passes, and any later change to the files fails it. That includes a symlink, a submodule
  pointer, a file mode, and any file in `.agent-log/` other than the log.
- The five criteria in `proposal.md` hold. The messages are reworded, so a test also checks that the gate still asks for a review of the
  final files.
- It works with only Claude Code or only Codex set up, and with another reviewer name.
- The tests pass on Windows, Linux and macOS, with no dependency to install.

**Slice 2**

- A run that failed, is missing or covers older code fails the gate.
- A project with no configured check never passes.
- A pull request that edits the copied folder is judged by the base branch's copy, and the report says that the folder changed. The
  pull request that first adds the folder is judged by its own copy, and the report says that too.

**Slice 3**

- A test follows the guide's steps in an empty repository. It sees the gate fail without a review and pass with one.
- One real session in Claude Code and one in Codex are recorded, with the versions and with what was not tried.
- The guide states the limits: the log can be forged with care, and no outside user is known.

**Slice 4**

- The tests of the Review gate and of the fingerprint pass without an edit.
- A change to a file in the copied folder fails the integrity check.
- `README.md` says what is packaged and where.

**Slice 5**

- A JUnit report is enough to record a test run, whatever the language.
- A skipped test, a crash or a pass on older code does not count.

## What may be said, and when

Until slice 3 is done, packaging is a plan. After it, this is true: two gates are packaged, and they were tried in one other
repository of the owner's, with Claude Code and with Codex. Neither statement says that anyone else uses them.
