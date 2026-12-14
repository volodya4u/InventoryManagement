# Licenses in this application

| File | Covers |
| ---- | ------ |
| `LICENSE` | The application itself |
| `THIRD_PARTY_NOTICES.md` | Files in the source repository that came from other projects |
| `3rdpartylicenses.txt` | The libraries inside the web pages, written by the Angular build |
| This file | The Java libraries listed below |

Every other Java library in `BOOT-INF/lib/` carries its license, or a note naming it, inside its own JAR. The start-up code in
`org/springframework/boot/loader/` is part of Spring Boot, under the [Apache License 2.0](Apache-2.0.txt).

## Java libraries without a license text of their own

| Library | License | Text | Source |
| ------- | ------- | ---- | ------ |
| `HikariCP` | Apache License 2.0 | [text](Apache-2.0.txt) | <https://github.com/brettwooldridge/HikariCP> |
| `jakarta.validation-api` | Apache License 2.0 | [text](Apache-2.0.txt) | <https://github.com/jakartaee/validation> |
| `jboss-logging` | Apache License 2.0 | [text](Apache-2.0.txt) | <https://github.com/jboss-logging/jboss-logging> |
| `jspecify` | Apache License 2.0 | [text](Apache-2.0.txt) | <https://github.com/jspecify/jspecify> |
| `logback-classic` | Eclipse Public License 2.0 | [text](EPL-2.0.md) | <https://github.com/qos-ch/logback> |
| `logback-core` | Eclipse Public License 2.0 | [text](EPL-2.0.md) | <https://github.com/qos-ch/logback> |
| `snakeyaml` | Apache License 2.0 | [text](Apache-2.0.txt) | <https://codeberg.org/snakeyaml/snakeyaml> |

The libraries are used unchanged. The version is in the name of each JAR, and the source of that version is under its tag in
the repository above.

Logback's own notice:

```text
Logback: the reliable, generic, fast and flexible logging framework.
Copyright (C) 1999-2024, QOS.ch. All rights reserved.

This program and the accompanying materials are dual-licensed under
either the terms of the Eclipse Public License v2.0 as published by
the Eclipse Foundation

  or (per the licensee's choosing)

under the terms of the GNU Lesser General Public License version 2.1
as published by the Free Software Foundation.
```

This application uses Logback under the Eclipse Public License 2.0.
