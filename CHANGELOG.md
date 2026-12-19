# Changelog

Notable changes to this project, in the [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format.

## [Unreleased]

Nothing has been released yet, so this section describes everything built since the first commit. The
[acceptance report](docs/qa/mvp-acceptance-report.md) lists what is still missing.

### Added

- Sign-in for a single administrator, with password change and automatic sign-out after inactivity.
- Catalogs of raw materials and finished products, with pictures.
- Raw material receipts valued at a weighted-average cost, and a low-stock flag.
- Product recipes, production that uses up raw materials, and prices set by markup.
- Write-offs and stock adjustments for raw materials and products.
- Sales, returns and cancellations that update stock and keep the original prices and costs.
- Stock movement history with filters.
- A monthly sales report with CSV export.
- An overview page with stock and sales counts.
- A process that records the work of coding agents and checks it in CI, described in the [README](README.md).
- Linters for the frontend (ESLint) and the backend (Error Prone), run by the Definition of done and CI, with every
  warning treated as an error. See [ADR-0014](docs/adr/0014-lint-frontend-and-backend.md).
- Recording of Codex's work and reviews for the same checks, described in [docs/codex.md](docs/codex.md). It has been
  tried live in the Windows desktop app, and two pull requests made with Codex have passed the evidence checks in CI.
- The MIT license, third-party notices, and guides for contributing and reporting security problems.
- License texts inside the executable JAR, in `META-INF/licenses/`: the application's own, and those of the libraries that do not
  hold one.

[Unreleased]: https://github.com/volodya4u/InventoryManagement/commits/main
