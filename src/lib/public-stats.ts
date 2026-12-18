import {
  aggregateBatterProfile,
  aggregateBowlerProfile,
  aggregateLeaderboard,
  aggregateMatchup,
  formatOvers,
} from "@/lib/aggregations";
import {
  leaderboardAnswer,
  matchupAnswer,
  matchupFaq,
  playerAnswer,
  playerFaq,
  playerVsTypeAnswer,
  playerVsTypeFaq,
} from "@/lib/answers";
import { getDb } from "@/lib/db";
import { getDataFreshness } from "@/lib/freshness";
import { INSIGHT_SLUGS } from "@/lib/insights";
import { LEADERBOARD_LABELS } from "@/lib/leaderboards";
import { site, type LeagueKey } from "@/lib/site";
import {
  matchupTakeaways,
  playerTakeaways,
  topThreeLeaderboardNarratives,
} from "@/lib/takeaways";
import type {
  AggregationResult,
  LeaderboardEntry,
  LeaderboardMetric,
  MatchPhase,
  ResolvedEntities,
} from "@/types/cricket";

export interface PublicPlayerRow {
  cricsheetName: string;
  fullName: string;
  slug: string;
  bowlingType: string | null;
  nameVerified: boolean;
  iplBalls: number;
  pslBalls: number;
  totalBalls: number;
}

export interface SeasonRow {
  season: string;
  matches: number;
  runs: number;
  balls: number;
  dismissals: number;
  strikeRate: number;
  economy: number;
  fours: number;
  sixes: number;
}

export interface BowlingTypeDef {
  slug: "left-arm-pace" | "right-arm-pace" | "left-arm-spin" | "right-arm-spin";
  label: string;
  arm: "left" | "right";
  style: "pace" | "spin";
}

export const BOWLING_TYPES: Record<BowlingTypeDef["slug"], BowlingTypeDef> = {
  "left-arm-pace": {
    slug: "left-arm-pace",
    label: "Left-arm pace",
    arm: "left",
    style: "pace",
  },
  "right-arm-pace": {
    slug: "right-arm-pace",
    label: "Right-arm pace",
    arm: "right",
    style: "pace",
  },
  "left-arm-spin": {
    slug: "left-arm-spin",
    label: "Left-arm spin",
    arm: "left",
    style: "spin",
  },
  "right-arm-spin": {
    slug: "right-arm-spin",
    label: "Right-arm spin",
    arm: "right",
    style: "spin",
  },
};

export interface LeaderboardConfig {
  slug:
    | "most-runs"
    | "best-strike-rate"
    | "best-average"
    | "most-wickets"
    | "death-overs-economy"
    | "powerplay-strike-rate"
    | "middle-overs-economy";
  title: string;
  ruleSummary: string;
  role: "batter" | "bowler";
  metric: LeaderboardMetric;
  sortOrder: "desc" | "asc";
  phase?: MatchPhase;
  minMatches: number;
  minBalls: number;
  seasonMinMatches: number;
  seasonMinBalls: number;
  highlightKey: keyof LeaderboardEntry;
  highlightSuffix?: string;
}

export const LEADERBOARD_CONFIGS: Record<
  LeaderboardConfig["slug"],
  LeaderboardConfig
> = {
  "most-runs": {
    slug: "most-runs",
    title: "Most runs",
    ruleSummary: "Minimum 10 matches and 60 balls, ranked by total runs scored",
    role: "batter",
    metric: "runs",
    sortOrder: "desc",
    minMatches: 10,
    minBalls: 60,
    seasonMinMatches: 4,
    seasonMinBalls: 30,
    highlightKey: "runs",
    highlightSuffix: " runs",
  },
  "best-strike-rate": {
    slug: "best-strike-rate",
    title: "Best batting strike rate",
    ruleSummary: "Minimum 20 matches and 250 balls faced",
    role: "batter",
    metric: "strike_rate",
    sortOrder: "desc",
    minMatches: 20,
    minBalls: 250,
    seasonMinMatches: 5,
    seasonMinBalls: 60,
    highlightKey: "strikeRate",
  },
  "best-average": {
    slug: "best-average",
    title: "Best batting average",
    ruleSummary: "Minimum 20 matches and 250 balls faced",
    role: "batter",
    metric: "average",
    sortOrder: "desc",
    minMatches: 20,
    minBalls: 250,
    seasonMinMatches: 5,
    seasonMinBalls: 60,
    highlightKey: "average",
  },
  "most-wickets": {
    slug: "most-wickets",
    title: "Most bowler wickets",
    ruleSummary: "Minimum 10 matches and 60 balls bowled (run-outs excluded)",
    role: "bowler",
    metric: "wickets",
    sortOrder: "desc",
    minMatches: 10,
    minBalls: 60,
    seasonMinMatches: 4,
    seasonMinBalls: 30,
    highlightKey: "dismissals",
    highlightSuffix: " wickets",
  },
  "death-overs-economy": {
    slug: "death-overs-economy",
    title: "Best death-overs economy (overs 16–20)",
    ruleSummary: "Minimum 15 matches and 120 balls in overs 16–20",
    role: "bowler",
    metric: "economy",
    sortOrder: "asc",
    phase: "death",
    minMatches: 15,
    minBalls: 120,
    seasonMinMatches: 4,
    seasonMinBalls: 24,
    highlightKey: "economy",
    highlightSuffix: " econ",
  },
  "powerplay-strike-rate": {
    slug: "powerplay-strike-rate",
    title: "Best powerplay batting strike rate (overs 1–6)",
    ruleSummary: "Minimum 15 matches and 120 balls in overs 1–6",
    role: "batter",
    metric: "strike_rate",
    sortOrder: "desc",
    phase: "powerplay",
    minMatches: 15,
    minBalls: 120,
    seasonMinMatches: 4,
    seasonMinBalls: 30,
    highlightKey: "strikeRate",
  },
  "middle-overs-economy": {
    slug: "middle-overs-economy",
    title: "Best middle-overs economy (overs 7–15)",
    ruleSummary: "Minimum 15 matches and 120 balls in overs 7–15",
    role: "bowler",
    metric: "economy",
    sortOrder: "asc",
    phase: "middle",
    minMatches: 15,
    minBalls: 120,
    seasonMinMatches: 4,
    seasonMinBalls: 30,
    highlightKey: "economy",
    highlightSuffix: " econ",
  },
};

