# Flower Shop Inventory

A local inventory system for tracking raw materials and finished products for a flower shop.

## Current Features

- Secure session-based sign-in for a single administrator.
- Idle pages automatically return to sign-in when the server's session timeout is reached (8 hours by default). API activity renews the browser timer across tabs sharing the session; no background keep-alive requests are sent. Rejected sessions also return to sign-in immediately.
- Protected pages recheck authentication on navigation. Saves check the local deadline and confirm the server session before sending changes; signing out immediately removes protected forms.
- The password is stored in SQLite as a one-way bcrypt hash.
- Raw material and finished product catalogs.
- Create, edit, and delete operations.
- Raw-material receipts and weighted-average inventory valuation.
- Product recipes, atomic production, and raw-material consumption.
- Sales with automatic Product stock deduction, returns, cancellations, and immutable financial snapshots.
- Raw Material and Product write-offs and physical-count stock adjustments with audited movements.
- Unified Stock Movement History with inventory, movement type, item, and date filters.
- Monthly Sales report with revenue, cost, gross profit, payment, daily, and Product breakdowns.
- JPG, JPEG, and PNG images stored as BLOBs.
- Image validation in both the browser and the server.
- Maximum image size of 2 MB.
- The Angular production build is automatically included in the executable Spring Boot JAR.

## Inventory Concepts

- **Raw Material**: an item consumed when making a finished product, such as a flower, ribbon, moss, packaging, or a decorative element.
- **Product**: a finished item that can be stored and sold.
- **Initial Stock**: the quantity already available when a raw material is first added to the system.
- **Initial Unit Cost**: the purchase cost of one unit of the initial stock. It is required when the initial stock is greater than zero and is optional when the initial stock is zero.
- **Initial Stock Value**: the initial quantity multiplied by the initial unit cost. The frontend calculates this value automatically.
- **Average Unit Cost**: the weighted-average cost of one unit based on the current stock and all subsequent receipts.
- **Stock Value**: the current quantity multiplied by the average unit cost.
- **Receive Stock**: the operation used to record a new raw-material delivery. Enter the received quantity, unit purchase cost, receipt date, and optional notes. Stock quantities should not be changed through the regular edit form.

### Unit of Measurement

The selected unit defines what the raw-material quantity and unit cost represent.

| Unit | Meaning | Example |
| --- | --- | --- |
| **Piece** | One individual flower or another separate item | 25 roses or 10 decorative elements |
| **Bunch** | One prepared bunch of material | 4 bunches of eucalyptus |
| **Gram** | Weight measured in grams | 150 g of moss or decorative filler |
| **Kilogram** | Weight measured in kilograms | 2.5 kg of sand or decorative stones |
| **Meter** | Length measured in meters | 12.5 m of ribbon or wrapping material |
| **Package** | One unopened package | 3 packages of floral wire |

Choose the smallest practical unit in which the material is consumed. For example, if roses are purchased in bunches but used one by one, select **Piece** and convert the delivery quantity into individual flowers. If ribbon is purchased in rolls but consumed by length, select **Meter**.

### Weighted-Average Cost

When new stock is received at a different price, the system recalculates the average unit cost:

```text
Current stock: 10 × UAH 20 = UAH 200
New receipt:    5 × UAH 26 = UAH 130

New average unit cost = (UAH 200 + UAH 130) / 15 = UAH 22
```

All monetary values in the current local profile are displayed in Ukrainian hryvnia (UAH).

### Product Recipes and Production

Every finished product has a recipe that defines the raw materials required for one product unit. A recipe item contains a raw material and its required quantity, such as `5 Piece Rose` or `0.8 Meter Ribbon`.

- **Initial Product Stock** represents finished products that existed before inventory tracking started. It does not consume raw materials.
- **Initial Unit Cost** values the initial finished-product stock and is required when the initial stock is greater than zero.
- **Advertising Cost per Unit** is an additional production cost assigned to every newly produced Product unit. It is added to raw-material cost, included in Product inventory valuation, and stored in each production batch total.
- **Markup, %** is configured separately for every Product and represents the percentage added to its raw-material and advertising unit cost.
- **Selling Price** is calculated automatically as `(raw-material unit cost + advertising cost per unit) × (1 + markup / 100)`. It is recalculated while recipe materials, recipe quantities, advertising cost, or Product markup are changed and cannot be entered manually.
- **Produce** is the only operation that adds subsequent product units. Direct stock editing is not allowed.
- Before production, the application multiplies every recipe quantity by the requested production quantity and checks all raw-material balances.
- If any material is insufficient, the entire operation is rejected and no stock is changed.
- Successful production deducts every required raw material, adds the finished products, and records the production batch and all stock movements in one database transaction.
- Production cost is calculated from the current weighted-average costs of the consumed raw materials plus the Product's advertising cost per unit. The Product's weighted-average unit cost is then recalculated. This cost is separate from the Product's selling price.

