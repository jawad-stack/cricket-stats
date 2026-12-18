import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });

import { aggregateLeaderboard } from "../src/lib/aggregations";
import { INSIGHT_SLUGS, getInsightStory } from "../src/lib/insights";
import {
  LEADERBOARD_CONFIGS,
  getPublicMatchup,
  getTopMatchupParams,
  queryLeaderboardFromMv,
  type LeaderboardConfig,
} from "../src/lib/public-stats";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function verifyMaterializedViews() {
  const configs = Object.values(LEADERBOARD_CONFIGS) as LeaderboardConfig[];
  const leagues: Array<"IPL" | "PSL"> = ["IPL", "PSL"];

  for (const comp of leagues) {
    for (const cfg of configs) {
      const mvRows = await queryLeaderboardFromMv({
        comp,
        cfg,
        minMatches: cfg.minMatches,
        minBalls: cfg.minBalls,
        limit: 10,
      });
      const live = await aggregateLeaderboard({
        competition: comp,
        role: cfg.role,
        metric: cfg.metric,
        sortOrder: cfg.sortOrder,
        phase: cfg.phase,
        minMatches: cfg.minMatches,
        minBalls: cfg.minBalls,
        limit: 10,
      });
      const liveRows = live.leaderboard ?? [];

      assert(
        mvRows.length === liveRows.length,
        `${comp} ${cfg.slug}: MV count ${mvRows.length} != live ${liveRows.length}`
      );
      for (let i = 0; i < mvRows.length; i++) {
        assert(
          mvRows[i].player === liveRows[i].player,
          `${comp} ${cfg.slug} #${i + 1}: MV ${mvRows[i].player} != live ${liveRows[i].player}`
        );
        assert(
          mvRows[i].runs === liveRows[i].runs && mvRows[i].balls === liveRows[i].balls,
          `${comp} ${cfg.slug} ${mvRows[i].player}: MV runs/balls mismatch`
        );
      }
      console.log(`  [OK] MV parity: ${comp} ${cfg.slug} (${mvRows.length} rows)`);
    }
  }
}

async function verifyMatchupTakeaways() {
  const params = await getTopMatchupParams(120);
  assert(params.length >= 60, `Expected >= 60 matchups, got ${params.length}`);
  const firstSentences = new Set<string>();
  let checked = 0;

  for (const p of params.slice(0, 60)) {
    const d = await getPublicMatchup(p.league, p.pair);
    if (!d) continue;
    checked++;
    if (d.takeaways[0]) {
      firstSentences.add(d.takeaways[0]);
    }
  }
  const uniqueRatio = checked > 0 ? firstSentences.size / checked : 0;
  console.log(
    `  [OK] Matchup takeaway uniqueness: ${firstSentences.size}/${checked} (${(uniqueRatio * 100).toFixed(1)}%)`
  );
  assert(uniqueRatio >= 0.9, `Matchup takeaway uniqueness too low: ${uniqueRatio}`);
}

async function verifyAllInsightStories() {
  for (const slug of INSIGHT_SLUGS) {
    const story = await getInsightStory(slug);
    assert(story, `Story ${slug} returned null`);
    assert(story.rows.length > 0, `Story ${slug} has empty table`);
    console.log(
      `  [OK] Story verified: ${slug} (${story.category}, ${story.rows.length} rows)`
    );
  }
}

async function main() {
  console.log("Verifying SEO quality gates...");
  await verifyMaterializedViews();
  await verifyMatchupTakeaways();
  await verifyAllInsightStories();
  console.log("All SEO quality gates passed!");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("SEO quality gate failed:", err);
    process.exit(1);
  });
