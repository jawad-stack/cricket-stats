import { aggregateLeaderboard } from "@/lib/aggregations";
import { fmtNum } from "@/lib/answers";
import { getDb } from "@/lib/db";
import { getPlayersMapByCricsheetNames } from "@/lib/public-stats";
import { site } from "@/lib/site";

export interface InsightRow {
  rank: number;
  player: string;
  slug?: string;
  matches: number;
  runs: number;
  balls: number;
  dismissals: number;
  strikeRate: number;
  economy: number;
  dotBallPct: number;
}

export interface InsightStoryData {
  slug: string;
  title: string;
  league: "IPL" | "PSL";
  leagueKey: "ipl" | "psl";
  headlineAnswer: string;
  datePublished: string;
  dateModified: string;
  sections: Array<{ heading: string; answer: string }>;
  rows: InsightRow[];
  faq: Array<{ q: string; a: string }>;
  ruleNote: string;
  metricFocus: "economy" | "strike_rate";
}

export const INSIGHT_SLUGS = [
  "death-over-economy-ipl-leaders",
  "psl-left-arm-pace-scoring-rates",
  "ipl-powerplay-strike-rate-leaders",
] as const;

export function verifyGeneratedNumbersInTable(
  generatedText: string,
  tableData: unknown
): boolean {
  const allowedTokens = new Set<string>();
  const jsonStr = JSON.stringify(tableData);
  for (const m of jsonStr.matchAll(/\b\d+(?:\.\d+)?\b/g)) {
    allowedTokens.add(m[0]);
    const asNum = Number(m[0]);
    if (Number.isFinite(asNum)) {
      allowedTokens.add(String(asNum));
      allowedTokens.add(asNum.toFixed(1));
      allowedTokens.add(asNum.toFixed(2));
    }
  }
  // Structural constants allowed in framing (e.g., phases / sample dates)
  for (const safe of ["1", "2", "3", "4", "5", "6", "7", "10", "15", "16", "20", "30", "120", "300", "2008", "2016", "2026"]) {
    allowedTokens.add(safe);
  }

  const found = generatedText.match(/\b\d+(?:\.\d+)?\b/g) ?? [];
  return found.every((num) => allowedTokens.has(num));
}

