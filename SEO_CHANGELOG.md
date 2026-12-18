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

---

## Phase 2 — Technical & Trust Foundation (`seo/phase-2-foundation`)

- **2.1 Centralized site metadata & league config (`src/lib/site.ts`)**
  - Added `site` configuration (`Cricket Insights Studio`, Cricsheet source link, data coverage through `2026-05-31`, `1,600` matches / `379,531` balls, indexability flags, and `ipl`/`psl` metadata).
- **2.2 Canonical domain routing & non-production noindex (`src/middleware.ts`)**
  - Configured Next.js middleware to 301-redirect `*.vercel.app` requests to `CANONICAL_HOST` when a custom production host is set, and emit `X-Robots-Tag: noindex, nofollow` on `/api/*` and non-canonical hosts.
- **2.3–2.5 Metadata, robots.txt, sitemaps, OG & icons (`src/app/layout.tsx`, `src/app/page.tsx`, `src/app/robots.ts`, `src/app/sitemap.xml/route.ts`, `src/app/sitemaps/[file]/route.ts`, `src/app/opengraph-image.tsx`, `src/app/icon.tsx`, `src/app/apple-icon.tsx`)**
  - Set `metadataBase`, title template, Open Graph / Twitter cards, optional Google/Bing verification tags, and per-request `noindex` for `/?q=` URLs in `page.tsx`.
  - Added `robots.txt` allowing public pages and pointing to `/sitemap.xml`, plus chunked sitemap index (`/sitemap.xml` → `/sitemaps/static.xml`).
  - Added dynamically rendered 1200×630 Open Graph card and 512px / 180px app icons.
- **2.6–2.8 Global navigation, JSON-LD & Cricsheet disclaimer (`src/components/SiteHeader.tsx`, `src/components/SiteFooter.tsx`, `src/components/JsonLd.tsx`, `src/lib/schema.ts`, `src/components/HomeStudio.tsx`)**
  - Added global header/footer with crawlable links to hubs, players, leaderboards, insights, and trust pages, plus visible Cricsheet attribution (`data up to 2026-05-31`) and independent non-affiliation notice (IPL/BCCI/PSL/PCB).
  - Embedded `WebSite`, `Organization`, and `WebApplication` JSON-LD on `/`, plus reusable `Dataset`, `BreadcrumbList`, `FAQPage`, and `Article` helpers.
  - Replaced `"official"` wording across UI components and copy.
- **2.9–2.10 Accessibility & Security Headers (`src/components/ThemeProvider.tsx`, `next.config.ts`)**
  - Upgraded theme switcher to `role="radiogroup"` / `role="radio"` with `>= 44px` touch targets and raised minimum UI text size to `12px` (`text-xs`).
  - Configured `poweredByHeader: false` and HTTP security headers (`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`).

---

## Phase 3 — Database Views & Programmatic ISR Stats Pages (`seo/phase-3-stats-pages`)

- **3.1–3.2 Additive PostgreSQL schema & player registry (`scripts/build-players.ts`)**
  - Created `players` table (`1,117` players, `476` curated verified full names, `791` qualifying profiles) with collision-safe hyphenated slugs, ball counts (`ipl_balls`, `psl_balls`, `total_balls`), Cricsheet registry IDs, and bowling style tags.
  - Created `mv_matchup_index` materialized view (`1,618` IPL and `274` PSL batter-vs-bowler pairs with ≥ 30 legal balls) plus composite indexes on `(competition, batter, bowler)`, `(competition, bowler, phase)`, and `(competition, batter, phase)`.
- **3.3–3.6 Programmatic ISR stats routes (`src/lib/public-stats.ts`, `src/lib/answers.ts`, `src/app/[league]/**`)**
  - Reused `@/lib/aggregations` (`aggregateMatchup`, `aggregateBatterProfile`, `aggregateBowlerProfile`, `aggregateLeaderboard`) as the single source of truth so programmatic pages match `/api/analyze` identically.
  - Launched ISR (`revalidate = 86400`) routes for `/[league]` hubs, `/[league]/players` A–Z directory, `/[league]/players/[slug]` profiles, `/[league]/players/[slug]/vs/[type]` bowling-style splits, `/[league]/matchups/[pair]` (with dynamic 1200×630 `opengraph-image.tsx`), and `/[league]/leaderboards/[type]` (+ optional `[season]`).
  - Added deterministic answer-first sentences, FAQPage & BreadcrumbList JSON-LD, Web Share / copy-link `ShareButton`, chunked XML sitemaps (`ipl-players`, `psl-players`, `ipl-matchups-0`, `psl-matchups-0`, `ipl-leaderboards`, `psl-leaderboards`), and `canonicalPath` bridging in `/api/analyze` + `HomeStudio`.

---

## Phase 4 — Trust Pages (`seo/phase-4-trust-pages`)

- **4.1–4.2 Methodology, About, Contact, Privacy & Insights shell (`src/app/methodology/page.tsx`, `src/app/about/page.tsx`, `src/app/contact/page.tsx`, `src/app/privacy/page.tsx`, `src/app/api/public/contact/route.ts`)**
  - Added `/methodology` detailing Cricsheet data attribution, match/delivery counts (`1,600` matches, `379,531` deliveries through `2026-05-31`), standard T20 wide/no-ball/run-out scoring rules, phases, sample guardrails, Zero LLM Math, and `Dataset` + `BreadcrumbList` JSON-LD.
  - Added `/about`, `/privacy` (including Gemini query processing disclosure), and `/contact` backed by a rate-limited Postgres `contact_submissions` API (`POST /api/public/contact`).

