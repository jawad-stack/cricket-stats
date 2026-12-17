# Project: Natural-Language Cricket Tactical Stats Engine

## Architecture
Full-stack Next.js (App Router, TypeScript `strict: true`) tactical cricket analytics application backed by an embedded zero-external-server SQLite database (`node:sqlite` `DatabaseSync`), deterministic parameterized SQL aggregations, a guardrailed LangGraph (`@langchain/langgraph`) 4-stage pipeline with optional Google Gemini (`@langchain/google-genai`) synthesis (zero LLM math) and full deterministic fallback, Zod-validated API routes, and a dark-mode Tailwind CSS + Recharts analytics dashboard.

Data flow:
1. **Ingestion (`scripts/ingest-cricsheet.ts`)**: Reads either Cricsheet match JSONs from `data/cricsheet/` (`Cricsheet Match Data`) or built-in sample scenarios (`--seed-sample` → `Sample Seed Dataset`), enriches bowler arm/style from `data/bowler-metadata.json`, applies cricket scoring flags (`is_batter_ball`, `is_bowler_ball`, `runs_bowler`, `is_bowler_wicket`), and writes `deliveries` + `metadata` into SQLite (`data/tactical-stats.db` by default, or `SQLITE_DB_PATH`).
2. **LangGraph Pipeline (`src/agent/graph.ts`, `src/agent/tools.ts`, `src/agent/state.ts`)**:
   `classify_intent` → (if `out_of_scope` → `early_exit`) → `resolve_entities` (`src/lib/players.ts`) → (if `entity_not_found` → `early_exit`) → `execute_aggregation` (`src/lib/aggregations.ts`) → `synthesize_brief` → `END`.
3. **API & UI (`src/app/api/*`, `src/app/page.tsx`, `src/components/*`)**:
   `GET /api/health` pings SQLite and returns dataset provenance; `POST /api/analyze` validates `{ query }` via Zod, invokes `runTacticalQuery`, and returns `AnalyzeResponse` including `queryTrace` (`resolvedEntities`, `toolName`, `matchFilter`, `latencyMs`, `rawMetrics`, 4 `steps`, `llmMode`); the client dashboard renders preset chips, 4-step latency stepper, mode-aware KPI cards, Recharts phase breakdown chart, small-sample (`< 30` balls) warning, and expandable `QueryTraceDrawer`.

## Feature Inventory
Every feature from the Phase 0 Survey must appear here with its assigned milestone.

| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| F1 | Embedded SQLite Database Layer | Built-in `node:sqlite` (`DatabaseSync`) singleton, WAL + `busy_timeout`, `deliveries` & `metadata` schema, 5 indexes, `getDb`, `closeDb`, `pingDb`, `getDbConfig`, `getDatasetMetadata`, `ensureSchema`, `ensureIndexes`, exported `Db` type | M1 | Survey 1 |
| F2 | Cricsheet Ingestion & Seed CLI | `scripts/ingest-cricsheet.ts` supporting `--seed-sample` (`Sample Seed Dataset`, 175 deliveries/12 matches) & `data/cricsheet/*.json` (`Cricsheet Match Data`), `data/bowler-metadata.json` exact + initial-surname lookup, transactional SQLite writes | M1 | Survey 1 |
| F3 | Cricket Domain Scoring Rules | Wides (`is_batter_ball=0`, `is_bowler_ball=0`, bowler charged), No-balls (`is_batter_ball=1`, `is_bowler_ball=0`, bowler charged excl. byes/legbyes), 6 non-bowler dismissal kinds (`run out`, `retired hurt`, `obstructing the field`, `retired out`, `timed out`, `handled the ball`) recorded in `player_dismissed` with `is_bowler_wicket=0` | M1 (ingestion/agg), M2 (test coverage) | Survey 1, 2 |
| F4 | Parameterized Aggregations & Zero-Division Guards | `aggregateBatterProfile`, `aggregateMatchup`, `aggregateBowlerProfile` via bound `?` SQLite queries, `REAL` arithmetic, zero-division guards (`0` rates / `null` averages / empty-set check), `phaseBreakdown`, `isSmallSample` (`< 30` balls), plain `matchFilter` | M1 | Survey 1, 2 |
| F5 | Player Alias & Fuzzy Resolution | `getCanonicalPlayers` (60s cache + `ingestedAt`/dataset invalidation) & `resolvePlayerName` (exact, `COMMON_ALIASES`, multi-token, initial+surname, Levenshtein `>= 0.78`) | M1 | Survey 1, 2 |
| F6 | Guardrailed LangGraph Pipeline & Fallback | 4-stage `StateGraph` (`classify_intent` → `resolve_entities` → `execute_aggregation` → `synthesize_brief`) + `early_exit`, Zod-validated tools, zero LLM math, deterministic fallback without `GOOGLE_API_KEY`, pre-LLM injection guardrail, regex escaping, lowercase alias/unknown-player handling, SQLite trace labels | M2 | Survey 2 |
| F7 | Auditability API Endpoints | `POST /api/analyze` (Zod `2..500` chars, `AnalyzeResponse` with full `queryTrace`) and `GET /api/health` (`force-dynamic`, live SQLite ping + `HealthResponse` with `deliveryCount`, `matchCount`, `datasetSource`) | M2 | Survey 2, 3 |
| F8 | Dark-Mode Analytics Dashboard UI | `layout.tsx`, `globals.css`, `page.tsx`, `QueryBar` (+ 4 preset chips), `PipelineStepper` (4 steps + latencies), `TacticalBrief` (`< 30` balls warning, guardrail styling), `StatsDashboard` (5 KPI cards + Recharts dual-axis phase `BarChart`), `QueryTraceDrawer`; updated from MongoDB to SQLite copy | M3 | Survey 3 |
| F9 | Engine Test Suite & Build Config | `package.json` (remove `mongodb`), `next.config.ts`, `.env.example`, `scripts/test-engine.ts` running against isolated `:memory:` SQLite verifying parser, bowler metadata, all 6 non-bowler dismissals, math/zero-div guards, aliases/fuzzy, early exits, and end-to-end LangGraph | M1 (config), M2 (`test-engine.ts`) | Survey 1, 2 |
| F10 | Opaque-Box E2E Suite & Live Smoke Verification | Independent 4-tier E2E suite (`tests/e2e/`, `TEST_INFRA.md`, `TEST_READY.md`), full acceptance execution (`typecheck`, `build`, `ingest:seed`, `test:engine`, live `next start` `/api/health`, `/api/analyze`, headless browser CDP console/runtime check of `/`), plus Tier 5 adversarial hardening | E2E Track (creation), M4 (execution + Tier 5) | Survey 3, Request |

## Milestones

| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Embedded SQLite Database & Ingestion | Migrate `src/lib/db.ts`, `src/lib/players.ts`, `src/lib/aggregations.ts`, `scripts/ingest-cricsheet.ts`, `package.json`, `next.config.ts`, `.env.example` to built-in `node:sqlite` (`DatabaseSync`) | none | DONE (`data/tactical-stats.db` seeded: 175 deliveries/12 matches) |
| M2 | LangGraph Guardrails, API Routes & Engine Tests | Update `src/agent/tools.ts`, `src/agent/graph.ts`, `src/app/api/health/route.ts`, `src/app/api/analyze/route.ts`, `scripts/test-engine.ts` for SQLite `Db`, hardened guardrails, and full `:memory:` engine tests | M1 | DONE (`typecheck`, `test:engine`, `build` exit 0) |
| M3 | Dark-Mode Analytics Dashboard UI Alignment | Update MongoDB branding/copy in `src/app/layout.tsx`, `src/app/page.tsx`, `src/components/StatsDashboard.tsx`, `src/components/QueryTraceDrawer.tsx`; verify R3 component contracts | M1 | DONE (UI copy aligned, zero TS errors in UI) |
| E2E | E2E Testing Track (Tiers 1–4) | Create requirement-driven opaque-box test suite under `tests/e2e/` covering F1–F8 across Tiers 1–4, publish `TEST_INFRA.md` and `TEST_READY.md` | none | DONE (`TEST_READY.md` published: 112 tests across Tiers 1–4) |
| M4 | Final Milestone: E2E Pass & Adversarial Hardening | Phase 1: run 100% of E2E Tiers 1–4 + all Acceptance Criteria (`typecheck`, `build`, `ingest:seed`, `test:engine`, live API + headless browser `/` smoke). Phase 2: Tier 5 adversarial white-box coverage hardening | M1, M2, M3, E2E (`TEST_READY.md`) | IN_PROGRESS |

## Interface Contracts

### `src/types/cricket.ts` (Preserved Shared Contracts)
- `DeliveryDocument`, `DatasetMetadata` (`source: "Sample Seed Dataset" | "Cricsheet Match Data" | "Uninitialized"`), `PhaseBreakdownRow`, `AggregationSummary`, `AggregationResult`, `TraceStep`, `QueryTrace`, `AnalyzeResponse`, `HealthResponse`.
- **Invariant**: `AggregationResult.matchFilter` and `QueryTrace.matchFilter` remain a plain inspectable key-value filter object (e.g. `{ batter: "Babar Azam", bowler_arm: "left", bowler_style: "pace" }`) matching `QueryTraceDrawer` and `test-engine.ts`.

