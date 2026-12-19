# Design — lint the frontend and the backend

## Frontend

- **Tooling.** `eslint` 10, `@eslint/js` 10, `typescript-eslint` 8.76 and `angular-eslint` 22.8 (the major that matches
  Angular 22; it supports ESLint 9 and 10, and typescript-eslint 8.76 supports TypeScript up to 6.0). `ng lint` runs
  `@angular-eslint/builder:lint` over `src/**/*.ts` and `src/**/*.html` with `maxWarnings: 0`.
- **Config.** `frontend/eslint.config.mjs` is the flat config `ng add angular-eslint` generates, with typescript-eslint's
  `recommendedTypeChecked` instead of `recommended` and no stylistic preset. Type information comes from the project
  service, which reads the solution-style `tsconfig.json` and its two references.
- **Verdict.** `lintVerdict` in `scripts/dod-checks.mjs` passes only on the builder's "All files pass linting." line. A run
  that stopped before linting fails, and so does one that exits 0 on warnings because someone raised `maxWarnings`.

### Rules adjusted, and why

| Rule | Where | Why |
| ---- | ----- | --- |
| `@typescript-eslint/unbound-method` with `ignoreStatic: true` | all TypeScript | Angular's `Validators.required` and its siblings are static methods that never use `this`. Instance methods are still checked. |
| `@typescript-eslint/no-unsafe-argument`, `-assignment`, `-call`, `-member-access`, `-return` off | `*.spec.ts` | Angular types `ComponentFixture.nativeElement` as `any`, and the specs query the rendered DOM through it on almost every line. A cast on each query adds noise, not safety. |
| `@typescript-eslint/unbound-method` off | `*.spec.ts` | The specs pass mocked methods to `expect()` and save and restore globals such as `URL.createObjectURL`, which jsdom does not implement, so they cannot be bound. |
| `@angular-eslint/prefer-on-push-component-change-detection`, disabled per component | the 10 existing components | `.claude/rules/frontend.md`: existing components keep the `Eager` strategy the v22 migration added, because OnPush changes when a view renders. A new component still gets the rule. |
| `@angular-eslint/prefer-inject`, disabled on one constructor | `ModalFocusDirective` | Its FR-150 spec builds the directive around a plain element, outside an injection context. The other 10 classes moved to `inject()` through Angular's own migration (`ng generate @angular/core:inject-migration`). |
| `@angular-eslint/template/click-events-have-key-events` and `interactive-supports-focus`, disabled per element | the backdrop and card of the 10 dialogs | A click on the backdrop closes the dialog as a mouse shortcut, and the card only stops that click. Keyboard users close a dialog with its Close button, and `ModalFocusDirective` keeps their focus inside. Making the backdrop focusable would put it in the tab order. Closing on Escape would be a new behaviour, so it is not part of this change. |
| `@angular-eslint/template/no-autofocus`, disabled around one field each | sign-in username, change-password current password | Each page opens with the cursor in its first field, as before. Removing `autofocus` would change that. |

### Code fixed