Editing a recipe affects only future production. Previous production batches keep the quantities and costs that were recorded when they were completed.

### Write-Offs and Stock Adjustments

Both **Raw Materials** and **Products** provide dedicated **Write Off** and **Adjust Stock** actions. Regular catalog editing cannot change stock quantities.

- **Write Off** reduces the available quantity for damaged, spoiled, lost, rejected, or otherwise unusable stock. The operation is rejected when the requested quantity exceeds the current balance.
- **Adjust Stock** sets the balance to the quantity physically counted during inventory. The system records the difference as either `ADJUSTMENT_INCREASE` or `ADJUSTMENT_DECREASE`.
- Every operation stores its date, reason, optional notes, quantity difference, current average unit cost, and the resulting value change in the stock-movement history.
- A write-off or downward adjustment keeps the existing average unit cost and reduces Stock Value proportionally.
- An upward adjustment values the discovered units at the existing average unit cost. Increasing Product stock through an adjustment does not consume Raw Materials because it corrects an existing balance rather than recording new production.
- Product write-offs and adjustments accept only whole units. Raw Material quantities may use decimals according to their unit of measurement.

### Stock Movement History

Open **Stock History** to review Raw Material and Product movements in one chronological list.

- Filter by **Inventory**, **Movement Type**, item name or SKU, and an optional date range.
- Incoming movements include opening balances, receipts, production, upward adjustments, returns, and sale cancellations.
- Outgoing movements include production consumption, sales, write-offs, and downward adjustments.
- **Quantity Change** and **Value Change** use a positive sign for incoming stock and a negative sign for outgoing stock.
- Summary cards show movement count, Stock Value In, Stock Value Out, and the net value change for the complete filtered result.
- Sale and return references open the original Sales document. Production references identify the recorded batch.
- Results are ordered newest first and displayed in pages of 25 movements.

### Sales

A sale can contain one or more finished Products. The current recommended selling price is filled in automatically, but the administrator can enter the actual price charged to the customer.

- Every sale receives a unique number such as `SALE-20260721-0001`.
- Supported payment methods are **Cash**, **Card**, and **Bank Transfer**.
- Only positive whole Product quantities can be sold.
- Before saving, the application checks every Product balance. If any Product is insufficient, the entire sale is rejected and no stock is changed.
- A successful sale deducts Product stock and records a `SALE` stock movement in one database transaction.
- Every sale item stores snapshots of the Product SKU, name, recommended price, actual price, and weighted-average unit cost.
- **Revenue** is the actual unit price multiplied by quantity.
- **Cost** is the Product's weighted-average unit cost at the time of sale multiplied by quantity.
- **Gross Profit** is revenue minus cost and can be negative when the actual price is below cost.

Changing or deleting catalog data later does not rewrite completed sale values. A completed sale is retained permanently and can be reversed through a separate audited document:

- **Return Products** accepts a partial or full quantity from a completed or partially returned sale. A quantity can never exceed the remaining unreturned quantity.
- **Cancel Sale** reverses every item in a completed sale. It is available only before any Product has already been returned.
- Every reversal receives a unique number such as `RET-20260721-0001` and stores its date, reason, notes, items, refund, returned cost, and reversed gross profit.
- The refund uses the actual unit price recorded in the original sale. Restored inventory uses the weighted-average Product cost recorded at the time of that sale.
- Returned Products are added back to Product stock and recorded as `SALE_RETURN` or `SALE_CANCELLATION` stock movements.
- Sale status changes from **Completed** to **Partially Returned**, **Returned**, or **Cancelled**. Original sale values and reversal history remain available for audit.

### Monthly Sales Report

Open **Reports -> Monthly Sales** and select a report month. Sales are included by their sale date, while returns and cancellations are included by their own reversal date.