---

## Phase 5 — GEO & AI Citation Readiness (`seo/phase-5-geo`)

- **5.1 `llms.txt` (`src/app/llms.txt/route.ts`)**
  - Published plain-text `llms.txt` summarizing coverage (`1,600` matches / `379,531` deliveries), PostgreSQL computation guarantee, key hub/trust URLs, and programmatic URL templates.
- **5.2 Data stories & number check (`src/lib/insights.ts`, `src/app/insights/[slug]/page.tsx`, `src/app/api/admin/insights/draft/route.ts`)**
  - Published 3 SQL-backed data stories (`death-over-economy-ipl-leaders`, `psl-left-arm-pace-scoring-rates`, `ipl-powerplay-strike-rate-leaders`) using `aggregateLeaderboard`, linked player profiles, FAQ + `Article` + `BreadcrumbList` JSON-LD, and sitemap coverage.
  - Added admin draft endpoint with automated `verifyGeneratedNumbersInTable` number validation.
- **5.3–5.4 Brand profile copy & AI visibility tracker (`docs/brand-profiles.md`, `scripts/ai-visibility.ts`)**
  - Added 50- and 150-word descriptions and social checklist in `docs/brand-profiles.md`, plus `npm run check:ai-visibility` logging Gemini Google-Search-grounded mentions into `ai_visibility_checks`.

## Phase 6 — Road to 90+, Editorial Redesign, Cricket News Desk & Privacy Consent

- **Titles & OG Metadata (`src/lib/seo-title.ts`, `src/lib/og.tsx`, `src/lib/og-meta.ts`, `opengraph-image.tsx`):**
  - Implemented `fitTitle()` (`<= 60` char cap without brand duplication) and `shortName()` across all page routes.
  - Added per-route dynamic Satori `opengraph-image.tsx` endpoints for home, league hubs, player profiles, player vs bowling type, matchups, leaderboards, season leaderboards, and news/insight dispatches.
- **Entity Identity, Schema & Freshness (`src/lib/site.ts`, `src/lib/schema.ts`, `src/lib/freshness.ts`, `src/app/about/page.tsx`):**
  - Published `/about` (`>= 450` words) with `Jawad Iqbal` founder card (`Person` + `Organization` `@id` linking `#founder` across `Dataset` and `Article` schemas) and `plannedUpdateCadence`.
  - Added `data_imports` and `data_reports` Neon tables surfaced dynamically on `/methodology` ("Data updates" + "Verified corrections log") and via `/api/public/data-reports` + `DataReportForm` on `/contact`.
- **Materialized Views & Search Speed (`scripts/build-players.ts`, `src/lib/public-stats.ts`, `src/agent/graph.ts`, `src/app/api/analyze/route.ts`):**
  - Added `mv_batter_overall`, `mv_bowler_overall`, `mv_batter_phase`, and `mv_bowler_phase` materialized views for fast SQL leaderboards alongside `"Just outside the qualifying threshold"` near-miss rows.
  - Upgraded `/api/analyze` to support two-stage progressive `?phase=stats` + `?phase=summary` streaming so stats tables appear before AI summary synthesis, while guaranteeing `canonicalPath` links across matchups, player profiles, vs-bowling-type splits, and leaderboards.
- **Data-Driven Narrative Takeaways & Clean Copy (`src/lib/takeaways.ts`, `src/lib/leaderboards.ts`):**
  - Added deterministic Postgres-backed `Key takeaways` on matchup and player pages, Top-3 leaderboard narratives, title-cased `LEADERBOARD_LABELS`, and `"Spotted an error? Report it"` footer links.
- **Editorial Newsprint & Floodlight Theme + Bespoke Cricket Mark (`src/components/CricketMark.tsx`, `src/app/icon.tsx`, `src/app/apple-icon.tsx`, `globals.css`):**
  - Replaced generic dark SaaS styling with `Fraunces` editorial serif + `Plus Jakarta Sans` + `JetBrains Mono`, warm newsprint (`#FAF8F4`) light / floodlight slate (`#0D1210`) dark, pavilion green (`#0F4C3A`), leather crimson (`#9E2A2B`), and custom SVG cricket stumps & ball icon.
- **Cricket News & SQL Data Stories (`src/lib/insights.ts`, `src/app/insights/page.tsx`, `src/app/insights/[slug]/page.tsx`):**
  - Published **19** SQL-verified articles: **6** current Cricket News & Match Analysis dispatches (Mitchell Marsh PSL switch & BCCI ban, Matheesha Pathirana record MI buy, Vaibhav Suryavanshi vs ₹20Cr uncapped IPL debate, Harry Brook PSL offer & ECB NOC / IPL ban, Travis Head workload & PSL links, Marco Jansen IPL withdrawal & PSL interest) + **13** evergreen SQL ball-by-ball studies.
- **Privacy Policy & Cookie Consent (`src/app/privacy/page.tsx`, `src/components/CookieConsent.tsx`):**
  - Deployed first-visit cookie consent banner (`Accept all` / `Essential only`), persistent `Cookie settings` footer button, and full `/privacy` local storage transparency table.
- **Quality & Smoke Tooling (`scripts/verify-seo-quality.ts`, `scripts/seo-smoke.mjs`, `e2e/phase6-road90.spec.ts`):**
  - Added `npm run verify:seo`, `npm run seo:smoke`, and Phase 6 Playwright suite verifying MV parity, takeaway uniqueness, 6 hot cricket news pages, cookie preferences, and SEO smoke checks.