`AbstractControl.value` read into `unknown` instead of `any` in three validators. `void` in front of a router navigation
whose promise a `subscribe` callback threw away (`no-misused-promises`). `inject()` in place of constructor parameters
(Angular's migration). A typed `vi.fn<(blob: Blob) => string>` instead of an unused `_` parameter in one spec.

## Backend

- **Tooling.** Error Prone 2.54.0, the newest release, built for Java 21 like this project, on the compiler's annotation
  processor path. It is not a runtime or test dependency.
- **Flags.** `-XDcompilePolicy=simple`, `--should-stop=ifError=FLOW` and `-XDaddTypeAnnotationsToSymbol=true` (needed on
  JDK 21) are the ones Error Prone's installation guide requires. `-Xplugin:ErrorProne -XepDisableWarningsInGeneratedCode`
  loads it. `-Xlint:all,-processing,-serial` turns javac's own warnings on, and `-Werror` makes every warning fail the
  compile. `.mvn/jvm.config` opens the javac internals the plugin uses: the guide's list of eight `--add-exports` and
  two `--add-opens`, because Maven runs javac in its own JVM.
- **Under `-Werror`, javac stops at the first file with a warning**, so a compile reports one finding at a time. To see
  them all, compile once with `-Werror` taken out, then put it back.
- **An up-to-date build compiles nothing.** When a source file changed, `maven-compiler-plugin` recompiles the whole
  module, so Error Prone sees every file. When the classes are up to date it skips javac, so Error Prone sees none,
  even after a change to `pom.xml` alone (adding Error Prone to an already built tree needed `target/classes` removed).
  `mvn clean verify` lints every file. CI always compiles from a fresh checkout.
- **Verdict.** `compileFailure` in `scripts/dod-checks.mjs` counts the distinct diagnostics that carry a source position,
  because Maven repeats every error in the goal's failure message. It names the first one with its Error Prone check, so
  the evidence table says why the backend row failed instead of "only 0 of 17 test classes".

### Checks adjusted, and why

| Check | Where | Why |
| ----- | ----- | --- |
| javac lint `processing` off | build-wide | javac warns that no annotation processor claimed Spring's annotations. That is expected and says nothing about the code. |
| javac lint `serial` off | build-wide | The application never uses Java serialization. Its exceptions are `Serializable` only because `Throwable` is, so a `serialVersionUID` in each would be boilerplate. |
| Error Prone `ArrayRecordComponent`, suppressed on the record | `ImagePayload`, `StoredImage` | Each record carries an image's bytes between a repository and HTTP, and nothing compares, hashes or prints it. A defensive copy would double the memory of an upload or download. |

### Code fixed

- `ProductService`: a `findById(...).orElseThrow(...)` used only for its exception is now an `isEmpty()` check that
  throws the same `NotFoundException` (`ReturnValueIgnored`, an error).
- `ProductService` and `RawMaterialService`: `LocalDate.now(ZoneId.systemDefault())` makes the zone the opening balance
  already used explicit (`JavaTimeDefaultTimeZone`).
- `SaleService`: two private validators take a `Set` instead of a `HashSet` (`NonApiType`).
- Tests: `toLowerCase(Locale.ROOT)`, `getBytes(StandardCharsets.UTF_8)`, a two-argument `split` (the keys hold one
  slash, and empty class path entries are skipped), `LocalDate.now(ZoneId.systemDefault())`, the loopback test's
  `127.0.0.1` built as an address instead of parsed from a host name, three pairs of redundant parentheses, and chained
  `thenReturn` calls instead of generic varargs.

## Changed after approval

- **`@angular-eslint/builder` is a direct devDependency too.** pnpm does not hoist it out of `angular-eslint`, and the
  Angular CLI could not find the `ng lint` builder ("Could not find the '@angular-eslint/builder:lint' builder's node
  package"). It is the same package at the same version, already in the lockfile as a dependency of `angular-eslint`.
  The Dependabot group lists it.
- **The javac lint category `serial` is turned off** (see above). The plan named only `processing`.
- **The accessibility and vision reports were refreshed.** `check-a11y` and `check-vision` hash every non-spec file under
  `frontend/src`, so the comments and the `inject()` migration made both reports stale, although nothing renders
  differently. The owner chose to refresh both on this branch. `node scripts/check-a11y.mjs` ran axe again (Playwright's
  Chromium build for 1.65.1 had to be downloaded first). `node scripts/check-vision.mjs capture` took the screenshots
  again. 15 of the 24 came out byte-identical to the committed ones. The other 9 (sales, stock movements, monthly
  report) differ in the dated test data they show. Each of the 24 screenshots, and the two dark renderings that differ
  from their light ones, went to a fresh `project-factory:vision-judge` that saw only that image, its page, its width and
  NFR-18's criterion, as ADR-0011 asks; none reused an earlier verdict. `record` merges only the light verdicts, so the
  two dark verdicts were written into their `dark.vision` entries in the same shape, before `record` checked the whole
  report.
