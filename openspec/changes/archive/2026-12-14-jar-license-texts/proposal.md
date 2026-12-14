# Put the license texts into the executable JAR

Status: Approved by the owner in chat on 2026-12-14

## Why

The executable JAR is the one file a person needs to run the application, but it cannot be handed on properly yet:

- `pom.xml` names no license, so Maven takes Apache 2.0 from Spring Boot's parent file. The owner chose MIT.
- 7 of the 52 libraries in the JAR carry no license text of their own.
- The JAR leaves out the project's own license, the third-party notices and the license list that the Angular build
  writes next to its output.

## What changes

- **`pom.xml`**: a `<licenses>` entry for MIT, and two additions to the resource copying that is already there. They put
  `LICENSE`, `THIRD_PARTY_NOTICES.md` and Angular's `3rdpartylicenses.txt` into `META-INF/licenses/` of the application.
- **`src/main/resources/META-INF/licenses/`** (new): the Apache 2.0 and EPL 2.0 texts, and `LIBRARIES.md`, which names the
  seven libraries, their license and their source.
- **`JarLicenseTextsTest`** (new): fails when a library without a license text is added later.
- **Documents**: `THIRD_PARTY_NOTICES.md`, `docs/current-state.md` and `CHANGELOG.md` stop saying that the JAR lacks the notices.

No requirement row, baseline spec, API, page or stored data changes.

## Out of scope

- A new dependency or Maven plugin, and any change to CI.
- A release. The JAR can carry its notices without anyone publishing it.
- Libraries used only to build or test. They are not in the JAR.

## Acceptance criteria

| # | Given / When / Then | Test |
| - | ------------------- | ---- |
| 1 | Given the build file, when its license entry is read, then it names the MIT License and nothing else | `JarLicenseTextsTest` › `buildFileNamesTheProjectLicense` |
| 2 | Given the application's files as they are packaged, when the license folder is read, then it holds the repository's `LICENSE` and `THIRD_PARTY_NOTICES.md` unchanged | `JarLicenseTextsTest` › `projectLicenseAndNoticesArePackaged` |
| 3 | Given the Angular build is packaged, when the license folder is read, then it holds the license list of that build | `JarLicenseTextsTest` › `angularBuildIsPackagedWithItsLicenseList` |
| 4 | Given a library the application is packaged with, when it carries no license text of its own, then `LIBRARIES.md` names it with a license whose text is in the same folder | `JarLicenseTextsTest` › `everyPackagedLibraryHasALicenseText` |
| 5 | Given a package in the frontend's `dependencies` whose code is in the pages, when the Angular build is packaged, then Angular's license list or `LIBRARIES.md` names it | `JarLicenseTextsTest` › `everyFrontendPackageHasALicenseText` |

## Changed after approval

- Criterion 5 and Bootstrap's license text are new. The first review found that Bootstrap's styles are in the pages, while
  Angular's list covers JavaScript only. Normalize.css, where Bootstrap's base styles come from, is credited too. This adds one
  text file and needs no further edit to `pom.xml`. The owner decides by merging.

## Impact

- The JAR grows by a few dozen kilobytes. Nothing in the folder is served over HTTP.
- A Dependabot update that adds a library without a license text now fails `mvn verify`, so it waits for a person.
- Rollback: revert the pull request.
