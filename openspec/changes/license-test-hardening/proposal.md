# Harden the POM license test

Kind: hardening

Status: Approved by the owner in chat on 2026-12-15

## Why

Criterion 1 of the [JAR license slice](../archive/2026-12-14-jar-license-texts/proposal.md) requires the POM to name
exactly one license, the MIT License. The test looks for `<name>` immediately after `<license>`, so a second license
with `<url>` first can slip through.

## What Changes

- Read every license declared under the POM's project-level `<licenses>` element and assert that their names are
  exactly the single entry `MIT License`, regardless of the order of fields inside each license.
- Record the assertion failure with a temporary second license whose `<url>` precedes its `<name>`, then restore
  `pom.xml` with `scripts/break-run.mjs` and record the passing rerun.

## Acceptance criteria

| # | Given / When / Then | Test |
| - | ------------------- | ---- |
| 1 | Given a POM whose only project license is MIT, when the project license declarations are read, then the test passes. Adding a second project license with `<url>` before `<name>` makes the test fail on its license assertion. | `JarLicenseTextsTest` › `buildFileNamesTheProjectLicense` |

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This strengthens the test for the existing packaging decision, which has no baseline spec or requirement ID.

## Impact

The implementation is confined to `JarLicenseTextsTest.java`. The committed evidence includes the controlled mutation
and recorded test results.
