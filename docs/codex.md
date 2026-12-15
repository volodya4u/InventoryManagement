# Work on this repository with Codex

Codex can do the work here, and its tool calls and reviews are recorded for the same evidence checks as Claude Code's.

> **Checked live** on 2026-12-14 with Codex 0.177.4 in the Windows desktop app: [what was tried and what was not](evidence/codex/2026-12-14-live-check.md).
> On 2026-12-15 two pull requests made with Codex passed the evidence checks in CI: [what it showed and what it did not](evidence/codex/2026-12-15-records-in-ci.md).
> The CLI, macOS and Linux have not been tried. If a check finds no record of your work, please report it.

## Set it up

1. Read `.codex/hooks.json`, `scripts/codex-log.mjs` and `scripts/codex-guard.mjs`. The hooks run on your computer with your
   permissions.
2. Open the repository in Codex and trust the project.
3. **Trust the hooks as well.** Trusting the project is not enough: until you trust them, Codex runs no hook, so nothing is recorded or
   blocked, and it keeps working without them. In the desktop app, choose **Review hooks** at the message box, or open **Settings > Hooks**. In the
   CLI, type `/hooks`. Codex asks again when `.codex/hooks.json` changes, but **not** when one of the scripts does, so read changes to them too.
4. For documentation lookups, add the two servers from `.mcp.json` to your own `.codex/config.toml`. Git ignores that file, so it stays yours.

   ```toml
   [mcp_servers.angular-cli]
   command = "node"
   args = ["scripts/ng-mcp.mjs"]

   [mcp_servers.context7]
   url = "https://mcp.context7.com/mcp"
   bearer_token_env_var = "CONTEXT7_API_KEY"
   ```

5. Check that the hooks run. Ask Codex to run `git status`, then open `.agent-log/pending.jsonl` and look for a new line with
   `"source":"codex"`. If there is none, go back to step 3. The file alone proves nothing, because other tools write to it too.

In a linked git worktree, Codex takes the hooks from the main checkout. Keep that checkout up to date, or nothing is recorded.

## Do the work

`AGENTS.md` applies as it is. Three things are different in Codex:

- **Stage everything before the review**, new files included. The reviewer reads through git and cannot open an untracked file, so a
  review made while one exists does not count.
- **Start the review without your conversation.** Ask for something like this:

  > Start the `reviewer` agent with `fork_turns` set to `none`. Base: `main`. Goal: one sentence. Spec: the path, if there is one.

  By default, a Codex subagent sees everything you and Codex said before it started. Such a review is not independent, so it is blocked.
- **Commit after the review.** A `git commit` that Codex runs moves the records into `.agent-log/actions.jsonl`. A commit you type yourself
  leaves them behind until the next one Codex makes. Every commit an agent makes, Codex or Claude Code, also takes the waiting
  records of every other session in that checkout or worktree, related to the work or not. Any edit after the review needs a new review.

To check the result, run `node scripts/check-review.mjs origin/main`, or `node scripts/pr-evidence.mjs origin/main HEAD` for every check.

## What the guard blocks

`scripts/codex-guard.mjs` runs before each tool call that Codex shows to hooks, and blocks:

- a command, patch or file argument that names a `.env` file, and the known ways to read one without naming it (`.env.example` is allowed).
  If a commit message has to mention the file, write it to a file and use `git commit -F`;
- the start of a `reviewer`, unless the call clearly says that it will not see your conversation;
- everything the reviewer tries except one plain `git status`, `diff`, `log`, `show` or `grep` command;
- any call it cannot read. If the guard itself breaks or takes too long, Codex blocks the call.

## What is recorded

Each line in the log has `"source": "codex"`, and `session` is the end of the session id. It holds the time, the tool, the start of the command or the changed paths, and for a review its
verdict, the number of blocking findings, the first three findings and a fingerprint of the reviewed files. Prompts, tool output and transcript
paths are not recorded. The log is committed, so it is public, and the start of a command can show a path on your computer, such as your home folder. Do not
put secrets in a command.

Codex does not tell hooks whether a command succeeded, so its exit status is recorded as `unreported`. The checks do not need it:
`scripts/dod.mjs` and `scripts/test-run.mjs` record their own results. Codex does not tell hooks about a failed patch or lookup, so the report
lists it as proposed but never executed. A lookup whose result has an unknown form is `unreported` too, and does not count as a docs lookup.

## Limits

- Text checks are not a sandbox. A command can still read a secrets file in a way the guard does not know, such as `Get-Content *` in
  PowerShell or a script that opens the file. The same is true of Claude Code's hooks.
- Codex's own web search does not reach the hooks, so it is neither recorded nor blocked. The same is true of text that
  Codex types into a command that is still running, such as a shell it opened.
- Someone who writes consistent lines by hand can still forge the log ([ADR-0005](adr/0005-evidence-integrity.md)).
- `node scripts/push-branch.mjs` pushes only `claude/*` branches. Push others yourself.

[ADR-0013](adr/0013-accept-codex-evidence.md) explains why it works this way.