### `src/lib/db.ts` ↔ Consumers (`players.ts`, `aggregations.ts`, `tools.ts`, `graph.ts`, `api/health`, `scripts/*`)
- `export type Db = DatabaseSync;` (from `"node:sqlite"`).
- `getDbConfig(): { dbPath: string; dbName: string }` (defaults to `process.env.SQLITE_DB_PATH || path.resolve(process.cwd(), "data", "tactical-stats.db")`).
- `getDb(customPath?: string): Promise<Db>` (opens/initializes singleton `DatabaseSync`, sets `WAL`, `NORMAL`, `busy_timeout = 5000`, calls `ensureSchema(db)`).
- `ensureSchema(db: Db): void` & `ensureIndexes(db: Db): void` (creates `deliveries`, `metadata` tables and 5 indexes idempotently).
- `pingDb(db?: Db): Promise<boolean>` (runs `SELECT 1`).
- `closeDb(): Promise<void>` (closes cached connection cleanly).
- `getDatasetMetadata(db?: Db): Promise<DatasetMetadata>` (returns persisted metadata row or `Uninitialized` default; checks actual `deliveries` count if needed).

### `src/lib/players.ts` ↔ `src/agent/graph.ts`
- `getCanonicalPlayers(db?: Db, forceRefresh?: boolean): Promise<PlayerPool>`
- `resolvePlayerName(rawQuery: string, role: "batter" | "bowler" | "any", db?: Db): Promise<PlayerResolution>`
- `invalidatePlayerCache(): void`

### `src/lib/aggregations.ts` ↔ `src/agent/tools.ts`
- `aggregateBatterProfile(params: { batter: string; bowlerArm?: BowlerArm; bowlerStyle?: BowlerStyle; phase?: MatchPhase; format?: MatchFormat; venue?: string }, db?: Db): Promise<AggregationResult>`
- `aggregateMatchup(params: { batter: string; bowler: string; phase?: MatchPhase; format?: MatchFormat }, db?: Db): Promise<AggregationResult>`
- `aggregateBowlerProfile(params: { bowler: string; phase?: MatchPhase; format?: MatchFormat; venue?: string }, db?: Db): Promise<AggregationResult>`

### `src/agent/graph.ts` ↔ `src/app/api/analyze/route.ts` & `scripts/test-engine.ts`
- `runTacticalQuery(query: string, db?: Db): Promise<AnalyzeResponse>`
- Always returns 4 `TraceStep` items in `queryTrace.steps` (`classify_intent`, `resolve_entities`, `execute_aggregation`, `synthesize_brief`).

### `GET /api/health` & `POST /api/analyze` ↔ Frontend (`src/app/page.tsx`) & E2E Tests
- `GET /api/health`: `200` with `HealthResponse` (`status: "connected"`, `deliveryCount`, `matchCount`, `datasetSource`, `formats`, `ingestedAt`) or `503` (`status: "disconnected"`).
- `POST /api/analyze`: Zod validates `{ query: string (trim, min 2, max 500) }`; `400` on invalid payload, `200` on graph completion (`success`, `no_data`, `out_of_scope`, `entity_not_found`), `500` on unhandled error.

## Code Layout & Exclusive File Ownership
- `package.json`, `next.config.ts`, `.env.example` — **M1**
- `data/bowler-metadata.json`, `data/cricsheet/` — Read-only input data (`data/tactical-stats.db` written by `ingest:seed`)
- `src/types/cricket.ts` — Shared immutable contract (read-only unless contract extension required)
- `src/lib/db.ts`, `src/lib/players.ts`, `src/lib/aggregations.ts` — **M1**
- `scripts/ingest-cricsheet.ts` — **M1**
- `src/agent/state.ts`, `src/agent/tools.ts`, `src/agent/graph.ts` — **M2**
- `src/app/api/health/route.ts`, `src/app/api/analyze/route.ts` — **M2**
- `scripts/test-engine.ts` — **M2**
- `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `src/components/*` — **M3**
- `tests/e2e/*`, `TEST_INFRA.md`, `TEST_READY.md` — **E2E Track** (never writes to `src/` or `scripts/`)
- `.agents/teamwork/` — Agent metadata only (never source/test/data files)
