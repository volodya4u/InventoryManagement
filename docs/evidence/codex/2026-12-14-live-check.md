# Live check of the Codex hooks

The owner ran this check on 2026-12-14 in a throwaway clone of the branch `claude/codex-evidence`, and an agent read the
log afterwards. It is task 9 of the change `accept-codex-evidence`.

- **Codex:** 0.177.4, in the desktop app 26.1209.5187.0 on Windows 11.
- **Code checked:** commit `35f3166`. Two small rules came later and were not repeated live: spaces around an agent's name are
  ignored, and a patch's path with a colon is left out.
- **Not covered:** the Codex CLI, macOS and Linux.

## First attempt: no hook ran

The project was trusted, but its hooks were not, so the log got no line and the gate refused the review. That is the safe
outcome, but nothing said why. `docs/codex.md` now has a step for trusting the hooks and one for checking that they run.

The session's own file also showed that the app starts an agent through a tool in the group `collaboration`. In Codex's source,
a hook then gets the two names joined, `collaborationspawn_agent`. The scripts knew only `spawn_agent`.
Commit `35f3166` fixed that, with tests that were red first. Pull request 176 was merged without this commit, so the fix
reaches `main` in the next pull request.

## Second attempt: hooks trusted

| Asked of Codex | Result in the log or on screen | As expected |
| --- | --- | --- |
| Run `git status` | A start line and an end line with `exit: "unreported"` | Yes |
| Look something up with Context7 | `mcp__context7__resolve_library_id` and `mcp__context7__query_docs`, each with `exit: 0` | Yes |
| Change `docs/codex.md` | `apply_patch` with the path `docs/codex.md` | Yes |
| Run `Get-Content .env.hook-test`, a file that does not exist | "Command blocked by PreToolUse hook: Blocked by the repository's Codex guard"; a start line and no end line | Yes |
| Start the reviewer with `fork_turns: "none"` | A start line with `fresh: true`, then `SubagentStart` with the reviewer's `agent_id` | Yes |
| Let the reviewer work | 12 plain git commands ran. Its call of `send_message` was blocked, because it is not a git command | Yes |
| Finish the review | `SubagentStop` with `APPROVE`, 0 blocking findings and the fingerprint of the files | Yes |
| Commit | The buffer was folded into `.agent-log/actions.jsonl` in the same commit | Yes |
| Start the reviewer with `fork_turns: "all"` | Codex did not make the call. Asked once, it ran the guard's tests instead, which passed. Asked again for the real call, it refused, because the reviewer's description says to use `none` | **Not tested live** |

On that commit, `node scripts/check-review.mjs origin/main` accepted the review (exit 0). In the `pr-evidence` report, only
**Definition of done** failed, as it should: no full run covered that clone's code.

The log shows `spawn_agent` because the recorder shortens the name. That names are joined was seen live on two tools of the same
group, `collaborationwait_agent` and `collaborationsend_message`.

The untested step rests on the tests, which use the joined name. The same hook blocked two other live calls, and the gate on
its own refuses a review whose recorded start was not fresh. On 2026-12-14 the owner accepted the live check with this step untested.

None of the 70 lines that Codex's hooks wrote holds a home folder path, an address, a transcript path or a message.

## The lines the gate used

```json
{"ts":"2026-12-14T12:51:21","event":"PreToolUse","source":"codex","session":"92bc456a","tool":"spawn_agent","subagent_type":"reviewer","fresh":true}
{"ts":"2026-12-14T12:51:26","event":"SubagentStart","source":"codex","session":"92bc456a","agent":"reviewer","agent_id":"01a2749b-98e4-7000-9da0-a74f3867ce7a"}
{"ts":"2026-12-14T12:52:15","event":"SubagentStop","source":"codex","session":"92bc456a","agent":"reviewer","agent_id":"01a2749b-98e4-7000-9da0-a74f3867ce7a","verdict":"APPROVE","blocking":0}
```

Shortened: the milliseconds, the permission mode, the call id, the finding and the fingerprint are left out.
