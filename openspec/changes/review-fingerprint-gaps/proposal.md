# Close the gaps in the review fingerprint

Status: Approved by the owner in plan mode on 2026-12-14

## Why

The Review gate accepts an approval only when the files are the ones the reviewer saw (ADR-0005). It compares the
fingerprint in the recorded verdict with one computed from the pull request's head commit (`treeFingerprint` and
`treeFingerprintAt` in `scripts/dod-fingerprint.mjs`). That fingerprint stays the same when a commit after the approval:

- adds a symlink;
- adds or moves a submodule pointer;
- makes a file executable;
- adds or changes a file under `.agent-log/`, its README included;
- adds a file under `target/dod/` by force, or replaces the agent log by a symlink.

Such a commit could reach `main` under an approval that never covered it. The repository holds no such entry today. The gap
was found while planning how to package the evidence gates for other repositories.

## What changes

In `scripts/dod-fingerprint.mjs`:

- **Every entry of the tree counts, except one**: `.agent-log/actions.jsonl` as an ordinary file. An ordinary file is hashed
  exactly as before; an executable file, a symlink and a submodule are hashed with their mode too.
- **Git reads the working tree.** The fingerprint is taken from the tree that `git add -A` would store, built in a temporary
  index, so the working tree and the commit that stores it agree by construction.
- **The tools' own untracked output stays out**: the log buffer and `target/dod/`. It counts once a commit stores it.
- **A tree reviewed under the earlier rule keeps it.** The copy of the script inside the tree tells which rule applies.

In `scripts/pr-evidence.mjs`:

- **An open pull request cannot use the earlier rule.** When its head commit still holds an earlier version of the script, the
  Review gate fails and asks for a merge of `main`.

`design.md` explains each choice. The code fingerprint (what `scripts/dod.mjs` verifies) and the evals inputs do not change.
This is process tooling: no requirement row, baseline spec, API, page or stored data changes.

## Out of scope

- Any edit to `.claude/hooks/`, `.agent-log/`, a locked `scripts/check-*.mjs`, `factory-lock.json`, CI or a dependency.
- The code fingerprint. It has the same blind spots for symlinks and modes, but the Review gate now catches such a commit.
- The packaged version of the gates. It can reuse this code without the list of earlier script versions.

## Acceptance criteria

Criteria 1 to 4 are checked for a commit and for the working tree that the commit stores.

| # | Given / When / Then | Test |
| - | ------------------- | ---- |
| 1 | Given an approved tree, when a symlink is added, then the review fingerprint changes | `scripts/dod-fingerprint.test.mjs` › "a symlink moves the review fingerprint" |
| 2 | Given an approved tree, when a submodule pointer is added and then moved, then the review fingerprint changes both times | `scripts/dod-fingerprint.test.mjs` › "a submodule pointer moves the review fingerprint" |
| 3 | Given an approved tree, when a file becomes executable, then the review fingerprint changes | `scripts/dod-fingerprint.test.mjs` › "an executable bit moves the review fingerprint" |
| 4 | Given an approved tree, when a file under `.agent-log/` other than the log is added or changed, then the review fingerprint changes, and a change of the log or of the ignored buffer does not change it | `scripts/dod-fingerprint.test.mjs` › "only the log itself stays out of the review fingerprint" |
| 5 | Given an approved tree, when a commit stores the buffer or a file under `target/dod/`, or turns the log into a symlink, then the review fingerprint changes | `scripts/dod-fingerprint.test.mjs` › "tool output counts once a commit stores it" |
| 6 | Given a tree that holds an earlier version of the script, when its review fingerprint is computed, then it is the one the earlier rule gave | `scripts/dod-fingerprint.test.mjs` › "a tree reviewed under the earlier rule keeps its fingerprint" |
| 7 | Given the head commits of the merged pull requests 178, 179 and 180, when their review fingerprints are computed, then each is the tree of an approval recorded in the agent log | `scripts/dod-fingerprint.test.mjs` › "the recorded approvals of merged pull requests still match" |
| 8 | Given a pull request whose head commit holds an earlier version of the script and a matching approval, when the evidence report runs, then the Review gate fails and asks for a merge of `main` | `scripts/pr-evidence.test.mjs` › "review: a head commit that holds an earlier fingerprint script fails, even with a matching approval" |

Criterion 7 needs the repository's history. The CI job that runs the harness tests has a shallow clone, so the test is
skipped there. It runs, and is recorded, on a full clone. `scripts/check-trajectory.mjs` also recomputes the approval of each
archived slice, in `scripts/dod.mjs` and in the pre-commit hook, not in CI.

## Changed after approval

- The approved plan said that CI repeats criterion 7 through `scripts/check-trajectory.mjs`. It does not: no workflow runs
  that script. The paragraph above says where it runs.
- The plan did not say that a branch cut before this change would keep the earlier rule, gaps included, until it merges `main`,
  and nothing in its diff shows that. Asked about it on 2026-12-14, after the pull request was opened, the owner decided in chat
  that the gate refuses such a branch. Criterion 8 and the part about `scripts/pr-evidence.mjs` were added for that. Pull
  request 182 was merged without them, so they follow in a pull request of their own.

## Impact

Changed: `scripts/dod-fingerprint.mjs` and `scripts/pr-evidence.mjs` with their tests, ADR-0003 and ADR-0005, `docs/agent-harness.md`, `docs/current-state.md` and the
autonomy log. No locked file changes, so `factory-lock.json` stays as it is. No evals run, because no file they depend on changes.
