# Accept a review and tool records made by Codex

Status: Approved by the owner in chat on 2026-12-14

## Why

Anyone can work on this repository with Codex, but the evidence gates read only what Claude Code's hooks record. Today a
Codex branch fails three ways: nothing folds its records into the committed log, the Reviewer gate accepts only
Claude's record of a review, and the Docs lookup gate knows only Claude's tool names. `README.md` and
`CONTRIBUTING.md` say so openly. #52 showed the cost: Codex did the work, and the
reviewer line in the log was written by hand (d37db08).

Codex now has hooks and custom subagents of its own, so its work can be recorded by a tool instead of typed.

## What changes

- **Recording.** `.codex/hooks.json` runs two new scripts. `scripts/codex-log.mjs` writes Codex's tool calls and its
  reviewer's verdict to the same log, marked `source: codex`, and folds the log into each commit.
  `scripts/codex-guard.mjs` runs before each tool call and can block it.
- **Reviewer.** `.codex/agents/reviewer.toml` gives Codex the same reviewer instructions as Claude Code.
- **Gates.** `scripts/check-review.mjs` and `scripts/check-docs-lookup.mjs` accept Codex's records as a second,
  separate form. The rule for Claude's records does not change. The evidence report says which tool recorded what.
- **Documents.** A new `docs/codex.md` (setup, how to ask for the review, limits) and ADR-0013, which replaces the sentence
  "No adapter is added" in ADR-0001. `README.md`, `CONTRIBUTING.md`, `docs/agent-harness.md`, `docs/current-state.md` and
  `CHANGELOG.md` stop saying that Codex cannot pass.

This changes process gates and their tests, not product behavior. No requirement row and no baseline spec changes.

## Out of scope

