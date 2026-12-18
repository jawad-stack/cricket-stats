import type {
  AggregationSummary,
  LeaderboardEntry,
  PhaseBreakdownRow,
} from "@/types/cricket";

const f1 = (n: number) => Number(n).toFixed(1).replace(/\.0$/, "");
const f2 = (n: number) => Number(n).toFixed(2).replace(/\.00$/, "");

const PHASE_NAMES: Record<PhaseBreakdownRow["phase"], string> = {
  powerplay: "the powerplay (overs 1–6)",
  middle: "the middle overs (7–15)",
  death: "the death overs (16–20)",
};

export function matchupTakeaways(
  s: AggregationSummary,
  byPhase: PhaseBreakdownRow[],
  bySeason: Array<{ season: string; runs: number; balls: number; dismissals: number }>,
  names: { batterName: string; bowlerName: string },
  comp: string,
  batterOverall?: AggregationSummary | null
): string[] {
  const out: string[] = [];
  const phases = byPhase.filter((x) => x.balls >= 6);

  if (phases.length >= 2) {
    const fast = [...phases].sort((a, b) => b.strikeRate - a.strikeRate)[0];
    out.push(
      `${names.batterName} scores fastest against ${names.bowlerName} in ${PHASE_NAMES[fast.phase]}: ${fast.runs} runs off ${fast.balls} balls (SR ${f1(fast.strikeRate)}).`
    );
  }

  if (s.dismissals > 0) {
    out.push(
      `${names.bowlerName} has dismissed ${names.batterName} ${s.dismissals} time${s.dismissals > 1 ? "s" : ""} — once every ${f1(s.ballsFaced / s.dismissals)} balls.`
    );
  } else if (s.ballsFaced >= 30) {
    out.push(
      `${names.bowlerName} has not dismissed ${names.batterName} across ${s.ballsFaced} balls in the ${comp}.`
    );
  }

  if (batterOverall?.battingStrikeRate && s.ballsFaced > 0) {
    const diff = s.battingStrikeRate - batterOverall.battingStrikeRate;
    if (Math.abs(diff) >= 5) {
      out.push(
        `That strike rate is ${f1(Math.abs(diff))} ${diff > 0 ? "higher" : "lower"} than ${names.batterName}'s overall ${comp} strike rate of ${f1(batterOverall.battingStrikeRate)}.`
      );
    }
  }

  const recent = [...bySeason]
    .filter((x) => x.balls > 0)
    .sort((a, b) => a.season.localeCompare(b.season))
    .slice(-3);
  if (recent.length >= 2) {
    const agg = recent.reduce(
      (acc, cur) => ({
        runs: acc.runs + cur.runs,
        balls: acc.balls + cur.balls,
        outs: acc.outs + cur.dismissals,
      }),
      { runs: 0, balls: 0, outs: 0 }
    );
    out.push(
      `Across their last ${recent.length} seasons with deliveries (${recent[0].season}–${recent[recent.length - 1].season}): ${agg.runs} runs off ${agg.balls} balls, ${agg.outs} dismissal${agg.outs === 1 ? "" : "s"}.`
    );
  }

  if (s.ballsFaced >= 30) {
    out.push(
      `${f1(s.boundaryPct)}% of balls go for a boundary and ${f1(s.dotBallPct)}% are dot balls.`
    );
  }

  return out.slice(0, 4);
}

export function playerTakeaways(opts: {
  playerName: string;
  comp: string;
  primaryIsBowling: boolean;
  vsTypes: Array<{ label: string; summary: AggregationSummary }>;
  byPhase: PhaseBreakdownRow[];
  bySeason: Array<{
    season: string;
    runs: number;
    balls: number;
    dismissals: number;
    economy: number;
    strikeRate: number;
  }>;
  toughestRival?: { name: string; dismissals: number } | null;
}): string[] {
  const out: string[] = [];
  const { playerName, comp, primaryIsBowling, vsTypes, byPhase, bySeason, toughestRival } =
    opts;

  const qualifiedTypes = vsTypes.filter((x) => x.summary.ballsFaced >= 60);
  if (!primaryIsBowling && qualifiedTypes.length >= 2) {
    const best = [...qualifiedTypes].sort(
      (a, b) => b.summary.battingStrikeRate - a.summary.battingStrikeRate
    )[0];
    const worst = [...qualifiedTypes].sort(
      (a, b) => a.summary.battingStrikeRate - b.summary.battingStrikeRate
    )[0];
    out.push(
      `${playerName} scores fastest against ${best.label.toLowerCase()} (SR ${f1(best.summary.battingStrikeRate)}) and slowest against ${worst.label.toLowerCase()} (SR ${f1(worst.summary.battingStrikeRate)}).`
    );
  }

  const phases = byPhase.filter((x) => x.balls >= 60);
  if (phases.length > 0) {
    if (primaryIsBowling) {
      const tightest = [...phases].sort((a, b) => a.economy - b.economy)[0];
      out.push(
        `Most economical phase for ${playerName} is ${PHASE_NAMES[tightest.phase]}: economy ${f2(tightest.economy)} across ${tightest.balls} balls (${tightest.dismissals} wickets).`
      );
    } else {
      const top = [...phases].sort((a, b) => b.strikeRate - a.strikeRate)[0];
      out.push(
        `Highest-scoring phase for ${playerName} is ${PHASE_NAMES[top.phase]}: ${top.runs} runs at a strike rate of ${f1(top.strikeRate)}.`
      );
    }
  }

  const seasons = bySeason.filter((x) => x.balls >= 60);
  if (seasons.length >= 2) {
    if (primaryIsBowling) {
      const bestSeason = [...seasons].sort((a, b) => b.dismissals - a.dismissals || a.economy - b.economy)[0];
      out.push(
        `Best ${comp} season by wickets for ${playerName} was ${bestSeason.season}: ${bestSeason.dismissals} wickets at an economy of ${f2(bestSeason.economy)}.`
      );
    } else {
      const bestSeason = [...seasons].sort((a, b) => b.runs - a.runs)[0];
      out.push(
        `Most productive ${comp} batting season for ${playerName} was ${bestSeason.season}: ${bestSeason.runs} runs off ${bestSeason.balls} balls (SR ${f1(bestSeason.strikeRate)}).`
      );
    }
  }

  if (toughestRival && toughestRival.dismissals > 0) {
    out.push(
      primaryIsBowling
        ? `${playerName} has dismissed ${toughestRival.name} ${toughestRival.dismissals} time${toughestRival.dismissals > 1 ? "s" : ""} in the ${comp}, more than any other batter.`
        : `The bowler who has dismissed ${playerName} most often in the ${comp} is ${toughestRival.name} (${toughestRival.dismissals} times).`
    );
  }

  return out.slice(0, 4);
}

export function topThreeLeaderboardNarratives(
  entries: Array<
    LeaderboardEntry & { displayName: string }
  >,
  comp: string,
  role: "batter" | "bowler",
  metricKey: keyof LeaderboardEntry
): string[] {
  return entries.slice(0, 3).map((e) => {
    const val = e[metricKey];
    const valStr = typeof val === "number" ? f2(val) : String(val ?? "—");
    if (role === "bowler") {
      return `#${e.rank} ${e.displayName} holds ${valStr} (${e.dismissals} wickets in ${e.matches} ${comp} matches, ${e.balls} balls bowled, ${f1(e.dotBallPct)}% dots).`;
    }
    return `#${e.rank} ${e.displayName} posts ${valStr} (${e.runs} runs in ${e.matches} ${comp} matches off ${e.balls} balls, SR ${f1(e.strikeRate)}).`;
  });
}