export function parseLeague(league: string): {
  key: LeagueKey;
  comp: "IPL" | "PSL";
} | null {
  const lower = league.toLowerCase();
  if (lower === "ipl") return { key: "ipl", comp: "IPL" };
  if (lower === "psl") return { key: "psl", comp: "PSL" };
  return null;
}

export async function getPlayerBySlug(
  slug: string
): Promise<PublicPlayerRow | null> {
  const db = await getDb();
  const res = await db.query<{
    cricsheet_name: string;
    full_name: string | null;
    slug: string;
    bowling_type: string | null;
    name_verified: boolean;
    ipl_balls: number;
    psl_balls: number;
    total_balls: number;
  }>(
    `SELECT cricsheet_name, full_name, slug, bowling_type, name_verified, ipl_balls, psl_balls, total_balls
       FROM players
      WHERE slug = $1
      LIMIT 1`,
    [slug.toLowerCase()]
  );
  const row = res.rows[0];
  if (!row) return null;
  return {
    cricsheetName: row.cricsheet_name,
    fullName: row.full_name || row.cricsheet_name,
    slug: row.slug,
    bowlingType: row.bowling_type,
    nameVerified: row.name_verified,
    iplBalls: Number(row.ipl_balls),
    pslBalls: Number(row.psl_balls),
    totalBalls: Number(row.total_balls),
  };
}

export async function getPlayersMapByCricsheetNames(
  names: string[]
): Promise<Map<string, PublicPlayerRow>> {
  const map = new Map<string, PublicPlayerRow>();
  if (names.length === 0) return map;
  const db = await getDb();
  const res = await db.query<{
    cricsheet_name: string;
    full_name: string | null;
    slug: string;
    bowling_type: string | null;
    name_verified: boolean;
    ipl_balls: number;
    psl_balls: number;
    total_balls: number;
  }>(
    `SELECT cricsheet_name, full_name, slug, bowling_type, name_verified, ipl_balls, psl_balls, total_balls
       FROM players
      WHERE cricsheet_name = ANY($1::text[])`,
    [names]
  );
  for (const row of res.rows) {
    map.set(row.cricsheet_name, {
      cricsheetName: row.cricsheet_name,
      fullName: row.full_name || row.cricsheet_name,
      slug: row.slug,
      bowlingType: row.bowling_type,
      nameVerified: row.name_verified,
      iplBalls: Number(row.ipl_balls),
      pslBalls: Number(row.psl_balls),
      totalBalls: Number(row.total_balls),
    });
  }
  return map;
}

export async function getLeaguePlayers(
  comp: "IPL" | "PSL",
  limit = 1000
): Promise<PublicPlayerRow[]> {
  const db = await getDb();
  const col = comp === "IPL" ? "ipl_balls" : "psl_balls";
  const res = await db.query<{
    cricsheet_name: string;
    full_name: string | null;
    slug: string;
    bowling_type: string | null;
    name_verified: boolean;
    ipl_balls: number;
    psl_balls: number;
    total_balls: number;
  }>(
    `SELECT cricsheet_name, full_name, slug, bowling_type, name_verified, ipl_balls, psl_balls, total_balls
       FROM players
      WHERE ${col} >= 200 OR (name_verified AND ${col} >= 30)
      ORDER BY ${col} DESC, full_name ASC
      LIMIT $1`,
    [limit]
  );
  return res.rows.map((r) => ({
    cricsheetName: r.cricsheet_name,
    fullName: r.full_name || r.cricsheet_name,
    slug: r.slug,
    bowlingType: r.bowling_type,
    nameVerified: r.name_verified,
    iplBalls: Number(r.ipl_balls),
    pslBalls: Number(r.psl_balls),
    totalBalls: Number(r.total_balls),
  }));
}

export async function getTopPlayerParams(perLeague = 100): Promise<
  Array<{ league: "ipl" | "psl"; slug: string }>
> {
  try {
    const [ipl, psl] = await Promise.all([
      getLeaguePlayers("IPL", perLeague),
      getLeaguePlayers("PSL", perLeague),
    ]);
    return [
      ...ipl.map((p) => ({ league: "ipl" as const, slug: p.slug })),
      ...psl.map((p) => ({ league: "psl" as const, slug: p.slug })),
    ];
  } catch {
    return [];
  }
}

async function getSeasonBreakdown(params: {
  comp: "IPL" | "PSL";
  batter?: string;
  bowler?: string;
  bowlerArm?: "left" | "right";
  bowlerStyle?: "pace" | "spin";
}): Promise<SeasonRow[]> {
  const db = await getDb();
  const clauses = ["competition = $1"];
  const values: unknown[] = [params.comp];
  let idx = 2;

  if (params.batter) {
    clauses.push(`batter = $${idx++}`);
    values.push(params.batter);
  }
  if (params.bowler) {
    clauses.push(`bowler = $${idx++}`);
    values.push(params.bowler);
  }
  if (params.bowlerArm) {
    clauses.push(`bowler_arm = $${idx++}`);
    values.push(params.bowlerArm);
  }
  if (params.bowlerStyle) {
    clauses.push(`bowler_style = $${idx++}`);
    values.push(params.bowlerStyle);
  }

  const isBowlerOnly = Boolean(params.bowler && !params.batter);
  const runsCol = isBowlerOnly ? "runs_bowler" : "runs_batter";
  const ballsCol = isBowlerOnly ? "is_bowler_ball" : "is_batter_ball";
  const outCol = isBowlerOnly
    ? "is_bowler_wicket"
    : params.batter
      ? `CASE WHEN player_dismissed = batter THEN 1 ELSE 0 END`
      : "is_wicket";

  const res = await db.query<{
    season: string;
    matches: string;
    runs: string;
    balls: string;
    dismissals: string;
    fours: string;
    sixes: string;
  }>(
    `SELECT LEFT(date, 4) AS season,
            COUNT(DISTINCT match_id)::INT AS matches,
            COALESCE(SUM(${runsCol}), 0)::INT AS runs,
            COALESCE(SUM(${ballsCol}), 0)::INT AS balls,
            COALESCE(SUM(${outCol}), 0)::INT AS dismissals,
            COALESCE(SUM(is_four), 0)::INT AS fours,
            COALESCE(SUM(is_six), 0)::INT AS sixes
       FROM deliveries
      WHERE ${clauses.join(" AND ")}
      GROUP BY LEFT(date, 4)
      ORDER BY season DESC`,
    values
  );

  return res.rows.map((r) => {
    const runs = Number(r.runs);
    const balls = Number(r.balls);
    return {
      season: r.season,
      matches: Number(r.matches),
      runs,
      balls,
      dismissals: Number(r.dismissals),
      strikeRate: balls > 0 ? Number(((runs * 100) / balls).toFixed(2)) : 0,
      economy: balls > 0 ? Number(((runs * 6) / balls).toFixed(2)) : 0,
      fours: Number(r.fours),
      sixes: Number(r.sixes),
    };
  });
}