- Any edit to `.claude/hooks/`, `AGENTS.md`, `reviewer.md`, a skill, CI or a dependency.
- `.codex/config.toml`. It is personal (it names the owner's MCP servers), so `docs/codex.md` shows an example instead.
- Making the log impossible to forge. ADR-0005 covers that with the owner's signed tag.
- Other tools such as Cursor or Copilot.
- `.agent-log/README.md`, which describes a log line. Agents may not edit that folder, so it does not name the fields of
  Codex's lines yet (`source`, `agent_id`, `fresh`, `paths`); the owner can allow that edit separately.

## Acceptance criteria

| # | Given / When / Then | Test |
| - | ------------------- | ---- |
| 1 | Given a shell command Codex ran, when its result is recorded, then the exit status is recorded as `unreported`, because Codex does not tell hooks the exit code, and never as a success | `scripts/codex-log.test.mjs` › "a Codex command is recorded with an unreported exit status, never as a success" |
| 2 | Given any Codex event, when it is recorded, then the line holds no prompt, tool output, report text beyond the clipped findings, or transcript path | `scripts/codex-log.test.mjs` › "a Codex record holds no prompt, output or transcript path" |
| 3 | Given one reviewer report, when the Codex recorder and Claude's recorder each read it, then both record the same verdict, blocking count, findings and tree | `scripts/codex-log.test.mjs` › "both recorders read the same report the same way" |
| 4 | Given buffered records in a linked worktree, when Codex proposes a `git commit` there, then they move to that worktree's committed log and are staged | `scripts/codex-log.test.mjs` › "a Codex commit folds the records of the worktree it runs in" |
| 5 | Given a Codex reviewer that started without the author's conversation, when its last verdict is an approval with no blocking finding on the head commit's files, then the Reviewer gate passes | `scripts/codex-evidence.test.mjs` › "a fresh Codex reviewer's approval of the final files passes" |
| 6 | Given a Codex verdict with no start record for that reviewer, or whose reviewer inherited the conversation, when the Reviewer gate runs, then the verdict is ignored and the message says why | `scripts/codex-evidence.test.mjs` › "a Codex verdict without a fresh reviewer start is ignored" |
| 7 | Given a branch with verdicts from both tools, when the Reviewer gate runs, then the latest verdict decides, whichever tool recorded it | `scripts/codex-evidence.test.mjs` › "the latest verdict decides across both tools" |
| 8 | Given a Codex docs lookup, when the Docs lookup gate runs, then a successful call counts and a failed one does not | `scripts/codex-evidence.test.mjs` › "a successful Codex docs lookup counts and a failed one does not" |
| 9 | Given Codex starts a reviewer that would inherit the conversation, when the guard runs, then it blocks the start and names the setting to use | `scripts/codex-guard.test.mjs` › "a reviewer that would inherit the conversation is blocked" |
| 10 | Given the Codex reviewer, when it calls anything but one plain read-only git command, or the guard cannot read its input, then the call is blocked | `scripts/codex-guard.test.mjs` › "the Codex reviewer can only read through git" |
| 11 | Given a Codex command or patch that names a secrets file, when the guard runs, then it is blocked, and `.env.example` stays allowed | `scripts/codex-guard.test.mjs` › "a Codex command or patch that names a secrets file is blocked" |
| 12 | Given a checkout in a folder with non-ASCII characters, when Codex runs each command in `.codex/hooks.json` from a subfolder, then the right script runs and its blocking exit code comes back | `scripts/codex-config.test.mjs` › "every hook command finds its script from a subfolder" |
| 13 | Given `.claude/agents/reviewer.md`, when the Codex reviewer file is compared with it, then it holds the whole body word for word | `scripts/codex-config.test.mjs` › "the Codex reviewer has the same instructions" |
| 14 | Given a branch that changes `.codex/`, when the evidence report runs, then the change is significant and needs an autonomy-log row, as for `.claude/` | `scripts/codex-evidence.test.mjs` › "a change to the Codex setup is significant" |
| 15 | Given Codex commands with an unreported exit status, when the evidence report and the log summary count them, then they are shown apart, as neither failed nor successful | `scripts/codex-evidence.test.mjs` › "unreported exit statuses are counted apart" |

## What the owner approved with this spec

1. **Two locked gate files change**: `scripts/check-review.mjs` and `scripts/check-docs-lookup.mjs`. The commit that changes
   them re-seals `factory-lock.json`. The existing tests of both gates stay as they are and must stay green.
2. **Two files are added under `.codex/`**: `hooks.json` and `agents/reviewer.toml`. Codex runs the hooks only after the
   person using it has reviewed and trusted them.
3. **A live check before the merge, done by the owner** (`tasks.md`, task 9). The tests use events built from Codex's
   published source. Only a real session shows that the installed app sends the same ones. Until then the pull request
   says "not checked live", and the slice is not archived.

## Changed after approval

No criterion changed. While building it, and after its security review and two code reviews, these rules became stricter or more exact:

- The guard hook is set to `onFailure: "block"`, which Codex's source supports. A guard that crashes or runs out of time
  now blocks the call; the approved design listed that as a limit.
- The reviewer's commands may not contain parentheses, `^`, `%NAME:...%`, a word that starts with `%NAME%` or characters
  outside ASCII. The reused guard was written for Git Bash, and PowerShell or `cmd` would run or rewrite such text.
- A reviewer start that gives both `fork_turns: "none"` and `fork_context: true` is blocked and not trusted, because the two
  disagree.
- Every word of the reviewer's `git grep` is checked, also after `--`. The security review found that
  `git grep -e -- -O<program>` ran a program, because git takes the first `--` there as the search text.
- A Codex review made while the checkout holds an untracked file covers no files, because that reviewer reads through git
  and cannot open such a file. `.gitignore` now lists `/.codex/config.toml`, the personal file the guide asks for, and
  `.claude/worktrees/`, or every review in a checkout that holds one of them would be refused.
- A docs lookup whose result does not look like one is recorded as `unreported`, not as a success.
- The first live session (2026-12-14, Codex 0.177.4 in the desktop app) showed two things no simulated event had. The hooks
  were not trusted, so none ran; the guide now says where to trust them and how to see that they run. And the
  app has its agent tools in a group, whose name a hook gets in front of the tool's: `collaborationwait_agent` was recorded
  live, and by the same rule in Codex's source a start arrives as `collaborationspawn_agent`. The guard and the recorder now
  know it by the end of its name. They also trim the agent's name as Codex does, so `"reviewer "` is the reviewer.
- A patch's path is recorded as seen from the repository, and one outside it is left out, because the log is public.
- The Codex reviewer is told to read `git diff --cached`, because the guide says to stage first. Both reports list the files of
  a patch that never ran.
- A session is recorded by the end of its id, because Codex ids begin with a clock and sessions close in time look alike.

## Impact

New: two scripts, four test files, two files under `.codex/`, `docs/codex.md`, ADR-0013. Changed: the two gates above, `.gitignore`,
`scripts/pr-evidence.mjs`, `scripts/agent-log-summary.mjs`, `factory-lock.json` and the documents listed. No evals run,
because no file they depend on changes. `/security-review` runs, because the change adds a guard.
