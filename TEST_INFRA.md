# E2E Test Infrastructure (`TEST_INFRA.md`)

## 1. Host Environment & Toolchain
- **Operating System**: Windows (PowerShell execution policy blocks `.ps1` shims; always invoke `npm.cmd`, `npx.cmd`, or direct `.\node_modules\.bin\*.cmd` executables).
- **Node.js**: `v26.1.0` — provides native `fetch`, global `WebSocket`, `node:sqlite` (`DatabaseSync`), `node:assert/strict`, `node:child_process`, `node:net`, `node:fs`, `node:os`, `node:path`.
- **TypeScript & Runner**: `typescript` (`5.8.2`, `strict: true`) + `tsx` (`.\node_modules\.bin\tsx.cmd`).
- **Next.js Server**: `.\node_modules\.bin\next.cmd` (`v15.5.29` / `^15.2.3`).
- **LLM Mode**: `.env` is absent on disk; `run-e2e.ts` unsets `GOOGLE_API_KEY` for isolated child processes so LangGraph executes in deterministic fallback mode (`llmMode: "deterministic-fallback"`) with zero external network flakiness or LLM math.

## 2. Headless Browser Automation (Zero-Dependency CDP)
- **Playwright/Puppeteer**: Not installed in `package.json`.
- **Browser Binaries Discovered**:
  1. Primary: `C:\Program Files\Google\Chrome\Application\chrome.exe`
  2. Fallback: `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`
- **Driver (`tests/e2e/helpers/cdp.ts`)**:
  - Launches `--headless=new --disable-gpu --remote-debugging-port=<ephemeral> --user-data-dir=<os.tmpdir()>` with a 1440×900 viewport.
  - Connects via `GET http://127.0.0.1:<port>/json/list` + native Node `WebSocket`.
  - Enables `Page`, `Runtime`, `Log`, and `DOM` CDP domains.
  - Captures `Runtime.consoleAPICalled` (`type === "error"`), `Runtime.exceptionThrown`, and `Log.entryAdded` (`level === "error"`) to assert zero runtime/console errors on every UI test.
  - Drives React 19 controlled `<input>` elements via native `HTMLInputElement.prototype` value setter + bubbling `input`/`change` events.

## 3. Server Lifecycle & Data Isolation
- **Primary Target**:
  - If `--base-url=http://127.0.0.1:<port>` is passed, `tests/e2e/run-e2e.ts` targets the running server directly after a `GET /api/health` preflight check.
  - If `--base-url` is omitted, `run-e2e.ts` automatically spawns `.\node_modules\.bin\next.cmd start -H 127.0.0.1 -p <ephemeralPort>` against the workspace database (`data/tactical-stats.db`) and tears down the process tree in `finally`.
- **Isolated Temp SQLite & Cricsheet Workspaces (`tests/e2e/helpers/env.ts`, `fixtures.ts`)**:
  - Every test that runs CLI ingestion (`--seed-sample` or Cricsheet JSON ingestion), tests `Uninitialized` provenance, or tests `503` disconnected health creates a unique directory in `os.tmpdir()` and sets `SQLITE_DB_PATH=<tmpDir>/test-tactical-stats.db`.
  - Cricsheet JSON fixture tests copy `data/bowler-metadata.json` and write synthetic Cricsheet JSON files into `<tmpDir>/data/cricsheet/` and invoke `tsx --tsconfig <projectRoot>/tsconfig.json <projectRoot>/scripts/ingest-cricsheet.ts` with `cwd: tmpDir`.
  - Workspace `data/tactical-stats.db` and `data/cricsheet/` are **never modified or overwritten** by the E2E suite.

## 4. Opaque-Box Boundaries
- **Allowed Public Interfaces**:
  - CLI: `scripts/ingest-cricsheet.ts` (`--seed-sample` and Cricsheet JSON mode) with `SQLITE_DB_PATH`
  - HTTP API: `GET /api/health`, `POST /api/analyze`, `GET /`
  - Browser UI: Rendered DOM, interactive controls, Recharts SVG, and `QueryTraceDrawer` JSON via CDP
- **Forbidden Imports**:
  - `tests/e2e/` NEVER imports from `src/lib/*`, `src/agent/*`, `src/app/*`, or `scripts/*`.
  - Only `import type` contracts from `src/types/cricket.ts` are referenced in `tests/e2e/types.ts`.

## 5. Directory Structure
```text
tests/e2e/
├── run-e2e.ts               # Single-command CLI runner (--tier, --base-url, --filter, --json-report)
├── types.ts                 # Test harness types + type-only API contract re-exports
├── helpers/
│   ├── env.ts               # Ephemeral ports, temp dirs, CLI runner, next start lifecycle
│   ├── http.ts              # Typed GET /api/health, POST /api/analyze, HTML fetch, trace assertions
│   ├── cdp.ts               # Zero-dependency Chrome/Edge CDP driver via Node fetch + WebSocket
│   └── fixtures.ts          # Synthetic Cricsheet JSON match generators
└── suites/
    ├── tier1-features.ts    # Tier 1: Feature Coverage (48 tests; 6 per feature F1–F8)
    ├── tier2-boundary.ts    # Tier 2: Boundary & Corner Cases (48 tests; 6 per feature F1–F8)
    ├── tier3-pairwise.ts    # Tier 3: Cross-Feature Pairwise Combinations (10 tests)
    └── tier4-scenarios.ts   # Tier 4: Real-World Application Scenarios (6 tests)
```