- **Sales** is the number of sale documents created during the month; **Returns / Cancellations** is the number of reversal documents created during the month.
- **Net Units** is sold quantity minus returned quantity for the selected month.
- **Gross Revenue** is recorded sales before refunds. **Net Revenue** is Gross Revenue minus refunds.
- **Net Cost** and **Net Gross Profit** subtract the cost and profit reversed by returns or cancellations.
- **Average Sale** is monthly Gross Revenue divided by the number of sale documents.
- Payment totals are grouped into **Cash**, **Card**, and **Bank Transfer**.
- Product and daily tables combine sales and reversals on the dates when those documents were recorded.
- A sale number opens the full document on the Sales page.
- **Export CSV** downloads the selected month's sales, reversal documents, and financial totals.

## Local Profile

- URL: `http://localhost:8081` (or `http://127.0.0.1:8081`). The server listens on `127.0.0.1` only, so only this machine can reach it; another device on the network cannot connect.
- To open it to other devices on purpose, start it with the environment variable `SERVER_ADDRESS` set to the address to listen on (`0.0.0.0` for every interface). Do that only after deciding HTTPS and the `Secure` cookie (open question OQ-13): the app serves plain HTTP and has no login throttling.
- Default username: `admin`
- Initial password: supplied through `APP_ADMIN_INITIAL_PASSWORD`
- Database: `flower-shop-local.db` in the project root
- Health check: `GET /api/health` returns `{"status":"UP"}` without signing in; `Start OnlineStore.cmd` waits for it before opening the browser

The application does not contain a default password. Before the first start with a new database, provide a strong, unique password through an environment variable:

```powershell
$env:APP_ADMIN_INITIAL_PASSWORD = "<strong-random-password>"
```

The password is used only when the administrator account is created for the first time. Only a bcrypt hash with a random salt is stored in the database. Subsequent application starts do not require this variable and do not overwrite the existing user. The initial username can optionally be changed through `APP_ADMIN_INITIAL_USERNAME`.

Never give `APP_ADMIN_INITIAL_PASSWORD` or the setting it feeds (`app.bootstrap.admin-password`) a literal value in config, scripts or docs, real or placeholder: the setting reads only `${APP_ADMIN_INITIAL_PASSWORD}`, at most with an empty default, and docs use a `<placeholder>` as above. The pre-commit hook refuses both.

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

## Agent Harness

The repository carries a Claude Code harness adapted from the Agentic Engineering Crash Course day 1 demo. It needs only Node.js 20+ on `PATH`. The Node that Maven installs into `target/frontend-tooling` is not on `PATH`; `scripts/ng-mcp.mjs` starts the Angular CLI MCP server with it when it exists, because the Angular CLI refuses Node releases older than 22.22.3 or 24.15.

### Static vs dynamic context

The harness feeds agents two kinds of context:

- **Static** — committed rules that load the same way every session: `AGENTS.md` (shared by every agent and tool),
  `CLAUDE.md` (Claude Code only), and `.claude/rules/frontend.md`, which loads **only when the change touches
  `frontend/`**. These encode team policy: conventions, boundaries, the Definition of done. A static rule that took
  effect: in PR [#37](https://github.com/volodya4u/InventoryManagement/pull/37) the agent moved money and quantity math into `core/decimal.ts` because `frontend.md` requires it.
- **Dynamic** — data assembled at request time: `scripts/session-start.mjs` (cloud only) installs the pinned toolchain
  and prints a setup summary into the session's context; the MCP servers in `.mcp.json` — `context7` (Spring Boot and
  other libraries) and `angular-cli` (the Angular version actually installed in `frontend/`) — answer version-specific
  questions when asked, instead of relying on model memory that Dependabot keeps moving; the `dod-fresh` Stop hook
  recomputes a code fingerprint at session end and injects a reminder only when the code changed since the last green
  `dod.mjs`.

Policy that must not drift lives in static files under review; facts that go stale (library versions, what ran this
session) are fetched fresh so they are never wrong in the prompt.

Both kinds run in every CI build, with their output as the example. The "Dynamic context (angular-cli MCP)" step
(`scripts/mcp-smoke.mjs`) asks the server what an agent asks, and puts the `list_projects` answer in the job summary.
A server that does not answer fails the build. The harness self-test prints the reminder `dod-fresh` injects and the
reasons `protect-env` gives when it blocks. A dynamic source can fail. On 2026-10-05 the `angular-cli` server timed out
when one local session started, while the same server answered `mcp-smoke` in 3 s. The Angular 22 facts agents need
most are therefore also in the static `frontend.md`.

