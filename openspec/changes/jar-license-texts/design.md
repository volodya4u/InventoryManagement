# Design — jar-license-texts

## Where the texts go

`META-INF/licenses/` under the application's classes. The Spring Boot plugin moves it to the top of the JAR, so it ends up in
`META-INF/licenses/` there, where a person looks first. Spring Boot serves files only from `static/`, `public/`, `resources/`
and `META-INF/resources/`, so the folder is not reachable from a browser.

| File | Comes from |
| ---- | ---------- |
| `LICENSE`, `THIRD_PARTY_NOTICES.md` | The repository root, copied by the build, so there is one original |
| `3rdpartylicenses.txt` | The Angular build. Copied in the same step as the pages it belongs to, and skipped with them by `skip.frontend` |
| `Apache-2.0.txt` | `META-INF/LICENSE` of `jackson-annotations` 2.21, byte for byte |
| `EPL-2.0.md` | `META-INF/LICENSE.md` of `junit-jupiter-api` 6.1.3, byte for byte |
| `Bootstrap.txt` | `LICENSE` of the `bootstrap` 5.3.9 package, byte for byte |
| `LIBRARIES.md` | Written here, from each library's own POM and the license file in its source repository |

Logback is offered under EPL 2.0 or LGPL 2.1, as the recipient chooses. The application takes it under EPL 2.0, which asks for
the license text and a pointer to the source. `LIBRARIES.md` has both.

## How the test knows what is packaged

A test runs before the JAR exists, so it reads the class path, where the libraries for tests are too. Ten of those carry no
license text. They are listed by name in the test as not packaged. A library missing from both lists fails the test,
so a new library cannot slip in unseen. Two things stay silent, and a reviewer has to catch them: a packaged library wrongly
called "test only", and one of those ten becoming a real dependency later, because the list goes by name and not by scope. The
test also looks only for a file called a license, so it accepts a short note that names one, as `classmate` has.

Rejected:

- **Reading the finished JAR.** Surefire runs before `package`, so it needs another plugin or a CI step.
- **Asking Maven for the runtime libraries.** It is exact, but it needs one more execution in `pom.xml`, which the owner's approval
  did not cover.

`spring-boot-jarmode-tools` is the one library in the JAR that is not on the class path, because the Spring Boot plugin adds it
while packaging. It carries its own license text.

## Packages in the web pages

Angular's list is made from the JavaScript bundles, so a package that only gives styles is not in it. The test compares it
with `dependencies` in `frontend/package.json` instead of with the built files, whose minified styles carry no names.
`@angular/compiler` is the one exception: the production build does not ship it. A package imported by the pages but
declared under `devDependencies` would be missed.

## Angular's list in a backend-only build

With `skip.frontend` there is no Angular build to copy, so criteria 3 and 5 are checked only when the pages are on the class path.
A `target/` folder from before this change still has pages but no list. The message then says to run a full build once.
