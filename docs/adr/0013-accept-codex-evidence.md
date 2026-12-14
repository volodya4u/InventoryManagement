# ADR-0013: Accept evidence recorded by Codex

- **Status:** Accepted
- **Date:** 2026-12-14
- **Deciders:** volodya4u (user), Claude

## Context

The evidence gates believe what a tool recorded, not what someone wrote. Only Claude Code had a recorder, so a branch made with Codex could
not pass: its records never reached the committed log, and the Reviewer and Docs lookup gates knew only Claude's names. In #52, Codex did the
work and the reviewer line was written by hand (d37db08).

ADR-0001 added no Codex adapter. Since then Codex has gained project hooks and custom subagents, which is what a recorder needs.

## Decision

- **Codex gets its own recorder and guard** (`scripts/codex-log.mjs`, `scripts/codex-guard.mjs`), wired in `.codex/hooks.json`. They reuse
  Claude's hook scripts without changing them.
- **A Codex review is a second form of evidence, not an imitation of Claude's.** It is a `SubagentStop` line marked `source: codex`. It counts
  only with that reviewer's `SubagentStart` line before it, and only when the log shows that the reviewer started without the author's
  conversation. The verdict, the blocking count and the files are then checked as for Claude. The latest verdict that counts decides, whichever
  tool made it.
- **An unknown outcome stays unknown.** Codex does not give hooks a command's exit code, so the log says `unreported`, and the reports count
  those calls apart.
- **The guard fails closed and the recorder fails open.** A call the guard cannot judge is blocked. A recorder that breaks stops nothing, and
  the gates then fail because the record is missing.
- **The lock is re-sealed** in the commit that changes `scripts/check-review.mjs` and `scripts/check-docs-lookup.mjs`, with the owner's approval.

This replaces the sentence "No adapter is added" in ADR-0001 for Codex. Cursor and Copilot still have none.

## Consequences

- One tool can now review the other's work, which is a more independent check than a reviewer that runs on the author's own model.
- There are two copies of the report parser and of the reviewer's instructions. A test compares each pair.
- The event fields come from Codex's published source, release `rust-v0.177.4`, and a live session on 2026-12-14 sent the same ones. A later release can change them. Records would then be missing
  and the gates red, not wrongly green.
- A Codex subagent has its parent's permissions, so the reviewer is read-only only because the guard says so.
- The log is as easy to forge as before. The owner's signed approval (ADR-0005) remains the answer to that.

## Alternatives considered

| Option | Pros | Cons |
|---|---|---|
| A separate recorder and a second record form (chosen) | Claude's recorder and rules stay as they are | Two parsers to keep alike |
| One set of hooks for both tools | One parser | Changes the layer that records every other change, which `CLAUDE.md` puts off limits |
| A waiver for each Codex branch | Nothing to build | Nobody independent has read the change |
| Read Codex's transcripts | No hooks to trust | Private conversation, outside the repository, in an undocumented format |