- `AGENTS.md` and `CLAUDE.md`: project rules, commands, definition of done, and boundaries for coding agents.
- `.claude/settings.json`: trust level 1 (`defaultMode: default`), allow/ask/deny rules, and hooks.
- `.claude/hooks/protect-env.mjs`: blocks agents from reading or editing `.env*` files, including through a Grep glob and through shell routes that never name the file (`cat .e*`, also inside `$(...)`; `git diff --no-index` or git run outside the project; `git grep --no-index`; recursive `grep` or `diff`; `rg -u`). Text checks are not a sandbox, and native Windows has none, so `sh -c`, a script that opens the file itself, names fed through `xargs` or `find -exec`, and other readers such as `findstr /s` or `tar` still get through; the hook's header lists them all.
- `.claude/hooks/log-action.mjs`: appends every proposed and executed tool call to `.agent-log/pending.jsonl`, in the copy of the project the tool runs in (a git worktree resolves to its own root, not the session's `CLAUDE_PROJECT_DIR`). `.claude/hooks/agent-log-fold.mjs` folds that gitignored buffer into the committed `.agent-log/actions.jsonl`, staged, on every `git commit`, so the working tree stays clean between commits.
- `.claude/hooks/dod-fresh.mjs`: `Stop` hook that reminds (never blocks) when the project's code changed since the last green `node scripts/dod.mjs`. dod.mjs writes a code fingerprint to `target/dod/last-green.json` on a green run (`scripts/dod-fingerprint.mjs`); the hook recomputes it at session end and prints a reminder if it differs. Docs, Markdown and the agent log are excluded from the fingerprint; untracked files that are not ignored count. It hashes git blob ids, so a Windows (CRLF) checkout and CI give the same fingerprint for the same content.
- `.agents/skills/agent-log-report`: skill that reports the agent log; `node scripts/skills-sync.mjs` copies it to `.claude/skills/`.
- `.agents/skills/test-first-loop`: skill that runs a change as a loop (failing test, smallest fix, `node scripts/dod.mjs`, reviewer) and reports the evidence. `scripts/dod.mjs` runs the Definition of done in CI order and prints a Markdown table of commands, exit codes and test counts; a test check also fails when its runner exits 0 but did not run every test class or spec file on disk, and the backend and harness checks when they ran no test at all (`scripts/dod-checks.mjs`). CI runs the same guard after its backend and frontend test steps (`scripts/ci-test-guard.mjs`), so a silent partial run fails the build, not only `dod.mjs`.
- Loop records: every `dod.mjs` run appends a `DodRun` record, and `scripts/test-run.mjs` (the loop's red and green runs of one test) a `TestRun` record, to the agent log buffer (`scripts/loop-record.mjs`). The next commit folds them in with the work, so a loop's iterations are the tools' own record (`.agent-log/README.md`).
- `scripts/pr-evidence.mjs` and the `pr-evidence` CI job: check the records a branch carries against its head commit. The gates are: the reviewer's last verdict is APPROVE on these files; a green dod run covers this code; the specs agree with their tests; each criterion of a new spec went red, then green; significant work adds an autonomy-log row; an import of a third-party library the code does not use yet comes with a recorded docs lookup (context7, or the Angular docs for `@angular/*`). The job writes a report of the loop, the review rounds, the sessions and modes, and the proposals that never ran to its summary. Run it before pushing: `node scripts/pr-evidence.mjs origin/main HEAD`.
- `docs/specs/TEMPLATE.md`: one-screen spec for features that change the schema, an API and a page together. Each acceptance criterion names its test, and text in "double quotes" is exact copy. `scripts/check-specs.mjs` checks in CI that each named test exists and holds the quoted text, and that the status is approved. It also checks that a new spec is committed before the code. A spec that drifts from the code therefore fails the build, as the reorder-level spec did in [#58](https://github.com/volodya4u/InventoryManagement/pull/58).
- Project Factory: the spec-and-evidence gates from the onboarding (`docs/adr/0001`–`0003`). Requirements live in `docs/requirements.md` (ids `FR-n`, `NFR-n`; `OQ-n` are open questions for the owner, not defects) and the shipped behavior in the baseline specs under `openspec/specs/`. A feature that changes the schema, an API and a page together is specified in `docs/specs/<feature>.md`; a smaller change or a test-hardening slice goes under `openspec/changes/<slice>/`. A test that proves a requirement carries a `// @trace FR-n` comment, and a requirement that cannot have a test needs an open waiver in `docs/qa/waivers/` with a disposition in `retro/corrections/`. The `.githooks/` pre-commit hook (activate with `git config core.hooksPath .githooks`) refreshes the traceability reports and refuses secrets and open corrections; the `Factory gates` workflow (`.github/workflows/factory-gates.yml`) fails a pull request on a stale report or broken chain, a requirement with no tagged test or waiver, an open correction, and drift from the integrity lock (`factory-lock.json`) on the gate scripts and hooks, which only a `Refs: PD-n` commit or a re-seal changes. `AGENTS.md` has the rules agents follow.
- `evals/`: behaviour checks for the harness itself — six injected-defect reviews for the `reviewer`, three scenario cases that check an agent applies the "Project Factory" rules of `AGENTS.md`, and two cases per skill (`claude plugin eval`, see `evals/README.md`). A local gate run when `reviewer.md`, a skill, `AGENTS.md` or the model changes; CI only checks the suite is present and well-formed (`scripts/check-evals.mjs`, via `node --test`).
- `.claude/agents/reviewer.md`: read-only reviewer subagent with a fresh context (maker ≠ checker). `scripts/reviewer-bash-guard.mjs`, a `PreToolUse` hook in `.claude/settings.json` that acts only inside that subagent, limits its shell to `git diff`, `git log`, `git show` and `git status`. Dependabot updates that the `dependabot-auto-merge` CI job merges skip the reviewer; the ones it leaves open get a review before a human merges them. `log-action.mjs` records the reviewer's own verdict from the report it hands back: the verdict, the blocking count, the first findings, and the fingerprint of the files it saw. `scripts/check-review.mjs`, run locally and in the `pr-evidence` job, requires the last verdict to be APPROVE on the files being merged. A hand-written line naming the reviewer ([#52](https://github.com/volodya4u/InventoryManagement/pull/52)) no longer passes. Dependabot PRs skip it.
- `.github/pull_request_template.md`: every pull request description carries the `dod.mjs` evidence table and the reviewer's verdict; `.github/workflows/pr-description.yml` (`scripts/check-pr-description.mjs`) fails a PR whose Evidence or Reviewer verdict section is missing or empty, or whose final verdict is not APPROVE. Dependabot PRs skip the check.
- `.mcp.json`: documentation servers for agents, so they look up the library versions Dependabot keeps updating instead of relying on model memory. `context7` covers Spring Boot and other libraries; `angular-cli` (`ng mcp --read-only`) searches the Angular documentation for the version installed in `frontend/`. When a branch imports a library the code does not use yet, the `pr-evidence` **Docs lookup** gate requires one of these lookups in its agent log.

Run from the project root:

```powershell
node scripts/hooks-selftest.mjs        # verify the hooks without an agent
node scripts/agent-log-summary.mjs     # summarize what the agent did
```

Check the active hooks with `/hooks` in Claude Code; restart Claude Code if they are missing after a change to `.claude/settings.json`.

To use the MCP servers:

1. Get a free Context7 API key at https://context7.com/dashboard and store it in your user environment, then open a new terminal. Never commit the key; `.mcp.json` only references the variable.

   ```powershell
   setx CONTEXT7_API_KEY "<your-key>"
   ```

2. Install the frontend dependencies once (`mvn package`, or `pnpm install` in `frontend`); the `angular-cli` server runs from `frontend/node_modules`.
3. Start Claude Code in the project root, trust the folder and approve the project servers, then check `/mcp`.

Tools from the JetBrains IDE MCP server (`idea`) always ask for permission in this project, even after "always allow": its file and terminal tools work outside the `protect-env` hook and the `.env` deny rules.

In Claude Code cloud sessions, allow `mcp.context7.com`, `*.algolia.net` (Angular documentation search) and `angular.dev` (full text of the top documentation result) in the environment's network access settings and add `CONTEXT7_API_KEY` as an environment variable. The `SessionStart` hook (`scripts/session-start.mjs`, cloud only) installs the pinned Node, pnpm and `frontend/node_modules`, compiles the backend to fetch the Maven dependencies, and puts the pinned Node first on `PATH`, so tests, Prettier and the `angular-cli` server work in a fresh container.

## License

This project's own work is under the [MIT License](LICENSE). Parts of the agent harness, the Factory gates, the
OpenSpec workflows and the Angular workspace files come from other MIT-licensed projects;
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) lists those files with their authors' notices.