export async function getPublicMatchup(league: string, pairSlug: string) {
  const parsedLeague = parseLeague(league);
  if (!parsedLeague) return null;
  const parts = pairSlug.split("-vs-");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [batterSlug, bowlerSlug] = parts;

  const db = await getDb();
  const res = await db.query<{
    batter: string;
    batter_name: string;
    batter_slug: string;
    bowler: string;
    bowler_name: string;
    bowler_slug: string;
    last_match: string;
    balls_faced: number;
  }>(
    `SELECT b.cricsheet_name AS batter,
            COALESCE(b.full_name, b.cricsheet_name) AS batter_name,
            b.slug AS batter_slug,
            w.cricsheet_name AS bowler,
            COALESCE(w.full_name, w.cricsheet_name) AS bowler_name,
            w.slug AS bowler_slug,
            i.last_match,
            i.balls_faced
       FROM players b
       JOIN mv_matchup_index i ON i.batter = b.cricsheet_name AND i.competition = $3
       JOIN players w ON i.bowler = w.cricsheet_name
      WHERE b.slug = $1 AND w.slug = $2
      LIMIT 1`,
    [batterSlug.toLowerCase(), bowlerSlug.toLowerCase(), parsedLeague.comp]
  );

  const pair = res.rows[0];
  if (!pair) return null;

  const [stats, batterCareer, seasons, relatedRes, freshness] = await Promise.all([
    aggregateMatchup(
      {
        batter: pair.batter,
        bowler: pair.bowler,
        competition: parsedLeague.comp,
      },
      db
    ),
    aggregateBatterProfile(
      { batter: pair.batter, competition: parsedLeague.comp },
      db
    ),
    getSeasonBreakdown({
      comp: parsedLeague.comp,
      batter: pair.batter,
      bowler: pair.bowler,
    }),
    db.query<{
      batter_name: string;
      batter_slug: string;
      bowler_name: string;
      bowler_slug: string;
      balls_faced: number;
    }>(
      `SELECT COALESCE(b.full_name, b.cricsheet_name) AS batter_name,
              b.slug AS batter_slug,
              COALESCE(w.full_name, w.cricsheet_name) AS bowler_name,
              w.slug AS bowler_slug,
              i.balls_faced
         FROM mv_matchup_index i
         JOIN players b ON b.cricsheet_name = i.batter
         JOIN players w ON w.cricsheet_name = i.bowler
        WHERE i.competition = $1
          AND (i.batter = $2 OR i.bowler = $3)
          AND NOT (i.batter = $2 AND i.bowler = $3)
        ORDER BY i.balls_faced DESC
        LIMIT 8`,
      [parsedLeague.comp, pair.batter, pair.bowler]
    ),
    getDataFreshness(),
  ]);

  const related = relatedRes.rows.map((r) => ({
    path: `/${parsedLeague.key}/matchups/${r.batter_slug}-vs-${r.bowler_slug}`,
    label: `${r.batter_name} vs ${r.bowler_name}`,
    ballsFaced: Number(r.balls_faced),
  }));

  const takeaways = matchupTakeaways(
    stats.summary,
    stats.phaseBreakdown,
    seasons,
    { batterName: pair.batter_name, bowlerName: pair.bowler_name },
    parsedLeague.comp,
    batterCareer.summary
  );

  const baseFaq = matchupFaq(
    stats.summary,
    { batterName: pair.batter_name, bowlerName: pair.bowler_name },
    parsedLeague.comp
  );
  if (takeaways[0] && stats.phaseBreakdown.filter((p) => p.balls >= 6).length >= 2) {
    baseFaq.push({
      q: `When does ${pair.batter_name} score fastest against ${pair.bowler_name}?`,
      a: takeaways[0],
    });
  }

  return {
    league: parsedLeague,
    batterName: pair.batter_name,
    batterSlug: pair.batter_slug,
    bowlerName: pair.bowler_name,
    bowlerSlug: pair.bowler_slug,
    lastMatch: pair.last_match,
    dataThrough: freshness.dataThrough,
    stats,
    seasons,
    takeaways,
    answer: matchupAnswer(
      stats.summary,
      { batterName: pair.batter_name, bowlerName: pair.bowler_name },
      parsedLeague.comp
    ),
    faq: baseFaq,
    related,
  };
}

