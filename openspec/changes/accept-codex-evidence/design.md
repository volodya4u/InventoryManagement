# Design — accept-codex-evidence

## What Codex tells a hook

Read on 2026-12-14 from the [hooks](https://learn.chatgpt.com/docs/hooks) and
[subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents) pages and the source of release
`rust-v0.177.4`. "Source" means the code says it and the documentation does not.

| Fact | Where from | What it means here |
| ---- | ---------- | ------------------ |
| A project hook runs only after the user has trusted it, and again after its definition changes. Trust does not cover the script it calls. | Docs | No trust, no records, so the gates stay red. `docs/codex.md` says to read the scripts before trusting them. |
| `PostToolUse` also runs for a command that failed. Its `tool_response` is the output text, with no exit code. | Docs, source | Recorded as `unreported`. No gate needs it: `dod.mjs` and `test-run.mjs` record their own exit codes. |
| An MCP call's response carries an error flag. In a tool name, every character except letters, digits and `_` becomes `_`. | Source | The docs tools arrive as `mcp__context7__query_docs` and `mcp__angular_cli__search_documentation`. A call counts only when its result arrives without the flag. |
| `SubagentStart` and `SubagentStop` carry `agent_id` and `agent_type`. The stop event also carries the agent's last message, but no tool call id. | Docs, source | The verdict is read from the stop event and paired with the start event by `agent_id`. |
| A new subagent inherits the whole conversation unless it is started with `fork_turns: "none"`. An older form of the tool uses `fork_context` instead and does not inherit by default. | Source | Without this setting the review is not independent. The guard blocks such a start, and the gate does not trust the guard alone. |
| The name a hook gets for a grouped tool is the group and the tool name with nothing between. The desktop app has its agent tools in the group `collaboration`, which a setting can rename. | Source, live session | `collaborationspawn_agent` is recorded as `spawn_agent`, so the gate has one name to look for. |
| A subagent has its parent's sandbox and permissions, and its own file cannot change that. | Docs | "Read-only" has to come from the guard. |
| In a linked worktree, hooks come from the main checkout's `.codex/`. | Docs, source | The main checkout has to be up to date. The command finds the script in the worktree it runs in. |

## Decisions

**A separate recorder, not an edit to Claude's.** `CLAUDE.md` puts `.claude/hooks/` off limits, and Claude's recorder
writes exit 0 for every `PostToolUse`, which would be false for Codex. `codex-log.mjs` imports the log paths from
`agent-log-lib.mjs` and runs `agent-log-fold.mjs` unchanged for the fold. The report parser cannot be imported, because
`log-action.mjs` runs as soon as it is loaded, so there are two copies. Criterion 3 runs both on the same reports and fails
when they differ.

**The records look different on purpose.** A Codex verdict is a `SubagentStop` line with `source: codex`. It is not
disguised as Claude's `SubagentHandback`, and no `toolu_` id is invented. A Codex verdict counts when:

1. a `SubagentStart` line with the same session, the same `agent_id` and agent `reviewer` comes before it; and
2. the last reviewer start that Codex proposed in that session before that line asked for a fresh context.

The verdict, blocking count and tree are then checked by the code that checks Claude's. A resumed reviewer stops again
under the same `agent_id`, and that counts, as it does for Claude.

**Two scripts, because they fail in opposite ways.** The recorder never stops the session: on any error it exits 0, and
the missing record fails the gate later. The guard blocks when it cannot read its input. Codex blocks a call only on
exit code 2 with a reason on stderr and lets it run after any other failure, unless the hook is set to `onFailure: "block"`.
The guard does both: it turns its own errors into exit code 2, and the setting covers a crash or a timeout.

**What the guard checks:**

- A reviewer start must say `fork_turns: "none"` or `fork_context: false`. Leaving both out is blocked: the current tool
  would inherit, and the call does not say which form it came from.
- The reviewer may run only shell commands that the existing `reviewer-bash-guard.mjs` allows. Codex has no search tool
  that a hook can see, so plain `git grep` on tracked files is also allowed, with a short list of allowed options. Edits,
  MCP calls and further subagents are blocked. The existing guard was written for Git Bash, but Codex on Windows runs
  PowerShell or `cmd`, where parentheses can run a command and curly quotes or `^` can hide an option. Those are blocked too.
- Secrets: `protect-env.mjs` runs unchanged on each command and on each path in a patch. It leaves a plainly named
  `.env` to Claude's deny rules, which Codex does not have, so the guard blocks that itself. A commit message that
  has to mention the file goes through `git commit -F`.

**One hook command for every system.** `node -e` finds the git root and imports the script. Tried on 2026-12-14 through
`cmd`, PowerShell and `sh`, from a subfolder of a path with Cyrillic letters: the script ran each time and kept its input.
Exit code 2 came back from `cmd`, the default on Windows, and from `sh`. Plain PowerShell turned it into 1, which Codex's
source corrects for. A `for /f` command in `cmd` was tried too and rejected: it garbled the Cyrillic path and failed.
When the branch is older than the scripts, the command does nothing, so the hooks do not break work on old branches.

## Limits that stay

- The log can still be forged by someone who writes consistent lines. Codex's form needs three such lines, Claude's two, so
  neither is proof. The owner's signed tag (ADR-0005) is what a forged log cannot replace.
- Hooks are a guardrail. The guard checks text, so it does not know every way to read a file. Codex's hosted web search,
  and text it types into a command that is still running, never reach a hook.
- `AGENTS.md`, which Codex reads, still names only Claude Code's reviewer. The refusal messages and the gate's message
  point to `docs/codex.md`. A line in `AGENTS.md` waits for the next change that re-runs the paid evals.
- `node scripts/push-branch.mjs` still pushes only `claude/*` branches.

## Alternatives rejected

- **Make Claude's hooks serve both tools.** One parser instead of two, but it changes the layer that records every other
  change, and needs an exception to a rule in `CLAUDE.md`.
- **Let a person waive the review for Codex branches.** Possible today, but then nobody independent has read the change.
- **Read Codex's saved transcripts instead of using hooks.** The transcript holds the whole conversation, sits outside the
  repository, and its format is not documented.
