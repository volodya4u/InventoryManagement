# Tasks

Each test is recorded red on an assertion, then green, through `node scripts/test-run.mjs backend JarLicenseTextsTest`.

- [ ] 1. Commit this spec with the owner's approval, before any code.
- [ ] 2. Write `JarLicenseTextsTest` and record it red (criteria 1 to 4).
- [ ] 3. Add `src/main/resources/META-INF/licenses/` and edit `pom.xml`, then record the test green.
- [ ] 4. Open the JAR of a full build and compare its license folder and its libraries with this spec.
- [ ] 5. Documents: `THIRD_PARTY_NOTICES.md`, `docs/current-state.md`, `CHANGELOG.md`, and an autonomy-log row.
- [ ] 6. Run `node scripts/dod.mjs`, the Factory checks and the `reviewer` subagent, then commit, run `node scripts/pr-evidence.mjs origin/main HEAD` and open the pull request.