export async function getPublicPlayer(league: string, slug: string) {
  const parsedLeague = parseLeague(league);
  if (!parsedLeague) return null;
  const player = await getPlayerBySlug(slug);
  if (!player) return null;

  const leagueBalls =
    parsedLeague.comp === "IPL" ? player.iplBalls : player.pslBalls;
  const qualified =
    leagueBalls >= 200 || (player.nameVerified && leagueBalls >= 30);
  if (!qualified) return null;

  const db = await getDb();
  const [batting, bowling] = await Promise.all([
    aggregateBatterProfile(
      { batter: player.cricsheetName, competition: parsedLeague.comp },
      db
    ),
    aggregateBowlerProfile(
      { bowler: player.cricsheetName, competition: parsedLeague.comp },
      db
    ),
  ]);

  const primaryIsBowling =
    bowling.summary.legalBowlerBalls > batting.summary.ballsFaced;

  const [vsTypes, seasons, topBatMatchups, topBowlMatchups, toughestRes, freshness] =
    await Promise.all([
      Promise.all(
        (Object.values(BOWLING_TYPES) as BowlingTypeDef[]).map(async (bt) => {
          const split = await aggregateBatterProfile(
            {
              batter: player.cricsheetName,
              bowlerArm: bt.arm,
              bowlerStyle: bt.style,
              competition: parsedLeague.comp,
            },
            db
          );
          return { type: bt, summary: split.summary };
        })
      ),
      getSeasonBreakdown(
        primaryIsBowling
          ? { comp: parsedLeague.comp, bowler: player.cricsheetName }
          : { comp: parsedLeague.comp, batter: player.cricsheetName }
      ),
      db.query<{
        bowler_name: string;
        bowler_slug: string;
        balls_faced: number;
      }>(
        `SELECT COALESCE(w.full_name, w.cricsheet_name) AS bowler_name,
                w.slug AS bowler_slug,
                i.balls_faced
           FROM mv_matchup_index i
           JOIN players w ON w.cricsheet_name = i.bowler
          WHERE i.competition = $1 AND i.batter = $2
          ORDER BY i.balls_faced DESC
          LIMIT 6`,
        [parsedLeague.comp, player.cricsheetName]
      ),
      db.query<{
        batter_name: string;
        batter_slug: string;
        balls_faced: number;
      }>(
        `SELECT COALESCE(b.full_name, b.cricsheet_name) AS batter_name,
                b.slug AS batter_slug,
                i.balls_faced
           FROM mv_matchup_index i
           JOIN players b ON b.cricsheet_name = i.batter
          WHERE i.competition = $1 AND i.bowler = $2
          ORDER BY i.balls_faced DESC
          LIMIT 6`,
        [parsedLeague.comp, player.cricsheetName]
      ),
      db.query<{ rival_name: string; dismissals: string }>(
        primaryIsBowling
          ? `SELECT COALESCE(p.full_name, d.batter) AS rival_name,
                    COUNT(*)::INT AS dismissals
               FROM deliveries d
               LEFT JOIN players p ON p.cricsheet_name = d.batter
              WHERE d.competition = $1 AND d.bowler = $2 AND d.is_bowler_wicket = 1
              GROUP BY COALESCE(p.full_name, d.batter)
              ORDER BY dismissals DESC, rival_name ASC
              LIMIT 1`
          : `SELECT COALESCE(p.full_name, d.bowler) AS rival_name,
                    COUNT(*)::INT AS dismissals
               FROM deliveries d
               LEFT JOIN players p ON p.cricsheet_name = d.bowler
              WHERE d.competition = $1 AND d.batter = $2 AND d.player_dismissed = d.batter AND d.is_bowler_wicket = 1
              GROUP BY COALESCE(p.full_name, d.bowler)
              ORDER BY dismissals DESC, rival_name ASC
              LIMIT 1`,
        [parsedLeague.comp, player.cricsheetName]
      ),
      getDataFreshness(),
    ]);

  const primaryBreakdown = primaryIsBowling
    ? bowling.phaseBreakdown
    : batting.phaseBreakdown;

  const toughestRival = toughestRes.rows[0]
    ? {
        name: toughestRes.rows[0].rival_name,
        dismissals: Number(toughestRes.rows[0].dismissals),
      }
    : null;

  const takeaways = playerTakeaways({
    playerName: player.fullName,
    comp: parsedLeague.comp,
    primaryIsBowling,
    vsTypes: vsTypes.map((v) => ({ label: v.type.label, summary: v.summary })),
    byPhase: primaryBreakdown,
    bySeason: seasons,
    toughestRival,
  });

  // Compute aggregate vs pace vs spin summary for extra narrative depth
  const paceSummary = vsTypes
    .filter((v) => v.type.style === "pace")
    .reduce(
      (acc, cur) => ({
        runs: acc.runs + cur.summary.runs,
        balls: acc.balls + cur.summary.ballsFaced,
        outs: acc.outs + cur.summary.dismissals,
      }),
      { runs: 0, balls: 0, outs: 0 }
    );
  const spinSummary = vsTypes
    .filter((v) => v.type.style === "spin")
    .reduce(
      (acc, cur) => ({
        runs: acc.runs + cur.summary.runs,
        balls: acc.balls + cur.summary.ballsFaced,
        outs: acc.outs + cur.summary.dismissals,
      }),
      { runs: 0, balls: 0, outs: 0 }
    );

  const paceVsSpinSentence =
    !primaryIsBowling && paceSummary.balls >= 20 && spinSummary.balls >= 20
      ? `Against pace bowling in the ${parsedLeague.comp}, ${player.fullName} has scored ${paceSummary.runs} runs off ${paceSummary.balls} balls (SR ${((paceSummary.runs * 100) / paceSummary.balls).toFixed(1)}, ${paceSummary.outs} outs), compared with ${spinSummary.runs} runs off ${spinSummary.balls} balls against spin (SR ${((spinSummary.runs * 100) / spinSummary.balls).toFixed(1)}, ${spinSummary.outs} outs).`
      : null;

  const trendSentence =
    seasons.length >= 2
      ? `Across ${seasons.length} recorded ${parsedLeague.comp} seasons (${seasons[seasons.length - 1].season}–${seasons[0].season}), the latest season (${seasons[0].season}) saw ${seasons[0].runs} runs across ${seasons[0].balls} balls${primaryIsBowling ? ` with ${seasons[0].dismissals} wickets` : ` at a strike rate of ${seasons[0].strikeRate}`}.`
      : null;

  const baseFaq = playerFaq(
    player.fullName,
    parsedLeague.comp,
    batting.summary,
    bowling.summary
  );
  if (takeaways[0]) {
    baseFaq.push({
      q: `What stands out in ${player.fullName}'s ${parsedLeague.comp} phase and matchup splits?`,
      a: takeaways[0],
    });
  }

  return {
    league: parsedLeague,
    player,
    batting,
    bowling,
    primaryIsBowling,
    dataThrough: freshness.dataThrough,
    vsTypes: vsTypes.filter((v) => v.summary.ballsFaced > 0),
    seasons,
    takeaways,
    paceVsSpinSentence,
    trendSentence,
    matchups: [
      ...topBatMatchups.rows.map((r) => ({
        path: `/${parsedLeague.key}/matchups/${player.slug}-vs-${r.bowler_slug}`,
        label: `${player.fullName} vs ${r.bowler_name}`,
        ballsFaced: Number(r.balls_faced),
      })),
      ...topBowlMatchups.rows.map((r) => ({
        path: `/${parsedLeague.key}/matchups/${r.batter_slug}-vs-${player.slug}`,
        label: `${r.batter_name} vs ${player.fullName}`,
        ballsFaced: Number(r.balls_faced),
      })),
    ].slice(0, 10),
    answer: playerAnswer(
      player.fullName,
      parsedLeague.comp,
      batting.summary,
      bowling.summary
    ),
    faq: baseFaq,
  };
}

