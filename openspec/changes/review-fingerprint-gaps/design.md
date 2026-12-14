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
  the last `git add`. With a newer timestamp, such an edit of the same length would be missed.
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
- CI runs the pull request's merge with `main`, so a branch reviewed before this change is checked by the new script. Its tree
  holds the earlier version, so its approval still matches.
- The list is closed. A later edit of the script needs no entry, unless it changes what is hashed again.

Two simpler ways were rejected. Treating `.githooks/*` as executable by convention covers the modes, but the README would need
a list of known texts, and a change from one of them to another would still go unseen. Leaving the README out keeps a gap that
the task asked to close.

## Limits

- A branch that edits the script can weaken its own check, as ADR-0005 says. The reviewer sees that edit in the diff.
- The code fingerprint keeps its own rule.

## Result on this repository's history

To be filled in by task 4.
