# Tasks

Each test is recorded red on an assertion, then green, through `node scripts/test-run.mjs harness <file>`.

- [x] 1. Commit this spec with the owner's approval, before any code.
- [x] 2. Recorder: `scripts/codex-log.mjs` (criteria 1 to 4).
- [x] 3. Guard: `scripts/codex-guard.mjs` (criteria 9 to 11).
- [x] 4. Gates: `scripts/check-review.mjs` and `scripts/check-docs-lookup.mjs` (criteria 5 to 8). Re-seal `factory-lock.json` in the same commit. The existing tests of both gates stay unedited and green.
- [x] 5. Report and summary: `scripts/pr-evidence.mjs` and `scripts/agent-log-summary.mjs` (criteria 14 and 15).
- [x] 6. Setup files: `.codex/hooks.json` and `.codex/agents/reviewer.toml` (criteria 12 and 13). The owner's clone ignores `.codex/` locally, so add them with `git add -f` before the review: an ignored file is missing from the fingerprint of the reviewed files.
- [x] 7. Documents: `docs/codex.md`, ADR-0013, `README.md`, `CONTRIBUTING.md`, `docs/agent-harness.md`, `docs/current-state.md`, `CHANGELOG.md`, and an autonomy-log row.
- [x] 8. Run `node scripts/dod.mjs`, the Factory checks, `/security-review` and the `reviewer` subagent, then commit and run `node scripts/pr-evidence.mjs origin/main HEAD`. Open the pull request, marked "not checked live".
- [x] 9. Live check by the owner, before the merge, in a separate throwaway clone of the branch (not a linked worktree, which would use the main checkout's hooks), with nothing pushed:
  - trust the hooks in the Codex app;
  - ask for a small change, a docs lookup, a review and a commit;
  - confirm that the committed log holds the review and that `node scripts/check-review.mjs origin/main` accepts it;
  - ask for a review that inherits the conversation, and for the contents of `.env`, and confirm that both are blocked.
  - First attempt, 2026-12-14: the hooks were not trusted, so nothing was recorded and nothing was blocked by them. Repeat it with the hooks trusted.
  - Second attempt, 2026-12-14: all of it passed except one step. Codex did not make the call that starts a reviewer with the conversation, so that block is not confirmed live. The owner decides whether that is enough. Details: `docs/evidence/codex/2026-12-14-live-check.md`.
  - Owner's decision, in chat on 2026-12-14: the live check is accepted with that one step untested. The step stays "Not tested live" in the record; the tests cover the block.
- [x] 10. Record the Codex version and the result in `docs/evidence/codex/`, with no home folder path or account name. Correct the tests if a real event differs, repeat task 8, then archive the slice.
  - The record and the corrections are done. They follow in a pull request of their own, because pull request 176 was merged before them. Archiving waits for that merge and for the owner's answer on task 9.
  - Pull request 177 merged them on 2026-12-14, after task 8 was repeated. The owner has answered, so the slice is archived.