export async function getPublicPlayerVsType(
  league: string,
  slug: string,
  typeSlug: string
) {
  const parsedLeague = parseLeague(league);
  if (!parsedLeague) return null;
  const bt = BOWLING_TYPES[typeSlug as BowlingTypeDef["slug"]];
  if (!bt) return null;

  const player = await getPlayerBySlug(slug);
  if (!player) return null;

  const db = await getDb();
  const [stats, seasons, topBowlersRes, freshness] = await Promise.all([
    aggregateBatterProfile(
      {
        batter: player.cricsheetName,
        bowlerArm: bt.arm,
        bowlerStyle: bt.style,
        competition: parsedLeague.comp,
      },
      db
    ),
    getSeasonBreakdown({
      comp: parsedLeague.comp,
      batter: player.cricsheetName,
      bowlerArm: bt.arm,
      bowlerStyle: bt.style,
    }),
    db.query<{
      bowler_name: string;
      bowler_slug: string;
      has_matchup_page: boolean;
      runs: string;
      balls: string;
      dismissals: string;
    }>(
      `SELECT COALESCE(p.full_name, d.bowler) AS bowler_name,
              COALESCE(p.slug, '') AS bowler_slug,
              (mv.bowler IS NOT NULL) AS has_matchup_page,
              COALESCE(SUM(d.runs_batter), 0)::INT AS runs,
              COALESCE(SUM(d.is_batter_ball), 0)::INT AS balls,
              COALESCE(SUM(d.is_wicket), 0)::INT AS dismissals
         FROM deliveries d
         LEFT JOIN players p ON p.cricsheet_name = d.bowler
         LEFT JOIN mv_matchup_index mv ON mv.competition = d.competition AND mv.batter = d.batter AND mv.bowler = d.bowler
        WHERE d.competition = $1
          AND d.batter = $2
          AND d.bowler_arm = $3
          AND d.bowler_style = $4
        GROUP BY COALESCE(p.full_name, d.bowler), COALESCE(p.slug, ''), (mv.bowler IS NOT NULL)
        HAVING SUM(d.is_batter_ball) >= 6
        ORDER BY balls DESC
        LIMIT 10`,
      [parsedLeague.comp, player.cricsheetName, bt.arm, bt.style]
    ),
    getDataFreshness(),
  ]);

  if (stats.summary.ballsFaced < 15) return null;

  return {
    league: parsedLeague,
    player,
    bowlingType: bt,
    dataThrough: freshness.dataThrough,
    stats,
    seasons,
    topBowlers: topBowlersRes.rows.map((r) => ({
      name: r.bowler_name,
      slug: r.bowler_slug,
      hasMatchupPage: r.has_matchup_page,
      runs: Number(r.runs),
      balls: Number(r.balls),
      dismissals: Number(r.dismissals),
      strikeRate:
        Number(r.balls) > 0
          ? Number(((Number(r.runs) * 100) / Number(r.balls)).toFixed(1))
          : 0,
    })),
    answer: playerVsTypeAnswer(
      player.fullName,
      bt.label.toLowerCase(),
      parsedLeague.comp,
      stats.summary
    ),
    faq: playerVsTypeFaq(
      player.fullName,
      bt.label.toLowerCase(),
      parsedLeague.comp,
      stats.summary
    ),
  };
}

export async function getLeagueSeasons(comp: "IPL" | "PSL"): Promise<string[]> {
  const db = await getDb();
  const res = await db.query<{ season: string }>(
    `SELECT DISTINCT LEFT(date, 4) AS season
       FROM deliveries
      WHERE competition = $1 AND date IS NOT NULL AND date <> ''
      ORDER BY season DESC`,
    [comp]
  );
  return res.rows.map((r) => r.season);
}

function orderColForMetric(role: "batter" | "bowler", metric: LeaderboardMetric): string {
  switch (metric) {
    case "average":
      return `"average"`;
    case "strike_rate":
      return `"strikeRate"`;
    case "runs":
      return `"runs"`;
    case "wickets":
      return role === "bowler" ? `"dismissals"` : `"runs"`;
    case "economy":
      return `"economy"`;
    case "dot_ball_pct":
      return `"dotBallPct"`;
    case "sixes":
      return `"sixes"`;
    case "fours":
      return `"fours"`;
  }
}

