# Package the evidence gates for other repositories

Status: Approved by the owner in chat on 2026-12-14
Kind: hardening

## Why

The evidence gates check what coding agents did from records that tools wrote. Another project cannot use them today:
`README.md` says that they expect this repository's layout and are not packaged for reuse.

The current scripts were tried in a throwaway Node repository on 2026-12-14, with simulated hook events, not live sessions:

- The Review gate worked unchanged, for the records of Claude Code and of Codex.
- The Docs lookup and Specs gates passed without checking anything, because they look only in this project's folders.
- The Review gate did not notice a symlink, a submodule pointer, a changed file mode or a new file under `.agent-log/` that
  was added after an approval. This repository has the same gap. It is being fixed here as a separate task.

## What changes

The owner approved this plan. Each later slice is a pull request of its own, described in `design.md`.

- **A new public repository** holds the packaged gates. Other projects copy one folder from a tagged version.
- **The first version has two gates**: Review and Definition of done, for Claude Code and Codex.
- **The second version adds Red → green**, with the recorded break runs.
- **This repository uses the package last**, after it has worked elsewhere.

This pull request adds only the plan, the evidence for the criteria below, and a pointer in `docs/current-state.md`. It moves
no file and changes no gate, requirement row, baseline spec, API, page or stored data.

## Out of scope

- Creating the repository, publishing a version, and any edit to a locked gate file, CI, `.claude/settings.json` or a
  dependency. The owner approves each of these separately.
- An npm package. It can follow if someone asks for it.
- The gates that know this project: Specs, Docs lookup, Autonomy log, Evals and everything from Project Factory.
- Signed approval. It is built but has never been used with a real key.
- Making the log impossible to forge. ADR-0005 covers that.

## Acceptance criteria

The packaged Review gate must keep these rules. They exist today, so each test is shown red with a recorded controlled break of
`scripts/check-review.mjs` (`docs/evidence/break-runs/`). The packaged gate has to pass the same tests.

| # | Given / When / Then | Test |
| - | ------------------- | ---- |
| 1 | Given an approval of other files, when the Review gate runs, then it fails and asks for a review of the final files | `scripts/check-review.test.mjs` › "an APPROVE of other files fails: the review must cover the final diff" |
| 2 | Given a verdict line that no hook recorded for the reviewer, when the Review gate runs, then it ignores the line and says so | `scripts/check-review.test.mjs` › "provenance: a verdict counts only on a hook-recorded reviewer line, a toolu_ id with its PreToolUse line" |
| 3 | Given an approval that lists a blocking finding or does not say how many there are, when the Review gate runs, then it fails | `scripts/check-review.test.mjs` › "blocking: an APPROVE that lists a blocking finding, or gives no blocking count, does not pass" |
| 4 | Given a Codex verdict without a start record for its reviewer, or from a reviewer that saw the author's conversation, when the Review gate runs, then it ignores the verdict and says why | `scripts/codex-evidence.test.mjs` › "a Codex verdict without a fresh reviewer start is ignored" |
| 5 | Given verdicts recorded by both tools, when the Review gate runs, then the latest one that counts decides | `scripts/codex-evidence.test.mjs` › "the latest verdict decides across both tools" |

The criteria for the later slices are in `design.md`. Their tests will be in the new repository, so they cannot be named here.

## Impact

- Until version 0.1.0 is released, the gates are still not packaged, and `README.md` keeps saying so.
- No project outside this one is known to use the gates. Nothing here may suggest otherwise.
- Rollback: revert the pull request.
