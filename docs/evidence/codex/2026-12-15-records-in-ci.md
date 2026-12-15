# Codex's own records judged in CI

The owner asked Codex to fix a small weakness in a test, from the first step to the pull request. The aim was to see Codex's
records reach `main` through a pull request and be judged by CI. The earlier [live check](2026-12-14-live-check.md) ran in a
throwaway clone and pushed nothing.

Codex had made pull requests here before, such as [#52](https://github.com/volodya4u/InventoryManagement/pull/52), but its own hooks did
not record that work: they came with [ADR-0013](../../adr/0013-accept-codex-evidence.md). #185 and #186 are the first pull requests
whose Codex records CI judged.

- **Pull requests:** [#185](https://github.com/volodya4u/InventoryManagement/pull/185) made the fix, and
  [#186](https://github.com/volodya4u/InventoryManagement/pull/186) archived its OpenSpec change. The owner merged both on
  2026-12-15.
- **Codex:** the desktop app on Windows, in the owner's own clone. The version was not recorded.
- **Gates:** those on `main` after [#183](https://github.com/volodya4u/InventoryManagement/pull/183), so the newer fingerprint rules
  applied.

## What Codex did

1. Wrote the OpenSpec change `license-test-hardening`, marked as hardening. Its proposal records the owner's approval in chat.
2. Looked up documentation with Context7 before changing the code.
3. Changed `JarLicenseTextsTest` to read `pom.xml` as XML, so a license whose `<url>` comes before its `<name>` is counted too.
4. Recorded a controlled break: the test passed, failed on an assertion once a second license with `<url>` first was added to
   `pom.xml`, and passed again after the restore.
5. Ran `node scripts/dod.mjs`. The code's fingerprint had changed since the break run, and Codex then recorded the break again on
   the final code, [run `20261215T071524Z-7448`](../break-runs/20261215T071524Z-7448/run.json), with the same three results. It deleted the first
   run's files, `20261215T070011Z-d7f6`; the agent log still holds that run's results. `pom.xml` ended unchanged.
6. Started the `reviewer` agent with `fork_turns` set to `none` and committed. It pushed the branch with `git push` and opened the
   pull request through the Codex app's GitHub connector.

## What CI judged

The source is the `pr-evidence` job of each pull request:
[#185](https://github.com/volodya4u/InventoryManagement/actions/runs/49487285062/job/152345010879) and
[#186](https://github.com/volodya4u/InventoryManagement/actions/runs/49492576439/job/152362601107).

| Gate | #185 | #186 |
| --- | --- | --- |
| Review | Passed on the approval of Codex's reviewer, recorded by Codex's hooks | Passed the same way |
| Definition of done | Passed | Passed |
| Red → green | Passed through the break run | Not needed: no criterion changed |
| Docs lookup | Not needed: the new imports are part of Java | Not needed |

On #185 the [description check](https://github.com/volodya4u/InventoryManagement/actions/runs/49487285008/job/152345011223) failed
once, because the description named no `dod.mjs` result. Codex read
`scripts/check-pr-description.mjs` only after it had opened the pull request. It then corrected the description, and the check passed.

## What this does not show

- **The docs lookup gate.** It did not apply, so it neither accepted nor refused Codex's lookups.
- **The block of a reviewer that would see the conversation.** Only the tests cover it, as after the live check.
- **Exit statuses.** Codex reports none for most commands. The `pr-evidence` job lists how many.
- **The CLI, macOS and Linux.**

## Found in the log

The commit of #185 also took the lines still waiting in the buffer from two unrelated sessions of 2026-12-14: 27 from Codex and 13
from Claude Code. An agent's commit takes every waiting line in that checkout or worktree, whichever session wrote it, and both recorders work that way.

Two of those Codex commands named a file in the owner's home folder, which Codex chose to read. The committed log already held that
folder's path in many lines from Claude Code, and these are the first from Codex. `docs/codex.md` now says both things.