export async function queryLeaderboardFromMv(opts: {
  comp: "IPL" | "PSL";
  cfg: LeaderboardConfig;
  minMatches: number;
  minBalls: number;
  limit: number;
  nearMisses?: boolean;
}): Promise<LeaderboardEntry[]> {
  const db = await getDb();
  const isBowler = opts.cfg.role === "bowler";
  const tableName = opts.cfg.phase
    ? isBowler
      ? "mv_bowler_phase"
      : "mv_batter_phase"
    : isBowler
      ? "mv_bowler_overall"
      : "mv_batter_overall";

  const whereParts = ["competition = $1"];
  const params: unknown[] = [opts.comp];
  if (opts.cfg.phase) {
    params.push(opts.cfg.phase);
    whereParts.push(`phase = $${params.length}`);
  }

  const orderCol = orderColForMetric(opts.cfg.role, opts.cfg.metric);
  const sortDir = opts.cfg.sortOrder === "asc" ? "ASC" : "DESC";

  const filterClause = opts.nearMisses
    ? `WHERE NOT (matches >= $${params.length + 1} AND balls >= $${params.length + 2}) AND balls >= $${params.length + 3}${opts.cfg.metric === "average" ? ` AND "average" IS NOT NULL` : ""}`
    : `WHERE matches >= $${params.length + 1} AND balls >= $${params.length + 2}${opts.cfg.metric === "average" ? ` AND "average" IS NOT NULL` : ""}`;

  if (opts.nearMisses) {
    params.push(opts.minMatches, opts.minBalls, Math.max(24, Math.floor(opts.minBalls * 0.45)), opts.limit);
  } else {
    params.push(opts.minMatches, opts.minBalls, opts.limit);
  }
  const limitParam = `$${params.length}`;

  const sql = `
    WITH base AS (
      SELECT player, matches, runs, balls, dismissals, fours, sixes, dot_balls
        FROM ${tableName}
       WHERE ${whereParts.join(" AND ")}
    ),
    computed AS (
      SELECT player,
             matches,
             runs,
             balls,
             dismissals,
             fours,
             sixes,
             ${
               isBowler
                 ? `CASE WHEN dismissals = 0 THEN NULL::double precision ELSE ROUND((balls * 1.0 / dismissals)::numeric, 2)::double precision END AS "strikeRate"`
                 : `CASE WHEN balls = 0 THEN 0::double precision ELSE ROUND((runs * 100.0 / balls)::numeric, 2)::double precision END AS "strikeRate"`
             },
             CASE WHEN dismissals = 0 THEN NULL::double precision ELSE ROUND((runs * 1.0 / dismissals)::numeric, 2)::double precision END AS "average",
             CASE WHEN balls = 0 THEN 0::double precision ELSE ROUND((runs * 6.0 / balls)::numeric, 2)::double precision END AS "economy",
             CASE WHEN balls = 0 THEN 0::double precision ELSE ROUND((dot_balls * 100.0 / balls)::numeric, 2)::double precision END AS "dotBallPct"
        FROM base
    )
    SELECT *
      FROM computed
      ${filterClause}
     ORDER BY ${orderCol} ${sortDir} NULLS LAST, ${isBowler ? '"economy" ASC' : '"strikeRate" DESC'}, runs DESC, player ASC
     LIMIT ${limitParam}
  `;

  const res = await db.query<{
    player: string;
    matches: number;
    runs: number;
    balls: number;
    dismissals: number;
    fours: number;
    sixes: number;
    strikeRate: number | null;
    average: number | null;
    economy: number;
    dotBallPct: number;
  }>(sql, params);

  return res.rows.map((r, i) => ({
    rank: i + 1,
    player: r.player,
    matches: Number(r.matches),
    runs: Number(r.runs),
    balls: Number(r.balls),
    overs: formatOvers(Number(r.balls)),
    dismissals: Number(r.dismissals),
    strikeRate: r.strikeRate !== null ? Number(r.strikeRate) : 0,
    average: r.average !== null ? Number(r.average) : null,
    economy: Number(r.economy),
    fours: Number(r.fours),
    sixes: Number(r.sixes),
    dotBallPct: Number(r.dotBallPct),
  }));
}

export async function getPublicLeaderboard(
  league: string,
  typeSlug: string,
  season?: string
) {
  const parsedLeague = parseLeague(league);
  if (!parsedLeague) return null;
  const cfg = LEADERBOARD_CONFIGS[typeSlug as LeaderboardConfig["slug"]];
  if (!cfg) return null;
  if (season && !/^\d{4}$/.test(season)) return null;

  const db = await getDb();
  const minMatches = season ? cfg.seasonMinMatches : cfg.minMatches;
  const minBalls = season ? cfg.seasonMinBalls : cfg.minBalls;

  let entries: LeaderboardEntry[] = [];
  let nearQualifiers: LeaderboardEntry[] = [];

  if (!season) {
    try {
      [entries, nearQualifiers] = await Promise.all([
        queryLeaderboardFromMv({
          comp: parsedLeague.comp,
          cfg,
          minMatches,
          minBalls,
          limit: 25,
          nearMisses: false,
        }),
        queryLeaderboardFromMv({
          comp: parsedLeague.comp,
          cfg,
          minMatches,
          minBalls,
          limit: 3,
          nearMisses: true,
        }),
      ]);
    } catch {
      const fallback = await aggregateLeaderboard(
        {
          role: cfg.role,
          metric: cfg.metric,
          sortOrder: cfg.sortOrder,
          phase: cfg.phase,
          competition: parsedLeague.comp,
          minMatches,
          minBalls,
          limit: 25,
        },
        db
      );
      entries = fallback.leaderboard ?? [];
    }
  } else {
    const result = await aggregateLeaderboard(
      {
        role: cfg.role,
        metric: cfg.metric,
        sortOrder: cfg.sortOrder,
        phase: cfg.phase,
        competition: parsedLeague.comp,
        minMatches,
        minBalls,
        limit: 25,
        dateFrom: `${season}-01-01`,
        dateTo: `${season}-12-31`,
      },
      db
    );
    entries = result.leaderboard ?? [];
  }

  if (season && entries.length === 0) return null;

  const allNames = Array.from(
    new Set([...entries.map((e) => e.player), ...nearQualifiers.map((n) => n.player)])
  );
  const [playerMap, seasons, freshness] = await Promise.all([
    getPlayersMapByCricsheetNames(allNames),
    getLeagueSeasons(parsedLeague.comp),
    getDataFreshness(),
  ]);

  const enrich = (list: LeaderboardEntry[]) =>
    list.map((e) => {
      const p = playerMap.get(e.player);
      const leagueBalls =
        parsedLeague.comp === "IPL" ? (p?.iplBalls ?? 0) : (p?.pslBalls ?? 0);
      const hasPage = Boolean(
        p && (leagueBalls >= 200 || (p.nameVerified && leagueBalls >= 30))
      );
      return {
        ...e,
        displayName: p?.fullName ?? e.player,
        slug: hasPage ? p?.slug : undefined,
      };
    });

  const enrichedEntries = enrich(entries);
  const enrichedNear = enrich(nearQualifiers);
  const labels = LEADERBOARD_LABELS[cfg.slug];
  const headingTitle = season
    ? `${parsedLeague.comp} ${season} ${labels?.h1("") ?? cfg.title}`
    : labels?.h1(parsedLeague.comp) ?? `${parsedLeague.comp} ${cfg.title}`;

  const topThreeNarratives = topThreeLeaderboardNarratives(
    enrichedEntries,
    parsedLeague.comp,
    cfg.role,
    cfg.highlightKey
  );

  return {
    league: parsedLeague,
    config: cfg,
    season,
    seasons,
    minMatches,
    minBalls,
    headingTitle,
    dataThrough: freshness.dataThrough,
    entries: enrichedEntries,
    nearQualifiers: enrichedNear,
    topThreeNarratives,
    answer: leaderboardAnswer(
      cfg.title.toLowerCase(),
      parsedLeague.comp,
      enrichedEntries,
      cfg.highlightKey,
      cfg.highlightSuffix ?? ""
    ),
    faq: [
      {
        q: `Who ranks #1 for ${cfg.title.toLowerCase()} in the ${parsedLeague.comp}?`,
        a: enrichedEntries[0]
          ? `${enrichedEntries[0].displayName} leads with ${enrichedEntries[0][cfg.highlightKey] ?? "—"}${cfg.highlightSuffix ?? ""} across ${enrichedEntries[0].matches} matches and ${enrichedEntries[0].balls} balls.`
          : "No qualifying players found.",
      },
      {
        q: `What are the minimum qualifying rules for this ${parsedLeague.comp} leaderboard?`,
        a: `Players must complete at least ${minMatches} matches and ${minBalls} deliveries (${cfg.ruleSummary}).`,
      },
      {
        q: "How are balls faced, wides, and run-outs handled?",
        a: "Wides are excluded from both batter balls faced and legal bowler overs, no-balls count toward batter balls faced only, and run-outs are excluded from bowler wickets.",
      },
    ],
  };
}

