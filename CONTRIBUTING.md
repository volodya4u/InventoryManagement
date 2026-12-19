# Contributing

Thank you for your interest. This is an early project with one maintainer, so please open an
[issue](https://github.com/volodya4u/InventoryManagement/issues/new/choose) before you write code. It saves you from
working on something that will not be merged.

Report security problems privately, not in an issue: see [SECURITY.md](SECURITY.md).

## What helps most

- A bug report with steps that show the problem.
- A fix for a mistake in the documentation.
- A small, focused bug fix with a test.

Changes to how the application behaves need the maintainer's agreement first. Some behaviour that looks like a bug is an
[open question for the owner](docs/requirements.md#open-questions) or a decision already made, so check there before you
report or fix it.

## Set up

1. Clone the whole repository. Some checks read its history, so a shallow clone (`--depth`) is not enough.
2. Install what the [README](README.md#develop) lists: Java 21, Maven, Node.js and pnpm.
3. Turn on the commit hooks, once per clone:

   ```bash
   git config core.hooksPath .githooks
   ```

   Before each commit they refuse `.env` files and obvious secrets, and refresh two generated reports.

The [development guide](docs/development.md) explains how to run the application and the browser tests.

## Make the change

[`AGENTS.md`](AGENTS.md) has the full rules for the code, for people and agents alike. The ones that matter most:

- New behaviour comes with a test. A test that proves a requirement names it in a comment above it, such as
  `// @trace FR-12`.
- Never delete or weaken a test to make a check pass.
- Ask in the issue before you add a dependency or change build files, application settings, sign-in code or CI.
- Use `pnpm` in `frontend/`, not npm or yarn.
- Write code, comments and commit messages in English. Keep each commit to one logical change.

If users will notice the change, also add a line under "Unreleased" in [CHANGELOG.md](CHANGELOG.md).

Then run the checks:

| Check | Command |
| --- | --- |
| Backend tests and the full build | `mvn -B -ntp verify` |
| Frontend unit tests | `pnpm exec ng test --watch=false` in `frontend/` |
| Frontend formatting | `pnpm exec prettier --check .` in `frontend/` |
| Frontend lint | `pnpm exec ng lint` in `frontend/` |

## Open the pull request

Fill in the pull request template. If you did not run the repository's `reviewer` agent, say so under "Reviewer verdict".

**Some required checks will then stay red. That is expected, and you do not need to fix those.**

| Check | What to expect |
| --- | --- |
| `build-and-test`, `e2e` | These should pass. If one fails, please look at why. |
| `factory-gates` | This should pass, unless you changed anything in `frontend/src` other than unit tests. Then the accessibility and screenshot reports are out of date, and the maintainer makes them again. |
| `check` | This fails, because the description must report an approving review. |
| `pr-evidence` | This fails, because it needs the review and other records in the agent log, and only the hooks of Claude Code and Codex put them there. |

If the maintainer accepts your change, they copy your commits to a branch here, with you still as the author, and run the
missing parts there. Please do not write that evidence yourself: no lines in `.agent-log/`, no approving verdict for a
review that did not run, and no results in `docs/qa/a11y-report.json` or `docs/qa/vision-report.json`.

## If you use a coding agent

That is welcome. Tell the agent to follow [`AGENTS.md`](AGENTS.md) and this page, say in the pull request which tool you
used, and read the result before you submit it. You are responsible for what you send. If it is Codex, read
[docs/codex.md](docs/codex.md) before you trust this repository's hooks.

## License

Your contribution is published under the [MIT License](LICENSE). If you include someone else's code, say where it comes
from and add its notice to [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
