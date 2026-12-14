# Licenses in this application

| File | Covers |
| ---- | ------ |
| `LICENSE` | The application itself |
| `THIRD_PARTY_NOTICES.md` | Files in the source repository that came from other projects |
| `3rdpartylicenses.txt` | The JavaScript packages inside the web pages, written by the Angular build |
| This file | Bootstrap's styles inside the web pages, and the Java libraries listed below |

Every other Java library in `BOOT-INF/lib/` carries its license, or a note naming it, inside its own JAR. The start-up code in
`org/springframework/boot/loader/` is part of Spring Boot, under the [Apache License 2.0](Apache-2.0.txt).

## Styles in the web pages

| Package | License | Text | Source |
| ------- | ------- | ---- | ------ |
| `bootstrap` | MIT License | [text](Bootstrap.txt) | <https://github.com/twbs/bootstrap> |

Bootstrap's base styles started as a copy of [Normalize.css](https://github.com/necolas/normalize.css), which has this notice:

```text
The MIT License (MIT)

Copyright © Nicolas Gallagher and Jonathan Neal

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
of the Software, and to permit persons to whom the Software is furnished to do
so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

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

The Java libraries are used unchanged. The version is in the name of each JAR, and the source of that version is under its tag in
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