export async function getTopMatchupParams(limit = 50): Promise<
  Array<{ league: "ipl" | "psl"; pair: string }>
> {
  try {
    const db = await getDb();
    const res = await db.query<{
      competition: string;
      batter_slug: string;
      bowler_slug: string;
    }>(
      `SELECT LOWER(i.competition) AS competition,
              b.slug AS batter_slug,
              w.slug AS bowler_slug
         FROM mv_matchup_index i
         JOIN players b ON b.cricsheet_name = i.batter
         JOIN players w ON w.cricsheet_name = i.bowler
        ORDER BY i.balls_faced DESC
        LIMIT $1`,
      [limit]
    );
    return res.rows.map((r) => ({
      league: r.competition === "psl" ? "psl" : "ipl",
      pair: `${r.batter_slug}-vs-${r.bowler_slug}`,
    }));
  } catch {
    return [];
  }
}

export async function getLeagueHubData(league: string) {
  const parsedLeague = parseLeague(league);
  if (!parsedLeague) return null;
  const db = await getDb();

  const [countsRes, matchupsRes, players, seasons, freshness] = await Promise.all([
    db.query<{ matches: string; balls: string; min_d: string; max_d: string }>(
      `SELECT COUNT(DISTINCT match_id)::INT AS matches,
              COUNT(*)::INT AS balls,
              MIN(date) AS min_d,
              MAX(date) AS max_d
         FROM deliveries
        WHERE competition = $1`,
      [parsedLeague.comp]
    ),
    db.query<{
      batter_name: string;
      batter_slug: string;
      bowler_name: string;
      bowler_slug: string;
      balls_faced: number;
    }>(
      `SELECT COALESCE(b.full_name, b.cricsheet_name) AS batter_name,
              b.slug AS batter_slug,
              COALESCE(w.full_name, w.cricsheet_name) AS bowler_name,
              w.slug AS bowler_slug,
              i.balls_faced
         FROM mv_matchup_index i
         JOIN players b ON b.cricsheet_name = i.batter
         JOIN players w ON w.cricsheet_name = i.bowler
        WHERE i.competition = $1
        ORDER BY i.balls_faced DESC
        LIMIT 12`,
      [parsedLeague.comp]
    ),
    getLeaguePlayers(parsedLeague.comp, 16),
    getLeagueSeasons(parsedLeague.comp),
    getDataFreshness(),
  ]);

  const counts = countsRes.rows[0];
  return {
    league: parsedLeague,
    matches: Number(counts?.matches ?? 0),
    balls: Number(counts?.balls ?? 0),
    minDate: counts?.min_d ?? "",
    maxDate: counts?.max_d ?? freshness.dataThrough,
    topMatchups: matchupsRes.rows.map((r) => ({
      path: `/${parsedLeague.key}/matchups/${r.batter_slug}-vs-${r.bowler_slug}`,
      label: `${r.batter_name} vs ${r.bowler_name}`,
      balls: Number(r.balls_faced),
    })),
    topPlayers: players,
    seasons,
  };
}

export async function resolveCanonicalPath(
  resolved: ResolvedEntities,
  result: AggregationResult | null
): Promise<string | undefined> {
  if (!result || result.summary.totalDeliveries === 0) return undefined;

  const db = await getDb();

  // Infer primary competition when caller asks about a player/matchup without naming league explicitly
  let comp: "IPL" | "PSL" | undefined =
    resolved.competition === "PSL" || resolved.competition === "IPL"
      ? resolved.competition
      : undefined;

  try {
    if (result.mode === "matchup" && resolved.batter && resolved.bowler) {
      const check = await db.query<{
        comp: string;
        batter_slug: string;
        bowler_slug: string;
      }>(
        `SELECT LOWER(i.competition) AS comp,
                b.slug AS batter_slug,
                w.slug AS bowler_slug
           FROM mv_matchup_index i
           JOIN players b ON b.cricsheet_name = i.batter
           JOIN players w ON w.cricsheet_name = i.bowler
          WHERE ($1::text IS NULL OR i.competition = $1)
            AND i.batter = $2
            AND i.bowler = $3
          ORDER BY i.balls_faced DESC
          LIMIT 1`,
        [comp ?? null, resolved.batter, resolved.bowler]
      );
      if (check.rows[0]) {
        return `/${check.rows[0].comp}/matchups/${check.rows[0].batter_slug}-vs-${check.rows[0].bowler_slug}`;
      }
      return undefined;
    }

    if (result.mode === "batter_profile" && resolved.batter) {
      const map = await getPlayersMapByCricsheetNames([resolved.batter]);
      const p = map.get(resolved.batter);
      if (!p) return undefined;
      if (!comp) {
        comp = p.pslBalls > p.iplBalls ? "PSL" : "IPL";
      }
      const leagueKey = comp.toLowerCase();
      if (resolved.bowlerArm && resolved.bowlerStyle) {
        const typeSlug = `${resolved.bowlerArm}-arm-${resolved.bowlerStyle}`;
        if (typeSlug in BOWLING_TYPES && result.summary.ballsFaced >= 15) {
          return `/${leagueKey}/players/${p.slug}/vs/${typeSlug}`;
        }
      }
      const leagueBalls = comp === "IPL" ? p.iplBalls : p.pslBalls;
      if (leagueBalls >= 200 || (p.nameVerified && leagueBalls >= 30)) {
        return `/${leagueKey}/players/${p.slug}`;
      }
    }

    if (result.mode === "bowler_profile" && resolved.bowler) {
      const map = await getPlayersMapByCricsheetNames([resolved.bowler]);
      const p = map.get(resolved.bowler);
      if (!p) return undefined;
      if (!comp) {
        comp = p.pslBalls > p.iplBalls ? "PSL" : "IPL";
      }
      const leagueKey = comp.toLowerCase();
      const leagueBalls = comp === "IPL" ? p.iplBalls : p.pslBalls;
      if (leagueBalls >= 200 || (p.nameVerified && leagueBalls >= 30)) {
        return `/${leagueKey}/players/${p.slug}`;
      }
    }

    if (result.mode === "leaderboard") {
      if (!comp) comp = "IPL";
      const leagueKey = comp.toLowerCase();
      if (resolved.phase === "death" && resolved.metric === "economy") {
        return `/${leagueKey}/leaderboards/death-overs-economy`;
      }
      if (resolved.phase === "powerplay" && resolved.metric === "strike_rate") {
        return `/${leagueKey}/leaderboards/powerplay-strike-rate`;
      }
      if (resolved.phase === "middle" && resolved.metric === "economy") {
        return `/${leagueKey}/leaderboards/middle-overs-economy`;
      }
      if (!resolved.phase && resolved.metric === "runs") {
        return `/${leagueKey}/leaderboards/most-runs`;
      }
      if (!resolved.phase && resolved.metric === "strike_rate") {
        return `/${leagueKey}/leaderboards/best-strike-rate`;
      }
      if (!resolved.phase && resolved.metric === "average") {
        return `/${leagueKey}/leaderboards/best-average`;
      }
      if (!resolved.phase && resolved.metric === "wickets") {
        return `/${leagueKey}/leaderboards/most-wickets`;
      }
      // Closest existing leaderboard fallback when phase/metric exists (e.g. role-based)
      if (resolved.phase === "death") {
        return `/${leagueKey}/leaderboards/death-overs-economy`;
      }
      if (resolved.phase === "powerplay") {
        return `/${leagueKey}/leaderboards/powerplay-strike-rate`;
      }
      if (resolved.phase === "middle") {
        return `/${leagueKey}/leaderboards/middle-overs-economy`;
      }
      if (resolved.leaderboardRole === "bowler") {
        return `/${leagueKey}/leaderboards/most-wickets`;
      }
      if (resolved.leaderboardRole === "batter") {
        return `/${leagueKey}/leaderboards/most-runs`;
      }
    }
  } catch {
    return undefined;
  }

  return undefined;
}

