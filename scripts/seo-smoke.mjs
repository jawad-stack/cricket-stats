#!/usr/bin/env node
/**
 * Comprehensive SEO, GEO, & Editorial Smoke Test Suite
 * Usage: node scripts/seo-smoke.mjs [BASE_URL]
 */

const base = (process.argv[2] || process.env.BASE_URL || "http://127.0.0.1:3100").replace(/\/$/, "");

const CORE_URLS = [
  "/",
  "/ipl",
  "/psl",
  "/ipl/players",
  "/psl/players",
  "/ipl/players/virat-kohli",
  "/psl/players/babar-azam",
  "/ipl/players/virat-kohli/vs/left-arm-pace",
  "/ipl/matchups/virat-kohli-vs-jasprit-bumrah",
  "/psl/matchups/babar-azam-vs-shaheen-shah-afridi",
  "/ipl/leaderboards",
  "/ipl/leaderboards/death-overs-economy",
  "/ipl/leaderboards/death-overs-economy/2024",
  "/psl/leaderboards/most-runs",
  "/insights",
  "/insights/mitchell-marsh-psl-switch-bcci-ban-t20-stats",
  "/insights/matheesha-pathirana-mumbai-indians-record-ipl-buy",
  "/insights/vaibhav-suryavanshi-vs-20-crore-uncapped-ipl-auction-debate",
  "/insights/harry-brook-psl-offer-ecb-noc-ban-breakdown",
  "/insights/travis-head-ipl-workload-exit-psl-interest-stats",
  "/insights/marco-jansen-ipl-withdrawal-psl-radar-allround-value",
  "/insights/death-over-economy-ipl-leaders",
  "/about",
  "/methodology",
  "/contact",
  "/privacy",
  "/robots.txt",
  "/sitemap.xml",
];

function decodeHtml(s) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&apos;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function visibleWordCount(html) {
  const withoutScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ");
  const mainMatch =
    withoutScripts.match(/<main[^>]*>([\s\S]*?)<\/main>/i)?.[1] ??
    withoutScripts.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1] ??
    withoutScripts;
  const text = decodeHtml(mainMatch.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
  return text ? text.split(" ").length : 0;
}

const failures = [];
let checkedCount = 0;

function fail(msg) {
  failures.push(msg);
  console.error(`  [FAIL] ${msg}`);
}

async function fetchTimed(path) {
  const t0 = Date.now();
  const res = await fetch(`${base}${path}`);
  const ms = Date.now() - t0;
  const text = await res.text();
  return { res, ms, text };
}

