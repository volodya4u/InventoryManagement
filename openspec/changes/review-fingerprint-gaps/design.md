# Design

## What is hashed

The digest is a SHA-256 over one line per entry, sorted by path: the path, a NUL, the blob id. An entry that is not an
ordinary file (mode 100644) gets a second NUL and its mode after the blob id. A blob id holds only hex digits, so no two trees
give the same lines, and a tree of ordinary files gives the same digest as before.

The agent log is the one exception, and only while it is an ordinary file: every commit appends to it. A symlink, an
executable file or a folder in its place counts.

## How the working tree is read

`treeFingerprint` must equal the fingerprint of the commit that will store the files. Before, the script listed the files
and hashed them itself. Doing the same for modes, symlinks and submodules would mean copying git's rules: the executable bit
comes from the index on Windows (`core.fileMode`), a symlink may be checked out as a plain file (`core.symlinks`), and a
submodule's pointer is the commit its folder is on.

So git does it. The script copies the index to a temporary folder, runs `git add -A` on the copy, and reads the tree that
`git write-tree` gives. New objects go to the temporary folder too (`GIT_OBJECT_DIRECTORY`), so neither the real index nor the
object store changes.

- **The copy keeps the index's timestamp.** Git compares it with a file's own to notice an edit made in the same second as
  the last `git add`. With a newer timestamp, such an edit of the same length can be missed. Copying a file keeps its time on Windows and resets
  it on Linux. Tried with git 2.43 on Ubuntu: without the time, 3 of 6 such edits were missed; with it, none. The test sets
  `core.trustctime` to false, because git could otherwise notice the edit by the file's change time and hide a lost timestamp.
- **Untracked tool output is left out afterwards.** `git add` refuses an exclusion that names an ignored file, so the script
  drops the buffer and `target/dod/` from the result, unless the index already held them.
- **An untracked nested repository with no commit makes `git add` fail.** The hook then records the verdict without a
  fingerprint, and the gate asks for a new review. Before, the folder was skipped without a word.

## Why old trees need a rule of their own

`scripts/check-trajectory.mjs` recomputes fingerprints from history and compares them with recorded verdicts. Those old trees
hold two executable files (`.githooks/commit-msg`, `.githooks/pre-commit`) and `.agent-log/README.md`. Both have to count from now
on, and counting them in the old trees would change every recorded fingerprint.

The tree itself says which rule it was reviewed under, because it holds the script that computed the fingerprint. The three
versions of `scripts/dod-fingerprint.mjs` before this change are listed by blob id; a tree that holds one of them is hashed by
the earlier rule, any other tree by the new one.

- Nothing is exempt in a new tree.
- Putting an earlier version back after an approval changes that file's blob id, so the fingerprint changes.
- The earlier rule is only for history. CI runs the pull request's merge with `main`, so a branch cut before this change is
  checked by the new scripts while its own tree still holds the earlier one. Its approval would match under the earlier rule, gaps
  included, so `scripts/pr-evidence.mjs` refuses such a head commit and asks for a merge of `main`. That brings the new script into
  the tree, and the next review is recorded and checked by the new rule. `scripts/check-review.mjs` does not ask this, because
  `scripts/check-trajectory.mjs` uses it for past merges, where the earlier rule is right.
- The list is closed. A later edit of the script needs no entry, unless it changes what is hashed again.

Two simpler ways were rejected. Treating `.githooks/*` as executable by convention covers the modes, but the README would need
a list of known texts, and a change from one of them to another would still go unseen. Leaving the README out keeps a gap that
the task asked to close.

## Limits

- A branch that edits the script can weaken its own check, as ADR-0005 says. The reviewer sees that edit in the diff.
- An edit that git does not notice (same length, with the file's old time put back) is not in the fingerprint, and not in the
  commit either. If git notices it later, the commit changes, and so does the fingerprint.
- The code fingerprint keeps its own rule.

## Result on this repository's history

The script from `main` (`673f479`) and the new one (`f4e29c8`) were compared on 2026-12-14 in a full clone with every local and
remote branch. A one-off script ran both `treeFingerprintAt` functions on each commit of `git rev-list --all`, and looked up the results among
the `tree` values of the verdicts in `.agent-log/actions.jsonl`.

| | Count |
| - | - |
| Commits | 709 |
| Same fingerprint from both | 579 |
| Different, and the tree holds the script | 0 |
| Different, and the tree is older than the script | 130 |
| Different fingerprints recorded with a verdict | 229 |
| Of these, found on a commit by the old script | 155 |
| Of these, found on a commit by the new script | the same 155 |

- The 130 commits hold `.agent-log/README.md` but not the script, so no verdict could carry their fingerprint, and none does.
- The other 74 recorded fingerprints match no commit under either script. They belong to files that changed again before a
  commit, such as a review that asked for changes.
- The comparison ran before the first review. Later edits of the script do not touch what is hashed: the clean-up of the temporary
  folder retries, comments changed, and `earlierRuleAt` says whether a commit holds an earlier version.
- `docs/qa/trajectory-report.md`, where `scripts/check-trajectory.mjs` recomputes each archived slice, did not change.
