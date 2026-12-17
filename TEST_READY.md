# E2E Test Suite Readiness (`TEST_READY.md`)

**Status**: READY FOR EXECUTION (Final Milestone Phase 1)  
**Suite Scope**: Requirement-driven, opaque-box E2E suite covering Features **F1–F8** across **Tiers 1–4** (**112 total tests**).  
**Type Safety**: `.\node_modules\.bin\tsc.cmd --noEmit` verified **0 errors** in `tests/e2e/` under `tsconfig.json` (`strict: true`).

---

## 1. Prerequisites Before Execution
Ensure M1, M2, and M3 are complete, then run:
```powershell
npm.cmd run ingest:seed
npm.cmd run build
```
*(Note: `.next/BUILD_ID` must exist so `run-e2e.ts` can auto-launch `next start` for both the primary server—if `--base-url` is omitted—and isolated Cricsheet/Uninitialized/503 temp-DB checks.)*

---

## 2. Exact Runner Commands

### Single-Command Full Suite (Auto-launches `next start` on ephemeral port)
```powershell
.\node_modules\.bin\tsx.cmd tests/e2e/run-e2e.ts --tier=all
```

### Target an Already-Running Server (`--base-url`)
```powershell
.\node_modules\.bin\tsx.cmd tests/e2e/run-e2e.ts --tier=all --base-url=http://127.0.0.1:3000
```

### Run Individual Tiers or Filtered Subsets
```powershell
.\node_modules\.bin\tsx.cmd tests/e2e/run-e2e.ts --tier=1
.\node_modules\.bin\tsx.cmd tests/e2e/run-e2e.ts --tier=2
.\node_modules\.bin\tsx.cmd tests/e2e/run-e2e.ts --tier=3
.\node_modules\.bin\tsx.cmd tests/e2e/run-e2e.ts --tier=4
.\node_modules\.bin\tsx.cmd tests/e2e/run-e2e.ts --tier=all --filter=F8 --json-report=tests/e2e-report.json
```

---

## 3. Coverage Matrix & Exact Test Counts (Threshold Verification)

| Tier | Description | Threshold | Implemented Count | Status |
|---|---|---|---|---|
| **Tier 1** | Feature Coverage (`F1`–`F8`) | >= 5/feature (>= 40 total) | **48** (6 per feature × 8) | Meets & exceeds threshold |
| **Tier 2** | Boundary & Corner Cases (`F1`–`F8`) | >= 5/feature (>= 40 total) | **48** (6 per feature × 8) | Meets & exceeds threshold |
| **Tier 3** | Cross-Feature Pairwise Combinations | >= 8 | **10** | Meets & exceeds threshold |
| **Tier 4** | Real-World Application Scenarios | >= 5 | **6** | Meets & exceeds threshold |
| **Total** | **Full Opaque-Box E2E Suite** | **>= 93** | **112** | **112 tests ready** |

### Per-Feature Breakdown (Tiers 1 & 2)

| Feature | Description | Tier 1 | Tier 2 | Combined |
|---|---|---|---|---|
| **F1** | Embedded SQLite Database Layer | 6 | 6 | 12 |
| **F2** | Cricsheet Ingestion & Seed CLI | 6 | 6 | 12 |
| **F3** | Cricket Domain Scoring Rules | 6 | 6 | 12 |
| **F4** | Parameterized Aggregations & Zero-Division Guards | 6 | 6 | 12 |
| **F5** | Player Alias & Fuzzy Resolution | 6 | 6 | 12 |
| **F6** | Guardrailed LangGraph Pipeline & Fallback | 6 | 6 | 12 |
| **F7** | Auditability API Endpoints (`/api/health`, `/api/analyze`) | 6 | 6 | 12 |
| **F8** | Dark-Mode Analytics Dashboard UI (CDP Headless Chrome/Edge) | 6 | 6 | 12 |
| **CROSS** | Cross-Feature Pairwise (Tier 3) + End-to-End Scenarios (Tier 4) | — | — | 16 (10 + 6) |

---

## 4. Test Files Inventory
- `tests/e2e/run-e2e.ts` — CLI runner (`--tier`, `--base-url`, `--filter`, `--json-report`)
- `tests/e2e/types.ts` — Harness interfaces + type-only contracts from `src/types/cricket.ts`
- `tests/e2e/helpers/env.ts` — Ephemeral ports, temp workspaces, CLI runner, `next start` lifecycle
- `tests/e2e/helpers/http.ts` — `GET /api/health`, `POST /api/analyze`, HTML fetch, 4-step trace assertions
- `tests/e2e/helpers/cdp.ts` — Headless Chrome/Edge CDP WebSocket driver with console/exception listeners
- `tests/e2e/helpers/fixtures.ts` — Synthetic Cricsheet JSON match builders (6 non-bowler dismissals, wides/no-balls/legbyes, `non_boundary`, zero-legal-balls, `IT20`/`ODM`/`MDM`)
- `tests/e2e/suites/tier1-features.ts` — 48 Tier 1 tests
- `tests/e2e/suites/tier2-boundary.ts` — 48 Tier 2 tests
- `tests/e2e/suites/tier3-pairwise.ts` — 10 Tier 3 tests
- `tests/e2e/suites/tier4-scenarios.ts` — 6 Tier 4 tests
