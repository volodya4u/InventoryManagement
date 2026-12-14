# Tasks

Each test is recorded red on an assertion, then green, through `node scripts/test-run.mjs harness <test file>`.

- [x] 1. Commit this spec with the owner's approval, before any code.
- [x] 2. Write the seven tests and record criteria 1 to 5 red.
- [x] 3. Hash every entry with the new rule: criteria 1 to 5 go green, and 6 and 7 go red. Then add the rule for earlier trees and record all seven green.
- [x] 4. Compare the earlier script with the new one over every commit and every recorded verdict, and write the result in `design.md`.
- [x] 5. Documents: ADR-0005, ADR-0003, `docs/agent-harness.md`, `docs/current-state.md` and an autonomy-log row.
- [x] 6. Run the Factory checks, `node scripts/dod.mjs` and the `reviewer` subagent, then commit, run `node scripts/pr-evidence.mjs origin/main HEAD` and open the pull request.
  - Pull request 182 merged tasks 1 to 6 on 2026-12-14, after two approving reviews.
- [x] 7. The owner's decision of 2026-12-14 (criterion 8): record the test red, make `scripts/pr-evidence.mjs` refuse a head commit that holds an earlier version of the script, record it green, update the documents, then repeat task 6 in a pull request of its own, because 182 was merged before this was ready.
  - Pull request 183 merged it on 2026-12-14, so the slice is archived.