const MATCHUP_CHUNK_SIZE = 5000;

export async function getSitemapManifest(): Promise<string[]> {
  const files = [
    "static",
    "ipl-players",
    "psl-players",
    "ipl-leaderboards",
    "psl-leaderboards",
  ];
  try {
    const db = await getDb();
    const res = await db.query<{ comp: string; cnt: string }>(
      "SELECT LOWER(competition) AS comp, COUNT(*)::INT AS cnt FROM mv_matchup_index GROUP BY LOWER(competition)"
    );
    for (const row of res.rows) {
      const chunks = Math.max(1, Math.ceil(Number(row.cnt) / MATCHUP_CHUNK_SIZE));
      for (let i = 0; i < chunks; i++) {
        files.push(`${row.comp}-matchups-${i}`);
      }
    }
  } catch {
    // fallback safely
  }
  return files;
}

export async function getSitemapUrls(
  name: string
): Promise<Array<{ loc: string; lastmod?: string }> | null> {
  const freshness = await getDataFreshness();
  const dataThrough = freshness.dataThrough || site.dataThrough;

  if (name === "static") {
    const STATIC_PATHS = [
      "",
      "/ipl",
      "/psl",
      "/ipl/players",
      "/psl/players",
      "/ipl/leaderboards",
      "/psl/leaderboards",
      "/methodology",
      "/about",
      "/contact",
      "/privacy",
      "/insights",
      ...INSIGHT_SLUGS.map((s) => `/insights/${s}`),
    ];
    return STATIC_PATHS.map((p) => ({
      loc: `${site.url}${p}`,
      lastmod: dataThrough,
    }));
  }

  if (name === "ipl-players" || name === "psl-players") {
    const comp = name.startsWith("ipl") ? "IPL" : "PSL";
    const leagueKey = comp.toLowerCase();
    const players = await getLeaguePlayers(comp, 2000);
    return players.map((p) => ({
      loc: `${site.url}/${leagueKey}/players/${p.slug}`,
      lastmod: dataThrough,
    }));
  }

  if (name === "ipl-leaderboards" || name === "psl-leaderboards") {
    const comp = name.startsWith("ipl") ? "IPL" : "PSL";
    const leagueKey = comp.toLowerCase();
    const seasons = await getLeagueSeasons(comp);
    const urls: Array<{ loc: string; lastmod?: string }> = [];
    for (const cfg of Object.values(LEADERBOARD_CONFIGS)) {
      urls.push({
        loc: `${site.url}/${leagueKey}/leaderboards/${cfg.slug}`,
        lastmod: dataThrough,
      });
      for (const s of seasons.slice(0, 5)) {
        urls.push({
          loc: `${site.url}/${leagueKey}/leaderboards/${cfg.slug}/${s}`,
          lastmod: dataThrough,
        });
      }
    }
    return urls;
  }

  const matchupChunk = name.match(/^(ipl|psl)-matchups-(\d+)$/);
  if (matchupChunk) {
    const leagueKey = matchupChunk[1];
    const comp = leagueKey.toUpperCase();
    const chunkIndex = Number(matchupChunk[2]);
    const offset = chunkIndex * MATCHUP_CHUNK_SIZE;
    const db = await getDb();
    const res = await db.query<{
      batter_slug: string;
      bowler_slug: string;
      last_match: string | null;
    }>(
      `SELECT b.slug AS batter_slug,
              w.slug AS bowler_slug,
              i.last_match
         FROM mv_matchup_index i
         JOIN players b ON b.cricsheet_name = i.batter
         JOIN players w ON w.cricsheet_name = i.bowler
        WHERE i.competition = $1
        ORDER BY i.balls_faced DESC
        LIMIT $2 OFFSET $3`,
      [comp, MATCHUP_CHUNK_SIZE, offset]
    );
    return res.rows.map((r) => ({
      loc: `${site.url}/${leagueKey}/matchups/${r.batter_slug}-vs-${r.bowler_slug}`,
      lastmod: r.last_match || dataThrough,
    }));
  }

  return null;
}
