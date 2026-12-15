# Design

## Context

The existing test reads the source POM, where the project must explicitly declare MIT. The Maven effective model can
include a license inherited from the parent, which cannot establish what the project declared locally.

## Decisions

- Use the JDK XML APIs to read the project-level `licenses/license` elements with external XML resources disabled.
  Read each license's direct `name` child independently of element order, and count entries even when a name is
  missing. The assertion can then compare the complete list with the single expected name.
- Keep `JarLicenseTextsTest#buildFileNamesTheProjectLicense` as the evidence selector. Add only the second `<license>`
  element during the controlled break. The break succeeds when the test reports both names in its assertion failure.
  The restore step reverses the mutation and reruns the same selector on the restored tree.