async function main() {
  console.log(`Running SEO/GEO smoke against ${base} ...`);
  // Warm database pool & SSR worker before timing core URLs
  await fetch(`${base}/api/health`).catch(() => {});
  await fetch(`${base}/`).catch(() => {});

  for (const path of CORE_URLS) {
    checkedCount++;
    const { res, ms, text } = await fetchTimed(path);
    if (res.status !== 200) {
      fail(`${path} returned status ${res.status}`);
      continue;
    }

    if (path.endsWith(".txt") || path.endsWith(".xml")) {
      console.log(`  [OK] ${path} (200, ${ms}ms)`);
      continue;
    }

    const titleRaw = text.match(/<title>([^<]*)<\/title>/i)?.[1] ?? "";
    const title = decodeHtml(titleRaw).trim();
    if (!title) {
      fail(`${path} missing <title>`);
    } else if (title.length > 60) {
      fail(`${path} <title> too long (${title.length} chars): "${title}"`);
    }

    const brandMatches = title.match(/Cricket Insights Studio/gi) ?? [];
    if (brandMatches.length > 1) {
      fail(`${path} repeats brand in <title>: "${title}"`);
    }

    const h1Match = text.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    if (!h1Match) {
      fail(`${path} missing <h1>`);
    }

    // Disallow misleading "official" copy outside disclaimer sentences
    const cleanedForOfficial = text
      .replace(/not affiliated with[^<.!?]*official[^<.!?]*/gi, "")
      .replace(/official Cricsheet/gi, "")
      .replace(/official match scorecards/gi, "")
      .replace(/official Laws of Cricket/gi, "");
    if (/\bofficial\b/i.test(decodeHtml(cleanedForOfficial.replace(/<[^>]+>/g, " ")))) {
      fail(`${path} uses discouraged word "official" in public prose`);
    }

    // Verify OG image against the target base server
    const ogMatch = text.match(/property="og:image" content="([^"]+)"/i);
    if (ogMatch) {
      const parsedOg = new URL(decodeHtml(ogMatch[1]), base);
      const ogUrl = `${base}${parsedOg.pathname}${parsedOg.search}`;
      const ogRes = await fetch(ogUrl);
      if (ogRes.status !== 200) {
        fail(`${path} og:image ${ogUrl} returned ${ogRes.status}`);
      }
    } else {
      fail(`${path} missing og:image meta tag`);
    }

    // Specific page depth checks
    if (path.includes("/matchups/") || (path.includes("/players/") && !path.endsWith("/players"))) {
      if (!/Key takeaways/i.test(text)) {
        fail(`${path} missing "Key takeaways" section`);
      }
      const words = visibleWordCount(text);
      if (words < 450) {
        fail(`${path} thin prose word count (${words} < 450)`);
      }
    }

    if (path === "/about") {
      if (!/"@type"\s*:\s*"Person"/i.test(text)) {
        fail(`/about missing Person JSON-LD schema`);
      }
      const words = visibleWordCount(text);
      if (words < 450) {
        fail(`/about word count (${words} < 450)`);
      }
    }

    if (path === "/contact") {
      const words = visibleWordCount(text);
      if (words < 280) {
        fail(`/contact word count (${words} < 280)`);
      }
    }

    if (ms > 3500) {
      fail(`${path} slow response (${ms}ms > 3500ms)`);
    }

    console.log(`  [OK] ${path} (200, ${ms}ms, title=${title.length}c)`);
  }

  // Check all IPL leaderboard URLs in sitemap for title-cased H1s & valid titles
  const lbSitemapRes = await fetch(`${base}/sitemaps/ipl-leaderboards.xml`);
  if (lbSitemapRes.status !== 200) {
    fail(`/sitemaps/ipl-leaderboards.xml returned ${lbSitemapRes.status}`);
  } else {
    const xml = await lbSitemapRes.text();
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) =>
      new URL(m[1]).pathname
    );
    const sampleLocs = locs.slice(0, 12);
    for (const p of sampleLocs) {
      checkedCount++;
      const { res, text } = await fetchTimed(p);
      if (res.status !== 200) {
        fail(`${p} (from sitemap) returned ${res.status}`);
        continue;
      }
      const h1 = decodeHtml((text.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? "").replace(/<[^>]+>/g, "")).trim();
      if (/^[a-z]/.test(h1)) {
        fail(`${p} H1 starts lowercase: "${h1}"`);
      }
    }
    console.log(`  [OK] Checked ${sampleLocs.length} leaderboard URLs from sitemap`);
  }

  // Check /api/analyze canonicalPath on leaderboard query
  checkedCount++;
  const analyzeRes = await fetch(`${base}/api/analyze?phase=stats`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: "Best death over economy in IPL min 120 balls" }),
  });
  if (analyzeRes.status !== 200) {
    fail(`/api/analyze?phase=stats returned ${analyzeRes.status}`);
  } else {
    const analyzeJson = await analyzeRes.json();
    if (!analyzeJson.canonicalPath || !analyzeJson.canonicalPath.startsWith("/ipl/leaderboards/")) {
      fail(`/api/analyze?phase=stats missing leaderboard canonicalPath: ${analyzeJson.canonicalPath}`);
    } else {
      console.log(`  [OK] /api/analyze?phase=stats canonicalPath=${analyzeJson.canonicalPath}`);
    }
  }

  console.log(`\nSmoke finished: ${checkedCount} checks, ${failures.length} failure(s).`);
  if (failures.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
