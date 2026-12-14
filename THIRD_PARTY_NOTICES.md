# Third-party notices

The [MIT License](LICENSE) in the repository root covers this project's own work. The files listed below were copied or
adapted from other MIT-licensed projects. Those parts stay under their authors' copyright, so keep these notices with
any copy of them.

## Project Factory

Source: [koldovsky/project-factory](https://github.com/koldovsky/project-factory/tree/0d7286a187df7ca22af80be78c9bd32491f5a781),
version 2.0.0. Copied or adapted:

- `scripts/check-acceptance-methods.mjs`, `scripts/check-coverage-ratchet.mjs`, `scripts/check-eval-ratchet.mjs`,
  `scripts/check-factory-integrity.mjs`, `scripts/check-process-ratchet.mjs`, `scripts/check-recordings.mjs`,
  `scripts/check-traceability.mjs`, `scripts/check-trajectory.mjs`
- `scripts/correct.mjs`, `scripts/gate-status.mjs`, `scripts/ledger-report.mjs`, `scripts/ledger.mjs`
- `scripts/hooks-commit-msg.mjs`, `scripts/hooks-pre-commit.mjs`
- `quality/telemetry.config.json`, `templates/retro/`

These documents were started from its templates and filled in for this project:

- `docs/adr/`, `docs/context-architecture.md`, `docs/current-state.md`, `docs/mvp-capability-plan.md`,
  `docs/requirements.md`
- `docs/qa/demo-script.md`, `docs/qa/manual-test-plan.md`, `docs/qa/mvp-acceptance-report.md`,
  `docs/qa/risk-register.md`

```text
MIT License

Copyright (c) 2026 Vyacheslav Koldovskyy

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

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

## Agentic Engineering Crash Course, day 1 demo

Source: [koldovsky/2026-agentic-engineering-crash-course-day01](https://github.com/koldovsky/2026-agentic-engineering-crash-course-day01/tree/5ef7e4420e934f34a825ac12f06a5fece23dc324).
The agent harness started as a port of this demo (commit `63d04f5`) and has been changed since. The link is to the
revision that added the MIT license, after the port; the demo files are the same in both. Copied or adapted:

- `.claude/hooks/log-action.mjs`, `.claude/hooks/protect-env.mjs`, `.claude/settings.json`
- `.agents/skills/agent-log-report/` and its copy in `.claude/skills/agent-log-report/`, except the `evals/` folders
- `scripts/agent-log-summary.mjs`, `scripts/hooks-selftest.mjs`, `scripts/skills-sync.mjs`
- `.agent-log/README.md`, and the first versions of `AGENTS.md` and `CLAUDE.md`

```text
MIT License

Copyright (c) 2026 Vyacheslav Koldovskyy

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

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

## OpenSpec

Source: [Fission-AI/OpenSpec](https://github.com/Fission-AI/OpenSpec/tree/v1.15.0), version 1.15.0. Generated from its
workflow templates:

- the `SKILL.md` files in `.agents/skills/openspec-*/` and `.claude/skills/openspec-*/`
- the commands in `.claude/commands/opsx/`

```text
MIT License

Copyright (c) 2024 OpenSpec Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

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

## Angular CLI

Source: [angular/angular-cli](https://github.com/angular/angular-cli/tree/v21.2.19), version 21.2.19. Its `ng new`
command created the `frontend/` workspace. These files started from its templates, and some are unchanged:

- `frontend/.editorconfig`, `frontend/.gitignore`, `frontend/.prettierrc`, `frontend/README.md`, `frontend/angular.json`,
  `frontend/package.json`, `frontend/tsconfig.json`, `frontend/tsconfig.app.json`, `frontend/tsconfig.spec.json`
- `frontend/public/favicon.ico`, `frontend/src/index.html`, `frontend/src/main.ts`
- `frontend/src/app/app.config.ts`, `frontend/src/app/app.html`, `frontend/src/app/app.routes.ts`,
  `frontend/src/app/app.scss`, `frontend/src/app/app.spec.ts`, `frontend/src/app/app.ts`

```text
The MIT License

Copyright (c) 2010-2026 Google LLC. https://angular.dev/license

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

## Dependencies

Libraries installed by Maven and pnpm are not copied into this repository and keep their own licenses. The executable JAR
still carries their licenses: most Java libraries hold their own text, or a note naming the license, and everything else is in
`META-INF/licenses/`, starting with [LIBRARIES.md](src/main/resources/META-INF/licenses/LIBRARIES.md).
