import { type Db, getDb } from "@/lib/db";
import type {
  AggregationResult,
  AggregationSummary,
  LeaderboardEntry,
  LeaderboardMetric,
  MatchPhase,
  PhaseBreakdownRow,
} from "@/types/cricket";

export interface BatterProfileParams {
  batter: string;
  bowlerArm?: "left" | "right";
  bowlerStyle?: "pace" | "spin";
  phase?: MatchPhase;
  competition?: string;
  format?: string;
  venue?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface MatchupParams {
  batter: string;
  bowler: string;
  phase?: MatchPhase;
  competition?: string;
  format?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface BowlerProfileParams {
  bowler: string;
  phase?: MatchPhase;
  competition?: string;
  format?: string;
  venue?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface LeaderboardParams {
  role: "batter" | "bowler";
  metric: LeaderboardMetric;
  sortOrder?: "desc" | "asc";
  minMatches?: number;
  minBalls?: number;
  limit?: number;
  bowlerArm?: "left" | "right";
  bowlerStyle?: "pace" | "spin";
  phase?: MatchPhase;
  competition?: string;
  format?: string;
  venue?: string;
  dateFrom?: string;
  dateTo?: string;
}

const PHASE_ORDER: Record<MatchPhase, number> = {
  powerplay: 0,
  middle: 1,
  death: 2,
};

export function formatOvers(legalBalls: number): string {
  const completedOvers = Math.floor(legalBalls / 6);
  const remainderBalls = legalBalls % 6;
  return `${completedOvers}.${remainderBalls}`;
}

function emptySummary(): AggregationSummary {
  return {
    runs: 0,
    ballsFaced: 0,
    legalBowlerBalls: 0,
    overs: "0.0",
    dismissals: 0,
    bowlerWickets: 0,
    battingStrikeRate: 0,
    battingAverage: null,
    bowlingEconomy: 0,
    bowlingAverage: null,
    bowlingStrikeRate: null,
    fours: 0,
    sixes: 0,
    dotBalls: 0,
    dotBallPct: 0,
    boundaryPct: 0,
    wides: 0,
    noballs: 0,
    totalDeliveries: 0,
  };
}

interface RawOverallRow {
  totalDeliveries: number | string;
  runs: number | string;
  ballsFaced: number | string;
  legalBowlerBalls: number | string;
  dismissals: number | string;
  bowlerWickets: number | string;
  fours: number | string;
  sixes: number | string;
  dotBalls: number | string;
  wides: number | string;
  noballs: number | string;
  battingStrikeRate: number | string;
  battingAverage: number | string | null;
  bowlingEconomy: number | string;
  bowlingAverage: number | string | null;
  bowlingStrikeRate: number | string | null;
  dotBallPct: number | string;
  boundaryPct: number | string;
}

interface RawPhaseRow {
  phase: string;
  runs: number | string;
  ballsFaced: number | string;
  legalBowlerBalls: number | string;
  dismissals: number | string;
  bowlerWickets: number | string;
  fours: number | string;
  sixes: number | string;
  battingStrikeRate: number | string;
  battingAverage: number | string | null;
  bowlingEconomy: number | string;
  bowlingAverage: number | string | null;
  bowlingStrikeRate: number | string | null;
  dotBallPct: number | string;
}

function toNullableNumber(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

interface RawGroupedRow extends RawOverallRow {
  phase: string | null;
  isOverall: number;
}

async function runAggregateQueries(
  database: Db,
  whereClause: string,
  whereParams: unknown[],
  isBowlingPrimary: boolean,
  batterNameForDismissal?: string
): Promise<{ summary: AggregationSummary; phaseBreakdown: PhaseBreakdownRow[] }> {
  const dismissalExpr = batterNameForDismissal
    ? `player_dismissed = $${whereParams.length + 1}`
    : "player_dismissed = batter";

  const runsCol = isBowlingPrimary ? `"runsConceded"` : `"runsScored"`;
  const ballsCol = isBowlingPrimary ? `"legalBowlerBalls"` : `"ballsFaced"`;
  const dotCol = isBowlingPrimary ? `"bowlerDotBalls"` : `"batterDotBalls"`;

  const sqlParams: unknown[] = batterNameForDismissal
    ? [...whereParams, batterNameForDismissal]
    : [...whereParams];

  const groupedSql = `
    WITH agg AS (
      SELECT
        phase AS "phase",
        GROUPING(phase) AS "isOverall",
        COUNT(*) AS "totalDeliveries",
        COALESCE(SUM(runs_batter), 0) AS "runsScored",
        COALESCE(SUM(runs_bowler), 0) AS "runsConceded",
        COALESCE(SUM(CASE WHEN is_batter_ball = 1 THEN 1 ELSE 0 END), 0) AS "ballsFaced",
        COALESCE(SUM(CASE WHEN is_bowler_ball = 1 THEN 1 ELSE 0 END), 0) AS "legalBowlerBalls",
        COALESCE(SUM(CASE WHEN ${dismissalExpr} THEN 1 ELSE 0 END), 0) AS "dismissals",
        COALESCE(SUM(CASE WHEN is_bowler_wicket = 1 THEN 1 ELSE 0 END), 0) AS "bowlerWickets",
        COALESCE(SUM(CASE WHEN is_four = 1 THEN 1 ELSE 0 END), 0) AS "fours",
        COALESCE(SUM(CASE WHEN is_six = 1 THEN 1 ELSE 0 END), 0) AS "sixes",
        COALESCE(SUM(CASE WHEN is_batter_ball = 1 AND runs_batter = 0 THEN 1 ELSE 0 END), 0) AS "batterDotBalls",
        COALESCE(SUM(CASE WHEN is_bowler_ball = 1 AND runs_bowler = 0 THEN 1 ELSE 0 END), 0) AS "bowlerDotBalls",
        COALESCE(SUM(CASE WHEN wides > 0 THEN 1 ELSE 0 END), 0) AS "wides",
        COALESCE(SUM(CASE WHEN noballs > 0 THEN 1 ELSE 0 END), 0) AS "noballs"
      FROM deliveries
      WHERE ${whereClause}
      GROUP BY GROUPING SETS ((), (phase))
    )
    SELECT
      "phase",
      "isOverall",
      "totalDeliveries",
      ${runsCol} AS "runs",
      "ballsFaced",
      "legalBowlerBalls",
      "dismissals",
      "bowlerWickets",
      "fours",
      "sixes",
      ${dotCol} AS "dotBalls",
      "wides",
      "noballs",
      CASE WHEN "ballsFaced" = 0 THEN 0::double precision ELSE ROUND(("runsScored" * 100.0 / "ballsFaced")::numeric, 2)::double precision END AS "battingStrikeRate",
      CASE WHEN "dismissals" = 0 THEN NULL::double precision ELSE ROUND(("runsScored" * 1.0 / "dismissals")::numeric, 2)::double precision END AS "battingAverage",
      CASE WHEN "legalBowlerBalls" = 0 THEN 0::double precision ELSE ROUND(("runsConceded" * 6.0 / "legalBowlerBalls")::numeric, 2)::double precision END AS "bowlingEconomy",
      CASE WHEN "bowlerWickets" = 0 THEN NULL::double precision ELSE ROUND(("runsConceded" * 1.0 / "bowlerWickets")::numeric, 2)::double precision END AS "bowlingAverage",
      CASE WHEN "bowlerWickets" = 0 THEN NULL::double precision ELSE ROUND(("legalBowlerBalls" * 1.0 / "bowlerWickets")::numeric, 2)::double precision END AS "bowlingStrikeRate",
      CASE WHEN ${ballsCol} = 0 THEN 0::double precision ELSE ROUND((${dotCol} * 100.0 / ${ballsCol})::numeric, 2)::double precision END AS "dotBallPct",
      CASE WHEN "ballsFaced" = 0 THEN 0::double precision ELSE ROUND((("fours" + "sixes") * 100.0 / "ballsFaced")::numeric, 2)::double precision END AS "boundaryPct"
    FROM agg
  `;

  const res = await database.query<RawGroupedRow>(groupedSql, sqlParams);
  const ov = res.rows.find((row) => Number(row.isOverall) === 1);

  if (!ov || Number(ov.totalDeliveries) === 0) {
    return { summary: emptySummary(), phaseBreakdown: [] };
  }

  const legalBowlerBalls = Number(ov.legalBowlerBalls);
  const summary: AggregationSummary = {
    runs: Number(ov.runs),
    ballsFaced: Number(ov.ballsFaced),
    legalBowlerBalls,
    overs: formatOvers(legalBowlerBalls),
    dismissals: Number(ov.dismissals),
    bowlerWickets: Number(ov.bowlerWickets),
    battingStrikeRate: Number(ov.battingStrikeRate),
    battingAverage: toNullableNumber(ov.battingAverage),
    bowlingEconomy: Number(ov.bowlingEconomy),
    bowlingAverage: toNullableNumber(ov.bowlingAverage),
    bowlingStrikeRate: toNullableNumber(ov.bowlingStrikeRate),
    fours: Number(ov.fours),
    sixes: Number(ov.sixes),
    dotBalls: Number(ov.dotBalls),
    dotBallPct: Number(ov.dotBallPct),
    boundaryPct: Number(ov.boundaryPct),
    wides: Number(ov.wides),
    noballs: Number(ov.noballs),
    totalDeliveries: Number(ov.totalDeliveries),
  };

  const phaseBreakdown: PhaseBreakdownRow[] = res.rows
    .filter(
      (row): row is RawGroupedRow & { phase: MatchPhase } =>
        Number(row.isOverall) === 0 &&
        (row.phase === "powerplay" || row.phase === "middle" || row.phase === "death")
    )
    .map((row) => ({
      phase: row.phase,
      runs: Number(row.runs),
      balls: isBowlingPrimary
        ? Number(row.legalBowlerBalls)
        : Number(row.ballsFaced),
      dismissals: isBowlingPrimary
        ? Number(row.bowlerWickets)
        : Number(row.dismissals),
      strikeRate: isBowlingPrimary
        ? toNullableNumber(row.bowlingStrikeRate) ?? 0
        : Number(row.battingStrikeRate),
      average: isBowlingPrimary
        ? toNullableNumber(row.bowlingAverage)
        : toNullableNumber(row.battingAverage),
      economy: Number(row.bowlingEconomy),
      fours: Number(row.fours),
      sixes: Number(row.sixes),
      dotBallPct: Number(row.dotBallPct),
    }))
    .sort((a, b) => PHASE_ORDER[a.phase] - PHASE_ORDER[b.phase]);

  return { summary, phaseBreakdown };
}

export async function aggregateBatterProfile(
  params: BatterProfileParams,
  db?: Db
): Promise<AggregationResult> {
  const database = db ?? (await getDb());

  const conditions: string[] = ["batter = $1"];
  const whereParams: unknown[] = [params.batter];
  const matchFilter: Record<string, unknown> = {
    batter: params.batter,
  };

  if (params.bowlerArm) {
    whereParams.push(params.bowlerArm);
    conditions.push(`bowler_arm = $${whereParams.length}`);
    matchFilter.bowler_arm = params.bowlerArm;
  }
  if (params.bowlerStyle) {
    whereParams.push(params.bowlerStyle);
    conditions.push(`bowler_style = $${whereParams.length}`);
    matchFilter.bowler_style = params.bowlerStyle;
  }
  if (params.phase) {
    whereParams.push(params.phase);
    conditions.push(`phase = $${whereParams.length}`);
    matchFilter.phase = params.phase;
  }
  if (params.competition) {
    const upperComp = params.competition.toUpperCase();
    whereParams.push(upperComp);
    conditions.push(`UPPER(competition) = $${whereParams.length}`);
    matchFilter.competition = upperComp;
  }
  if (params.format) {
    const upperFormat = params.format.toUpperCase();
    whereParams.push(upperFormat);
    conditions.push(`UPPER(format) = $${whereParams.length}`);
    matchFilter.format = upperFormat;
  }
  if (params.venue) {
    whereParams.push(params.venue);
    conditions.push(`STRPOS(LOWER(venue), LOWER($${whereParams.length})) > 0`);
    matchFilter.venue = params.venue;
  }
  if (params.dateFrom) {
    whereParams.push(params.dateFrom);
    conditions.push(`date >= $${whereParams.length}`);
    matchFilter.date_from = params.dateFrom;
  }
  if (params.dateTo) {
    whereParams.push(params.dateTo);
    conditions.push(`date <= $${whereParams.length}`);
    matchFilter.date_to = params.dateTo;
  }

  const { summary, phaseBreakdown } = await runAggregateQueries(
    database,
    conditions.join(" AND "),
    whereParams,
    false,
    params.batter
  );

  return {
    mode: "batter_profile",
    subject: {
      batter: params.batter,
      bowlerArm: params.bowlerArm,
      bowlerStyle: params.bowlerStyle,
      phase: params.phase,
      competition: params.competition?.toUpperCase(),
      format: params.format?.toUpperCase(),
      venue: params.venue,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
    },
    matchFilter,
    summary,
    phaseBreakdown,
    isSmallSample: summary.totalDeliveries > 0 && summary.ballsFaced < 30,
  };
}

export async function aggregateMatchup(
  params: MatchupParams,
  db?: Db
): Promise<AggregationResult> {
  const database = db ?? (await getDb());

  const conditions: string[] = ["batter = $1", "bowler = $2"];
  const whereParams: unknown[] = [params.batter, params.bowler];
  const matchFilter: Record<string, unknown> = {
    batter: params.batter,
    bowler: params.bowler,
  };

  if (params.phase) {
    whereParams.push(params.phase);
    conditions.push(`phase = $${whereParams.length}`);
    matchFilter.phase = params.phase;
  }
  if (params.competition) {
    const upperComp = params.competition.toUpperCase();
    whereParams.push(upperComp);
    conditions.push(`UPPER(competition) = $${whereParams.length}`);
    matchFilter.competition = upperComp;
  }
  if (params.format) {
    const upperFormat = params.format.toUpperCase();
    whereParams.push(upperFormat);
    conditions.push(`UPPER(format) = $${whereParams.length}`);
    matchFilter.format = upperFormat;
  }
  if (params.dateFrom) {
    whereParams.push(params.dateFrom);
    conditions.push(`date >= $${whereParams.length}`);
    matchFilter.date_from = params.dateFrom;
  }
  if (params.dateTo) {
    whereParams.push(params.dateTo);
    conditions.push(`date <= $${whereParams.length}`);
    matchFilter.date_to = params.dateTo;
  }

  const { summary, phaseBreakdown } = await runAggregateQueries(
    database,
    conditions.join(" AND "),
    whereParams,
    false,
    params.batter
  );

  return {
    mode: "matchup",
    subject: {
      batter: params.batter,
      bowler: params.bowler,
      phase: params.phase,
      competition: params.competition?.toUpperCase(),
      format: params.format?.toUpperCase(),
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
    },
    matchFilter,
    summary,
    phaseBreakdown,
    isSmallSample: summary.totalDeliveries > 0 && summary.ballsFaced < 30,
  };
}

export async function aggregateBowlerProfile(
  params: BowlerProfileParams,
  db?: Db
): Promise<AggregationResult> {
  const database = db ?? (await getDb());

  const conditions: string[] = ["bowler = $1"];
  const whereParams: unknown[] = [params.bowler];
  const matchFilter: Record<string, unknown> = {
    bowler: params.bowler,
  };

  if (params.phase) {
    whereParams.push(params.phase);
    conditions.push(`phase = $${whereParams.length}`);
    matchFilter.phase = params.phase;
  }
  if (params.competition) {
    const upperComp = params.competition.toUpperCase();
    whereParams.push(upperComp);
    conditions.push(`UPPER(competition) = $${whereParams.length}`);
    matchFilter.competition = upperComp;
  }
  if (params.format) {
    const upperFormat = params.format.toUpperCase();
    whereParams.push(upperFormat);
    conditions.push(`UPPER(format) = $${whereParams.length}`);
    matchFilter.format = upperFormat;
  }
  if (params.venue) {
    whereParams.push(params.venue);
    conditions.push(`STRPOS(LOWER(venue), LOWER($${whereParams.length})) > 0`);
    matchFilter.venue = params.venue;
  }
  if (params.dateFrom) {
    whereParams.push(params.dateFrom);
    conditions.push(`date >= $${whereParams.length}`);
    matchFilter.date_from = params.dateFrom;
  }
  if (params.dateTo) {
    whereParams.push(params.dateTo);
    conditions.push(`date <= $${whereParams.length}`);
    matchFilter.date_to = params.dateTo;
  }

  const { summary, phaseBreakdown } = await runAggregateQueries(
    database,
    conditions.join(" AND "),
    whereParams,
    true
  );

  return {
    mode: "bowler_profile",
    subject: {
      bowler: params.bowler,
      phase: params.phase,
      competition: params.competition?.toUpperCase(),
      format: params.format?.toUpperCase(),
      venue: params.venue,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
    },
    matchFilter,
    summary,
    phaseBreakdown,
    isSmallSample: summary.totalDeliveries > 0 && summary.legalBowlerBalls < 30,
  };
}

interface RawLeaderboardRow {
  player: string;
  matches: number | string;
  runs: number | string;
  balls: number | string;
  dismissals: number | string;
  strikeRate: number | string | null;
  average: number | string | null;
  economy: number | string;
  fours: number | string;
  sixes: number | string;
  dotBallPct: number | string;
}

function getDefaultSortOrder(
  role: "batter" | "bowler",
  metric: LeaderboardMetric
): "desc" | "asc" {
  if (metric === "economy") return "asc";
  if (role === "bowler" && (metric === "average" || metric === "strike_rate")) {
    return "asc";
  }
  return "desc";
}

function getOrderColumn(
  role: "batter" | "bowler",
  metric: LeaderboardMetric
): string {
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

export async function aggregateLeaderboard(
  params: LeaderboardParams,
  db?: Db
): Promise<AggregationResult> {
  const database = db ?? (await getDb());
  const isBowler = params.role === "bowler";
  const groupCol = isBowler ? "bowler" : "batter";
  const limit = Math.max(1, Math.min(25, params.limit ?? 10));
  const sortOrder = params.sortOrder ?? getDefaultSortOrder(params.role, params.metric);
  const sortDirSql = sortOrder === "asc" ? "ASC" : "DESC";
  const orderCol = getOrderColumn(params.role, params.metric);

  const conditions: string[] = [`${groupCol} IS NOT NULL`, `${groupCol} <> ''`];
  const whereParams: unknown[] = [];
  const matchFilter: Record<string, unknown> = {
    role: params.role,
    metric: params.metric,
    sort_order: sortOrder,
    limit,
  };

  if (!isBowler && params.bowlerArm) {
    whereParams.push(params.bowlerArm);
    conditions.push(`bowler_arm = $${whereParams.length}`);
    matchFilter.bowler_arm = params.bowlerArm;
  }
  if (!isBowler && params.bowlerStyle) {
    whereParams.push(params.bowlerStyle);
    conditions.push(`bowler_style = $${whereParams.length}`);
    matchFilter.bowler_style = params.bowlerStyle;
  }
  if (params.phase) {
    whereParams.push(params.phase);
    conditions.push(`phase = $${whereParams.length}`);
    matchFilter.phase = params.phase;
  }
  if (params.competition) {
    const upperComp = params.competition.toUpperCase();
    whereParams.push(upperComp);
    conditions.push(`UPPER(competition) = $${whereParams.length}`);
    matchFilter.competition = upperComp;
  }
  if (params.format) {
    const upperFormat = params.format.toUpperCase();
    whereParams.push(upperFormat);
    conditions.push(`UPPER(format) = $${whereParams.length}`);
    matchFilter.format = upperFormat;
  }
  if (params.venue) {
    whereParams.push(params.venue);
    conditions.push(`STRPOS(LOWER(venue), LOWER($${whereParams.length})) > 0`);
    matchFilter.venue = params.venue;
  }
  if (params.dateFrom) {
    whereParams.push(params.dateFrom);
    conditions.push(`date >= $${whereParams.length}`);
    matchFilter.date_from = params.dateFrom;
  }
  if (params.dateTo) {
    whereParams.push(params.dateTo);
    conditions.push(`date <= $${whereParams.length}`);
    matchFilter.date_to = params.dateTo;
  }

  const outerFilters: string[] = [];
  if (params.minMatches && params.minMatches > 0) {
    whereParams.push(params.minMatches);
    outerFilters.push(`"matches" >= $${whereParams.length}`);
    matchFilter.min_matches = params.minMatches;
  }
  if (params.minBalls && params.minBalls > 0) {
    whereParams.push(params.minBalls);
    outerFilters.push(`"balls" >= $${whereParams.length}`);
    matchFilter.min_balls = params.minBalls;
  }

  if (params.metric === "average") {
    outerFilters.push(`"average" IS NOT NULL`);
  } else if (isBowler && params.metric === "strike_rate") {
    outerFilters.push(`"strikeRate" IS NOT NULL`);
  } else if (params.metric === "economy") {
    outerFilters.push(`"balls" > 0`);
  }

  whereParams.push(limit);
  const limitParam = `$${whereParams.length}`;

  const runsExpr = isBowler ? "COALESCE(SUM(runs_bowler), 0)" : "COALESCE(SUM(runs_batter), 0)";
  const ballsExpr = isBowler
    ? "COALESCE(SUM(CASE WHEN is_bowler_ball = 1 THEN 1 ELSE 0 END), 0)"
    : "COALESCE(SUM(CASE WHEN is_batter_ball = 1 THEN 1 ELSE 0 END), 0)";
  const dismissalsExpr = isBowler
    ? "COALESCE(SUM(CASE WHEN is_bowler_wicket = 1 THEN 1 ELSE 0 END), 0)"
    : "COALESCE(SUM(CASE WHEN player_dismissed = batter THEN 1 ELSE 0 END), 0)";
  const dotExpr = isBowler
    ? "COALESCE(SUM(CASE WHEN is_bowler_ball = 1 AND runs_bowler = 0 THEN 1 ELSE 0 END), 0)"
    : "COALESCE(SUM(CASE WHEN is_batter_ball = 1 AND runs_batter = 0 THEN 1 ELSE 0 END), 0)";

  const outerWhereClause =
    outerFilters.length > 0 ? `WHERE ${outerFilters.join(" AND ")}` : "";

  const sql = `
    WITH grouped AS (
      SELECT
        ${groupCol} AS "player",
        COUNT(DISTINCT match_id) AS "matches",
        ${runsExpr} AS "runs",
        ${ballsExpr} AS "balls",
        ${dismissalsExpr} AS "dismissals",
        COALESCE(SUM(CASE WHEN is_four = 1 THEN 1 ELSE 0 END), 0) AS "fours",
        COALESCE(SUM(CASE WHEN is_six = 1 THEN 1 ELSE 0 END), 0) AS "sixes",
        ${dotExpr} AS "dotBalls"
      FROM deliveries
      WHERE ${conditions.join(" AND ")}
      GROUP BY ${groupCol}
    ),
    computed AS (
      SELECT
        "player",
        "matches",
        "runs",
        "balls",
        "dismissals",
        "fours",
        "sixes",
        ${
          isBowler
            ? `CASE WHEN "dismissals" = 0 THEN NULL::double precision ELSE ROUND(("balls" * 1.0 / "dismissals")::numeric, 2)::double precision END AS "strikeRate"`
            : `CASE WHEN "balls" = 0 THEN 0::double precision ELSE ROUND(("runs" * 100.0 / "balls")::numeric, 2)::double precision END AS "strikeRate"`
        },
        CASE WHEN "dismissals" = 0 THEN NULL::double precision ELSE ROUND(("runs" * 1.0 / "dismissals")::numeric, 2)::double precision END AS "average",
        CASE WHEN "balls" = 0 THEN 0::double precision ELSE ROUND(("runs" * 6.0 / "balls")::numeric, 2)::double precision END AS "economy",
        CASE WHEN "balls" = 0 THEN 0::double precision ELSE ROUND(("dotBalls" * 100.0 / "balls")::numeric, 2)::double precision END AS "dotBallPct"
      FROM grouped
    )
    SELECT *
    FROM computed
    ${outerWhereClause}
    ORDER BY ${orderCol} ${sortDirSql} NULLS LAST, ${isBowler ? '"economy" ASC' : '"strikeRate" DESC'}, "runs" DESC, "player" ASC
    LIMIT ${limitParam}
  `;

  const res = await database.query<RawLeaderboardRow>(sql, whereParams);
  const leaderboard: LeaderboardEntry[] = res.rows.map((row, idx) => {
    const balls = Number(row.balls);
    return {
      rank: idx + 1,
      player: row.player,
      matches: Number(row.matches),
      runs: Number(row.runs),
      balls,
      overs: formatOvers(balls),
      dismissals: Number(row.dismissals),
      strikeRate: toNullableNumber(row.strikeRate) ?? 0,
      average: toNullableNumber(row.average),
      economy: Number(row.economy),
      fours: Number(row.fours),
      sixes: Number(row.sixes),
      dotBallPct: Number(row.dotBallPct),
    };
  });

  if (leaderboard.length === 0) {
    return {
      mode: "leaderboard",
      subject: {
        bowlerArm: params.bowlerArm,
        bowlerStyle: params.bowlerStyle,
        phase: params.phase,
        format: params.format?.toUpperCase(),
        venue: params.venue,
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
      },
      matchFilter,
      summary: emptySummary(),
      phaseBreakdown: [],
      leaderboard: [],
      leaderboardMeta: {
        role: params.role,
        metric: params.metric,
        sortOrder,
        minMatches: params.minMatches,
        minBalls: params.minBalls,
        limit,
      },
      isSmallSample: false,
    };
  }

  const leader = leaderboard[0];
  const leaderProfile = isBowler
    ? await aggregateBowlerProfile(
        {
          bowler: leader.player,
          phase: params.phase,
          competition: params.competition,
          format: params.format,
          venue: params.venue,
          dateFrom: params.dateFrom,
          dateTo: params.dateTo,
        },
        database
      )
    : await aggregateBatterProfile(
        {
          batter: leader.player,
          bowlerArm: params.bowlerArm,
          bowlerStyle: params.bowlerStyle,
          phase: params.phase,
          competition: params.competition,
          format: params.format,
          venue: params.venue,
          dateFrom: params.dateFrom,
          dateTo: params.dateTo,
        },
        database
      );

  return {
    mode: "leaderboard",
    subject: {
      batter: isBowler ? undefined : leader.player,
      bowler: isBowler ? leader.player : undefined,
      bowlerArm: params.bowlerArm,
      bowlerStyle: params.bowlerStyle,
      phase: params.phase,
      competition: params.competition?.toUpperCase(),
      format: params.format?.toUpperCase(),
      venue: params.venue,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
    },
    matchFilter,
    summary: leaderProfile.summary,
    phaseBreakdown: leaderProfile.phaseBreakdown,
    leaderboard,
    leaderboardMeta: {
      role: params.role,
      metric: params.metric,
      sortOrder,
      minMatches: params.minMatches,
      minBalls: params.minBalls,
      limit,
    },
    isSmallSample: leader.balls > 0 && leader.balls < 30,
  };
}