export async function getInsightStory(
  slug: string
): Promise<InsightStoryData | null> {
  const db = await getDb();

  if (slug === "death-over-economy-ipl-leaders") {
    const res = await aggregateLeaderboard(
      {
        role: "bowler",
        metric: "economy",
        sortOrder: "asc",
        phase: "death",
        competition: "IPL",
        minMatches: 20,
        minBalls: 300,
        limit: 15,
      },
      db
    );
    const entries = res.leaderboard ?? [];
    if (entries.length === 0) return null;
    const pMap = await getPlayersMapByCricsheetNames(entries.map((e) => e.player));
    const rows: InsightRow[] = entries.map((e) => {
      const p = pMap.get(e.player);
      return {
        rank: e.rank,
        player: p?.fullName ?? e.player,
        slug: p?.slug,
        matches: e.matches,
        runs: e.runs,
        balls: e.balls,
        dismissals: e.dismissals,
        strikeRate: e.strikeRate,
        economy: e.economy,
        dotBallPct: e.dotBallPct,
      };
    });
    const top = rows[0];
    const second = rows[1] ?? rows[0];
    return {
      slug,
      title: "Death-over economy: the tightest IPL bowlers (min 300 balls)",
      league: "IPL",
      leagueKey: "ipl",
      headlineAnswer: `${top.player} leads qualified IPL death-over bowlers (overs 16–20, minimum 20 matches and 300 legal balls) with an economy rate of ${fmtNum(top.economy)} across ${top.balls} deliveries, ahead of ${second.player} at ${fmtNum(second.economy)}.`,
      datePublished: "2026-12-17",
      dateModified: site.dataThrough,
      ruleNote: "Overs 16–20 · Minimum 20 matches and 300 legal balls · Wides/no-balls conceded charged to bowler, run-outs excluded from wickets.",
      metricFocus: "economy",
      sections: [
        {
          heading: "Who owns the lowest death-over economy in IPL history?",
          answer: `${top.player} sets the benchmark at ${fmtNum(top.economy)} runs per over across ${top.matches} IPL matches (${top.runs} runs conceded off ${top.balls} balls, ${top.dismissals} bowler wickets).`,
        },
        {
          heading: "How do dot balls separate the best closing bowlers?",
          answer: `Across overs 16–20, ${top.player} produces a ${fmtNum(top.dotBallPct, 1)}% dot-ball rate while ${second.player} sits at ${fmtNum(second.dotBallPct, 1)}% with an economy of ${fmtNum(second.economy)}.`,
        },
      ],
      rows,
      faq: [
        {
          q: "Which bowler has the lowest death-over economy in the IPL (min 300 balls)?",
          a: `${top.player} at ${fmtNum(top.economy)} runs per over across ${top.balls} deliveries in overs 16–20.`,
        },
        {
          q: "How many wickets did the economy leader take at the death?",
          a: `${top.player} recorded ${top.dismissals} bowler wickets in death overs across ${top.matches} matches.`,
        },
        {
          q: "Where does this IPL death-overs data come from?",
          a: `Calculated directly in PostgreSQL from Cricsheet ball-by-ball records up to ${site.dataThrough}.`,
        },
      ],
    };
  }

  if (slug === "psl-left-arm-pace-scoring-rates") {
    const res = await aggregateLeaderboard(
      {
        role: "batter",
        metric: "strike_rate",
        sortOrder: "desc",
        bowlerArm: "left",
        bowlerStyle: "pace",
        competition: "PSL",
        minMatches: 15,
        minBalls: 100,
        limit: 15,
      },
      db
    );
    const entries = res.leaderboard ?? [];
    if (entries.length === 0) return null;
    const pMap = await getPlayersMapByCricsheetNames(entries.map((e) => e.player));
    const rows: InsightRow[] = entries.map((e) => {
      const p = pMap.get(e.player);
      return {
        rank: e.rank,
        player: p?.fullName ?? e.player,
        slug: p?.slug,
        matches: e.matches,
        runs: e.runs,
        balls: e.balls,
        dismissals: e.dismissals,
        strikeRate: e.strikeRate,
        economy: e.economy,
        dotBallPct: e.dotBallPct,
      };
    });
    const top = rows[0];
    const second = rows[1] ?? rows[0];
    return {
      slug,
      title: "Who scores fastest against left-arm pace in the PSL?",
      league: "PSL",
      leagueKey: "psl",
      headlineAnswer: `${top.player} leads qualified PSL batters against left-arm pace (minimum 15 matches and 100 balls) with a strike rate of ${fmtNum(top.strikeRate, 1)} (${top.runs} runs off ${top.balls} balls), followed by ${second.player} at ${fmtNum(second.strikeRate, 1)}.`,
      datePublished: "2026-12-17",
      dateModified: site.dataThrough,
      ruleNote: "Facing left-arm pace · Minimum 15 matches and 100 batter balls faced (wides excluded).",
      metricFocus: "strike_rate",
      sections: [
        {
          heading: "Which PSL batter dominates left-arm quick bowlers?",
          answer: `${top.player} strikes at ${fmtNum(top.strikeRate, 1)} against left-arm pace across ${top.matches} PSL matches while averaging ${top.dismissals > 0 ? fmtNum(top.runs / top.dismissals) : "—"}.`,
        },
        {
          heading: "Does aggressive scoring come with higher dot-ball pressure?",
          answer: `${top.player} limits dots against left-arm pace to ${fmtNum(top.dotBallPct, 1)}% across ${top.balls} deliveries faced, compared with ${fmtNum(second.dotBallPct, 1)}% for ${second.player}.`,
        },
      ],
      rows,
      faq: [
        {
          q: "Who has the highest PSL batting strike rate against left-arm pace?",
          a: `${top.player} at ${fmtNum(top.strikeRate, 1)} (minimum 100 balls faced).`,
        },
        {
          q: "How are wides counted in batting strike rates?",
          a: "Wides are excluded from batter balls faced under T20 scorecard rules.",
        },
        {
          q: "Which PSL bowlers are included under left-arm pace?",
          a: "All PSL left-arm fast and medium-fast bowlers classified in the Cricket Insights Studio bowler metadata register.",
        },
      ],
    };
  }

  if (slug === "ipl-powerplay-strike-rate-leaders") {
    const res = await aggregateLeaderboard(
      {
        role: "batter",
        metric: "strike_rate",
        sortOrder: "desc",
        phase: "powerplay",
        competition: "IPL",
        minMatches: 20,
        minBalls: 200,
        limit: 15,
      },
      db
    );
    const entries = res.leaderboard ?? [];
    if (entries.length === 0) return null;
    const pMap = await getPlayersMapByCricsheetNames(entries.map((e) => e.player));
    const rows: InsightRow[] = entries.map((e) => {
      const p = pMap.get(e.player);
      return {
        rank: e.rank,
        player: p?.fullName ?? e.player,
        slug: p?.slug,
        matches: e.matches,
        runs: e.runs,
        balls: e.balls,
        dismissals: e.dismissals,
        strikeRate: e.strikeRate,
        economy: e.economy,
        dotBallPct: e.dotBallPct,
      };
    });
    const top = rows[0];
    const second = rows[1] ?? rows[0];
    return {
      slug,
      title: "IPL Powerplay pace-setters (overs 1–6)",
      league: "IPL",
      leagueKey: "ipl",
      headlineAnswer: `${top.player} tops IPL Powerplay strike rate rankings (overs 1–6, minimum 20 matches and 200 balls) at ${fmtNum(top.strikeRate, 1)} (${top.runs} runs off ${top.balls} balls), ahead of ${second.player} at ${fmtNum(second.strikeRate, 1)}.`,
      datePublished: "2026-12-17",
      dateModified: site.dataThrough,
      ruleNote: "Overs 1–6 · Minimum 20 matches and 200 balls faced · Wides excluded.",
      metricFocus: "strike_rate",
      sections: [
        {
          heading: "Who attacks the IPL Powerplay fastest?",
          answer: `${top.player} has struck at ${fmtNum(top.strikeRate, 1)} across ${top.matches} IPL matches inside overs 1–6 (${top.runs} runs, ${top.dismissals} dismissals).`,
        },
        {
          heading: "How low can top Powerplay hitters keep dot balls?",
          answer: `${top.player} keeps Powerplay dot balls to ${fmtNum(top.dotBallPct, 1)}% while ${second.player} records a ${fmtNum(second.dotBallPct, 1)}% dot-ball rate.`,
        },
      ],
      rows,
      faq: [
        {
          q: "Who has the highest Powerplay strike rate in the IPL (min 200 balls)?",
          a: `${top.player} at ${fmtNum(top.strikeRate, 1)}.`,
        },
        {
          q: "Which overs count as the IPL Powerplay?",
          a: "Overs 1 through 6 of each T20 innings.",
        },
        {
          q: "Through which date does this IPL data extend?",
          a: `Cricsheet ball-by-ball records up to ${site.dataThrough}.`,
        },
      ],
    };
  }

  return null;
}
