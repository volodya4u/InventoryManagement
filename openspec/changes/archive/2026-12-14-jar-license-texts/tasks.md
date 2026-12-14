# Tasks

Each test is recorded red on an assertion, then green, through `node scripts/test-run.mjs backend JarLicenseTextsTest`.

- [x] 1. Commit this spec with the owner's approval, before any code.
- [x] 2. Write `JarLicenseTextsTest` and record it red (criteria 1 to 4).
- [x] 3. Add `src/main/resources/META-INF/licenses/` and edit `pom.xml`, then record the test green.
- [x] 4. Open the JAR of a full build and compare its license folder and its libraries with this spec. Done on 2026-12-14: the folder holds all its files, the three copies equal their originals, the 52 libraries and the web pages are the same as before, and the seven without a text are the seven listed.
- [x] 5. Documents: `THIRD_PARTY_NOTICES.md`, `docs/current-state.md`, `CHANGELOG.md`, and an autonomy-log row.
- [x] 6. First review: changes requested, because Bootstrap's license was missing. Add it with criterion 5, and repeat task 4.
- [x] 7. Run `node scripts/dod.mjs`, the Factory checks and the `reviewer` subagent, then commit, run `node scripts/pr-evidence.mjs origin/main HEAD` and open the pull request.
  - Pull request 179 merged it on 2026-12-14, so the slice is archived.
