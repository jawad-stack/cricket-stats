import {
  aggregateBatterProfile,
  aggregateBowlerProfile,
  aggregateLeaderboard,
  aggregateMatchup,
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
import { site, type LeagueKey } from "@/lib/site";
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
    ruleSummary: "Minimum 10 matches, ranked by total runs scored",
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
    ruleSummary: "Minimum 10 matches (run-outs excluded)",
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
  const outCol = isBowlerOnly ? "is_bowler_wicket" : "is_wicket";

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

export async function getPublicMatchup(
  league: string,
  pairSlug: string
) {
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

  const [stats, seasons, relatedRes] = await Promise.all([
    aggregateMatchup(
      {
        batter: pair.batter,
        bowler: pair.bowler,
        competition: parsedLeague.comp,
      },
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
  ]);

  const related = relatedRes.rows.map((r) => ({
    path: `/${parsedLeague.key}/matchups/${r.batter_slug}-vs-${r.bowler_slug}`,
    label: `${r.batter_name} vs ${r.bowler_name}`,
    ballsFaced: Number(r.balls_faced),
  }));

  return {
    league: parsedLeague,
    batterName: pair.batter_name,
    batterSlug: pair.batter_slug,
    bowlerName: pair.bowler_name,
    bowlerSlug: pair.bowler_slug,
    lastMatch: pair.last_match,
    stats,
    seasons,
    answer: matchupAnswer(
      stats.summary,
      { batterName: pair.batter_name, bowlerName: pair.bowler_name },
      parsedLeague.comp
    ),
    faq: matchupFaq(
      stats.summary,
      { batterName: pair.batter_name, bowlerName: pair.bowler_name },
      parsedLeague.comp
    ),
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

  const [vsTypes, seasons, topBatMatchups, topBowlMatchups] =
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
        bowling.summary.legalBowlerBalls > batting.summary.ballsFaced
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
    ]);

  const primaryIsBowling =
    bowling.summary.legalBowlerBalls > batting.summary.ballsFaced;

  return {
    league: parsedLeague,
    player,
    batting,
    bowling,
    primaryIsBowling,
    vsTypes: vsTypes.filter((v) => v.summary.ballsFaced > 0),
    seasons,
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
    faq: playerFaq(
      player.fullName,
      parsedLeague.comp,
      batting.summary,
      bowling.summary
    ),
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
  const [stats, seasons, topBowlersRes] = await Promise.all([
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
  ]);

  if (stats.summary.ballsFaced < 15) return null;

  return {
    league: parsedLeague,
    player,
    bowlingType: bt,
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
      ...(season ? { dateFrom: `${season}-01-01`, dateTo: `${season}-12-31` } : {}),
    },
    db
  );

  const entries = result.leaderboard ?? [];
  if (season && entries.length === 0) return null;

  const playerMap = await getPlayersMapByCricsheetNames(
    entries.map((e) => e.player)
  );
  const seasons = await getLeagueSeasons(parsedLeague.comp);

  const enrichedEntries = entries.map((e) => {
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

  const headingTitle = season
    ? `${parsedLeague.comp} ${season} ${cfg.title.toLowerCase()}`
    : `${parsedLeague.comp} ${cfg.title.toLowerCase()}`;

  return {
    league: parsedLeague,
    config: cfg,
    season,
    seasons,
    minMatches,
    minBalls,
    headingTitle,
    entries: enrichedEntries,
    answer: leaderboardAnswer(
      headingTitle,
      parsedLeague.comp,
      enrichedEntries,
      cfg.highlightKey,
      cfg.highlightSuffix ?? ""
    ),
  };
}

export async function getTopMatchupParams(limit = 300): Promise<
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

  const [countsRes, matchupsRes, players, seasons] = await Promise.all([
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
  ]);

  const counts = countsRes.rows[0];
  return {
    league: parsedLeague,
    matches: Number(counts?.matches ?? 0),
    balls: Number(counts?.balls ?? 0),
    minDate: counts?.min_d ?? "",
    maxDate: counts?.max_d ?? site.dataThrough,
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
  const comp =
    resolved.competition === "PSL" || resolved.competition === "IPL"
      ? resolved.competition
      : undefined;
  if (!comp) return undefined;
  const leagueKey = comp.toLowerCase();

  try {
    const db = await getDb();

    if (result.mode === "matchup" && resolved.batter && resolved.bowler) {
      const check = await db.query<{ batter_slug: string; bowler_slug: string }>(
        `SELECT b.slug AS batter_slug, w.slug AS bowler_slug
           FROM mv_matchup_index i
           JOIN players b ON b.cricsheet_name = i.batter
           JOIN players w ON w.cricsheet_name = i.bowler
          WHERE i.competition = $1 AND i.batter = $2 AND i.bowler = $3
          LIMIT 1`,
        [comp, resolved.batter, resolved.bowler]
      );
      if (check.rows[0]) {
        return `/${leagueKey}/matchups/${check.rows[0].batter_slug}-vs-${check.rows[0].bowler_slug}`;
      }
      return undefined;
    }

    if (result.mode === "batter_profile" && resolved.batter) {
      const map = await getPlayersMapByCricsheetNames([resolved.batter]);
      const p = map.get(resolved.batter);
      if (!p) return undefined;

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
      const leagueBalls = comp === "IPL" ? p.iplBalls : p.pslBalls;
      if (leagueBalls >= 200 || (p.nameVerified && leagueBalls >= 30)) {
        return `/${leagueKey}/players/${p.slug}`;
      }
    }

    if (result.mode === "leaderboard") {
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
    // fallback safely to static manifest if DB not migrated yet
  }
  return files;
}

export async function getSitemapUrls(
  name: string
): Promise<Array<{ loc: string; lastmod?: string }> | null> {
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
      "/insights/death-over-economy-ipl-leaders",
      "/insights/psl-left-arm-pace-scoring-rates",
      "/insights/ipl-powerplay-strike-rate-leaders",
    ];
    return STATIC_PATHS.map((p) => ({
      loc: `${site.url}${p}`,
      lastmod: site.dataThrough,
    }));
  }

  if (name === "ipl-players" || name === "psl-players") {
    const comp = name.startsWith("ipl") ? "IPL" : "PSL";
    const leagueKey = comp.toLowerCase();
    const players = await getLeaguePlayers(comp, 2000);
    return players.map((p) => ({
      loc: `${site.url}/${leagueKey}/players/${p.slug}`,
      lastmod: site.dataThrough,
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
        lastmod: site.dataThrough,
      });
      for (const s of seasons.slice(0, 5)) {
        urls.push({
          loc: `${site.url}/${leagueKey}/leaderboards/${cfg.slug}/${s}`,
          lastmod: site.dataThrough,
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
      lastmod: r.last_match || site.dataThrough,
    }));
  }

  return null;
}
