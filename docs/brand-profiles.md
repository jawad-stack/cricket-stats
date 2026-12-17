# Brand & Social Profile Kit — Cricket Insights Studio

Consistent entity metadata across platforms (Phase 5.3) to reinforce Knowledge Graph identity and `sameAs` links in `src/lib/site.ts`.

## Canonical Brand Details
- **Name:** Cricket Insights Studio
- **Canonical URL:** Configured in `NEXT_PUBLIC_SITE_URL` (currently `https://tactical-stats-engine.vercel.app`)
- **Logo / Icon URL:** `/icon` (512×512 PNG) and `/apple-icon` (180×180 PNG)
- **Open Graph Card:** `/opengraph-image` (1200×630 PNG)
- **Data Credit:** Cricsheet (`https://cricsheet.org`), coverage through `2026-05-31` (`1,600` matches / `379,531` deliveries across IPL & PSL)

## 50-Word Description
Cricket Insights Studio delivers fast, verifiable IPL and PSL cricket analytics from Cricsheet ball-by-ball records. Compare batter-vs-bowler matchups, pace vs spin splits, Powerplay/Middle/Death over breakdowns, and qualified leaderboards with standard T20 scoring rules and zero AI-generated arithmetic.

## 150-Word Description
Cricket Insights Studio is an independent cricket analytics platform covering 1,600 Indian Premier League (IPL) and Pakistan Super League (PSL) matches (379,531 ball-by-ball deliveries from Cricsheet up to May 2026). Ask natural-language questions or browse thousands of permanent stat pages covering player vs bowler head-to-heads, left- vs right-arm pace and spin matchups, phase splits (Powerplay 1–6, Middle 7–15, Death 16–20), and qualified league leaderboards.

Unlike general chatbots that guess cricket numbers, Cricket Insights Studio computes every strike rate, average, economy, boundary rate, and dot-ball percentage directly inside PostgreSQL under strict T20 scorecard rules: wides are excluded from balls faced, no-balls count for batters only, and run-outs never inflate bowler wickets. Every small-sample matchup under 30 balls carries an automated guardrail warning.

## Human Checklist
- [ ] Create X/Twitter account posting daily matchup cards linking to `/{league}/matchups/{pair}`
- [ ] Create LinkedIn page and Product Hunt listing linking back to homepage
- [ ] Share useful data stories (`/insights/...`) cleanly in cricket analytics communities (e.g., Reddit r/Cricket)
- [ ] Update `site.sameAs` in `src/lib/site.ts` with all created profile URLs
