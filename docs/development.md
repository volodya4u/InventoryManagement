# Development guide

How to build the application, run the frontend on its own and run the browser tests. This text was part of `README.md` until 2026-12-13, so older documents that quote the README may mean this page.

## Single Production Build

```powershell
mvn package
java -jar .\target\inventory-0.1.0-SNAPSHOT.jar
```

Maven installs the pinned Node.js and pnpm versions in the `target` directory, builds the Angular application, and includes its static files in the Spring Boot JAR.

## Separate Frontend Development

Start the backend:

```powershell
mvn "-Dskip.frontend=true" spring-boot:run
```

Start the frontend with a proxy to `127.0.0.1:8081`:

```powershell
cd frontend
pnpm start
```

The development frontend will be available at `http://localhost:4200`.

## Linters

Both sides are linted, and a warning fails the build like an error ([ADR-0014](adr/0014-lint-frontend-and-backend.md)):

- **Frontend:** ESLint with the type-checked TypeScript rules, Angular's rules and the template accessibility rules.
  Run it from `frontend/`:

  ```powershell
  cd frontend
  pnpm exec ng lint
  ```

- **Backend:** Error Prone and javac's lint warnings run inside every compile, so `mvn -B -ntp verify` fails on a
  finding. Maven reads the JVM flags Error Prone needs from `.mvn/jvm.config`. When any source file changed, Maven
  recompiles the whole module, so every file is checked. A build whose classes are up to date compiles nothing, which
  also happens after a change to `pom.xml` alone, so run `mvn clean verify` to lint every file then. CI always compiles
  from a fresh checkout.

`node scripts/dod.mjs` and CI run both. A rule turned off for a line or a file says why next to it.

## Browser Tests

The browser tests (Playwright, `e2e/`) drive the built application in Chromium, Firefox and WebKit. They start the
executable JAR themselves, on port 18081 with a throwaway database and an administrator password made for the run, so
they never touch your data or the dev servers. Build the JAR first, then from the repository root:

```powershell
mvn -B -ntp -DskipTests package
pnpm install
pnpm exec playwright install chromium firefox webkit
pnpm run test:e2e
```

Each browser gets its own server and database (ports 18081 to 18083). `E2E_PORT` and `E2E_JAR` override the base port and the
JAR path, and `E2E_BROWSERS=chromium` runs one browser. CI runs the same specs in the `e2e` job.

`pnpm run record:demos` runs the specs once in Chromium with video on and rewrites `docs/qa/demo-recordings/` (a clip,
a still and a manifest for every test that proves requirements); `pnpm run check:recordings` checks those files. See
ADR-0010. Commit the regenerated clips only when a spec's behaviour changed.
