# SEO & GEO Implementation Changelog

All changes implementing the SEO, GEO, search reliability, trust, and programmatic stats architecture for **Cricket Insights Studio**.

---

## Phase 1 — Outage Fix, API Hardening, Gemini Diagnostics & Non-Blocking Health (`fix/analyze-payload`)

- **1.1 Explicit-argument search submission & accessible form (`src/components/QueryBar.tsx`, `src/app/page.tsx`)**
  - Replaced implicit state reads with `submitText(text)` / `handleAnalyze(questionText)` so form submit, `Enter`, discovery cards, and every preset chip always send the clicked/submitted `{ query }` string.
  - Added `<form role="search">`, `<label htmlFor="ask-input" className="sr-only">`, `16px` input font (`text-base`), `min-h-11` (`44px`) touch targets across input/submit/clear/presets, accessible `<ul>/<li>/<button>` preset list, `role="alert"` client validation (`< 3` chars), `aria-live="polite"` results container, and `/?q=` shareable URL sync (`history.replaceState` + initial mount restore).
- **1.2 API payload compatibility & rate limiting (`src/app/api/analyze/route.ts`)**
  - Accepted legacy request keys (`query ?? question ?? q`), tightened Zod bounds (`3–300` chars), added friendly `error: "invalid_query"` / `message` JSON errors (`400`), added sliding-window per-IP rate limiting (`30` requests / `60s`, `429`), and added `X-Robots-Tag: noindex, nofollow`.
- **1.3 Playwright E2E regression suite (`playwright.config.ts`, `e2e/search.spec.ts`, `.github/workflows/ci.yml`)**
  - Added Playwright tests covering all 6 IPL/PSL preset buttons, typed query + `Enter` URL sync, and client validation (`< 3` chars).
- **1.4 Gemini fallback diagnostics & budget fix (`src/types/cricket.ts`, `src/agent/state.ts`, `src/agent/graph.ts`)**
  - Supported both `GEMINI_API_KEY` and `GOOGLE_API_KEY`, added one-time `[gemini]` key/model startup logging, recorded `queryTrace.fallbackReason` (`missing_key | timeout | quota | model_not_found | parse_error | deterministic_fastpath | out_of_scope_guardrail`), and expanded brief synthesis budget to avoid cold-start `1300ms` cutoffs.
- **1.5 Non-blocking health check (`src/app/page.tsx`, `src/app/api/health/route.ts`)**
  - Baked dataset stats (`1,600 Matches • 379,531 Balls • IPL & PSL`) into initial render without calling `/api/health`, deferred optional background refresh to `requestIdleCallback`, and simplified `/api/health` to `SELECT 1` (`2s` timeout) + cached metadata + `gemini` flag with `Cache-Control: public, max-age=30, s-maxage=30`.
- **1.6 Connection pool `search_path` safeguard (`src/lib/db.ts`, `scripts/test-engine.ts`)**
  - Added `current_schema()` / `to_regclass` check in `ensureSchema` to self-heal PgBouncer sessions missing `public` and reset `search_path` in isolated test teardown.
