import type {
  AggregationSummary,
  LeaderboardEntry,
} from "@/types/cricket";

export function fmtNum(n: number | null | undefined, digits = 2): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return Number(n).toFixed(digits).replace(/\.00$/, "");
}

export function matchupAnswer(
  s: AggregationSummary,
  names: { batterName: string; bowlerName: string },
  comp: string
): string {
  const dismissText =
    s.dismissals === 0
      ? "without being dismissed"
      : `with ${s.dismissals} dismissal${s.dismissals === 1 ? "" : "s"} (average ${fmtNum(s.battingAverage)})`;
  return (
    `${names.batterName} has scored ${s.runs} runs off ${s.ballsFaced} balls against ${names.bowlerName} in the ${comp}, ` +
    `${dismissText}, at a strike rate of ${fmtNum(s.battingStrikeRate)}. ` +
    `Boundaries include ${s.fours} fours and ${s.sixes} sixes, with a dot-ball rate of ${fmtNum(s.dotBallPct, 1)}%.`
  );
}

export function matchupFaq(
  s: AggregationSummary,
  names: { batterName: string; bowlerName: string },
  comp: string
): Array<{ q: string; a: string }> {
  return [
    {
      q: `How many times has ${names.bowlerName} dismissed ${names.batterName} in the ${comp}?`,
      a: `${names.bowlerName} has dismissed ${names.batterName} ${s.dismissals} time${s.dismissals === 1 ? "" : "s"} in the ${comp} (run-outs excluded).`,
    },
    {
      q: `What is ${names.batterName}'s strike rate against ${names.bowlerName}?`,
      a: `${fmtNum(s.battingStrikeRate)} — ${s.runs} runs off ${s.ballsFaced} legal balls faced (wides excluded).`,
    },
    {
      q: `How many sixes has ${names.batterName} hit off ${names.bowlerName}?`,
      a: `${s.sixes} sixes and ${s.fours} fours in the ${comp}.`,
    },
  ];
}

export function playerAnswer(
  fullName: string,
  comp: string,
  batting: AggregationSummary,
  bowling: AggregationSummary
): string {
  const parts: string[] = [];
  if (batting.ballsFaced > 0) {
    const avgPart =
      batting.dismissals > 0
        ? `, average ${fmtNum(batting.battingAverage)}`
        : "";
    parts.push(
      `${fullName} has scored ${batting.runs} runs off ${batting.ballsFaced} balls (${batting.dismissals} dismissals${avgPart}) at a strike rate of ${fmtNum(batting.battingStrikeRate)} in the ${comp}`
    );
  }
  if (bowling.legalBowlerBalls > 0) {
    parts.push(
      `${parts.length > 0 ? "With the ball, he has" : `${fullName} has`} taken ${bowling.bowlerWickets} wicket${bowling.bowlerWickets === 1 ? "" : "s"} in ${bowling.overs} overs at an economy rate of ${fmtNum(bowling.bowlingEconomy)}`
    );
  }
  return parts.join(". ") + ".";
}

export function playerFaq(
  fullName: string,
  comp: string,
  batting: AggregationSummary,
  bowling: AggregationSummary
): Array<{ q: string; a: string }> {
  const faqs: Array<{ q: string; a: string }> = [];
  if (batting.ballsFaced > 0) {
    faqs.push({
      q: `What is ${fullName}'s batting strike rate in the ${comp}?`,
      a: `${fmtNum(batting.battingStrikeRate)} across ${batting.ballsFaced} balls faced (${batting.runs} runs, ${batting.fours} fours, ${batting.sixes} sixes).`,
    });
    faqs.push({
      q: `What is ${fullName}'s batting average in the ${comp}?`,
      a:
        batting.dismissals > 0
          ? `${fmtNum(batting.battingAverage)} (${batting.runs} runs in ${batting.dismissals} dismissals).`
          : `Not yet dismissed across ${batting.ballsFaced} balls in the ${comp}.`,
    });
  }
  if (bowling.legalBowlerBalls > 0) {
    faqs.push({
      q: `What is ${fullName}'s bowling economy in the ${comp}?`,
      a: `${fmtNum(bowling.bowlingEconomy)} across ${bowling.overs} overs (${bowling.bowlerWickets} bowler wickets, dot-ball rate ${fmtNum(bowling.dotBallPct, 1)}%).`,
    });
  }
  return faqs;
}

export function playerVsTypeAnswer(
  fullName: string,
  typeLabel: string,
  comp: string,
  s: AggregationSummary
): string {
  const dismissText =
    s.dismissals === 0
      ? "without being dismissed"
      : `with ${s.dismissals} dismissal${s.dismissals === 1 ? "" : "s"} (average ${fmtNum(s.battingAverage)})`;
  return (
    `${fullName} has scored ${s.runs} runs off ${s.ballsFaced} balls against ${typeLabel} in the ${comp}, ` +
    `${dismissText}, at a strike rate of ${fmtNum(s.battingStrikeRate)} (${s.fours} fours, ${s.sixes} sixes, ${fmtNum(s.dotBallPct, 1)}% dot balls).`
  );
}

export function playerVsTypeFaq(
  fullName: string,
  typeLabel: string,
  comp: string,
  s: AggregationSummary
): Array<{ q: string; a: string }> {
  return [
    {
      q: `How fast does ${fullName} score against ${typeLabel} in the ${comp}?`,
      a: `At a strike rate of ${fmtNum(s.battingStrikeRate)} (${s.runs} runs off ${s.ballsFaced} balls).`,
    },
    {
      q: `How often does ${typeLabel} dismiss ${fullName} in the ${comp}?`,
      a:
        s.dismissals > 0
          ? `${s.dismissals} time${s.dismissals === 1 ? "" : "s"} at an average of ${fmtNum(s.battingAverage)} runs per dismissal.`
          : `Zero dismissals recorded across ${s.ballsFaced} balls.`,
    },
    {
      q: `What is ${fullName}'s dot-ball and boundary rate vs ${typeLabel}?`,
      a: `${fmtNum(s.dotBallPct, 1)}% dot balls and ${fmtNum(s.boundaryPct, 1)}% boundaries (${s.fours} fours, ${s.sixes} sixes).`,
    },
  ];
}

export function leaderboardAnswer(
  title: string,
  comp: string,
  entries: LeaderboardEntry[],
  metricKey: keyof LeaderboardEntry,
  metricSuffix = ""
): string {
  if (entries.length === 0) {
    return `No players met the qualifying threshold for ${title} in the ${comp}.`;
  }
  const leader = entries[0];
  const val = leader[metricKey];
  const valStr = typeof val === "number" ? fmtNum(val) : String(val ?? "—");
  return (
    `${leader.player} leads ${title} in the ${comp} at ${valStr}${metricSuffix} ` +
    `(${leader.matches} matches, ${leader.runs} runs, ${leader.balls} balls).`
  );
}
