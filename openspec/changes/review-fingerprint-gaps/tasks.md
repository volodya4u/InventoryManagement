# Tasks

Each test is recorded red on an assertion, then green, through `node scripts/test-run.mjs harness scripts/dod-fingerprint.test.mjs`.

- [x] 1. Commit this spec with the owner's approval, before any code.
- [ ] 2. Write the seven tests and record criteria 1 to 5 red.
- [ ] 3. Hash every entry with the new rule: criteria 1 to 5 go green, and 6 and 7 go red. Then add the rule for earlier trees and record all seven green.
- [ ] 4. Compare the earlier script with the new one over every commit and every recorded verdict, and write the result in `design.md`.
- [ ] 5. Documents: ADR-0005, ADR-0003, `docs/agent-harness.md`, `docs/current-state.md` and an autonomy-log row.
- [ ] 6. Run the Factory checks, `node scripts/dod.mjs` and the `reviewer` subagent, then commit, run `node scripts/pr-evidence.mjs origin/main HEAD` and open the pull request.
