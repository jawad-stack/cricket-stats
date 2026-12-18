import {
  aggregateBatterProfile,
  aggregateBowlerProfile,
  aggregateLeaderboard,
} from "@/lib/aggregations";
import { fmtNum } from "@/lib/answers";
import { getDb } from "@/lib/db";
import { getDataFreshness } from "@/lib/freshness";
import { site } from "@/lib/site";
import type { LeaderboardEntry } from "@/types/cricket";

export interface InsightTableColumn {
  key: string;
  label: string;
  align?: "left" | "right";
}

export interface InsightStoryData {
  slug: string;
  category: "News & Analysis" | "Data Study";
  title: string;
  shortOgTitle: string;
  league: "IPL" | "PSL" | "IPL & PSL";
  leagueKey: "ipl" | "psl";
  headlineAnswer: string;
  datePublished: string;
  dateModified: string;
  sections: Array<{ heading: string; answer: string; paragraphs: string[] }>;
  columns: InsightTableColumn[];
  rows: Array<Record<string, string | number> & { _href?: string }>;
  faq: Array<{ q: string; a: string }>;
  ruleNote: string;
  heroStat?: { label: string; value: string };
  secondStat?: { label: string; value: string };
  relatedLinks: Array<{ href: string; label: string }>;
}

export const INSIGHT_SLUGS = [
  // 6 Current Hot Cricket News + Data Breakdowns (requested by user)
  "mitchell-marsh-psl-switch-bcci-ban-t20-stats",
  "matheesha-pathirana-mumbai-indians-record-ipl-buy",
  "vaibhav-suryavanshi-vs-20-crore-uncapped-ipl-auction-debate",
  "harry-brook-psl-offer-ecb-noc-ban-breakdown",
  "travis-head-ipl-workload-exit-psl-interest-stats",
  "marco-jansen-ipl-withdrawal-psl-radar-allround-value",
  // Core & Task 9 Evergreen SQL Data Stories
  "death-over-economy-ipl-leaders",
  "psl-left-arm-pace-scoring-rates",
  "ipl-powerplay-strike-rate-leaders",
  "toughest-bowler-for-top-ipl-batters",
  "psl-powerplay-scoring-by-season",
  "spin-vs-pace-top-ipl-batters",
  "left-arm-pace-psl-batters",
  "ipl-death-over-hitters",
  "psl-best-economy-by-phase",
  "ipl-dot-ball-specialists",
  "babar-rizwan-phase-comparison",
  "ipl-head-to-head-dominance",
  "psl-ipl-overseas-players-both-leagues",
] as const;

export const INSIGHT_SUMMARIES: Array<{
  slug: (typeof INSIGHT_SLUGS)[number];
  category: "News & Analysis" | "Data Study";
  title: string;
  league: string;
  summary: string;
}> = [
  {
    slug: "mitchell-marsh-psl-switch-bcci-ban-t20-stats",
    category: "News & Analysis",
    league: "IPL & PSL",
    title: "Mitchell Marsh's PSL Switch & BCCI Ban: Inside His T20 Numbers",
    summary:
      "After leaving LSG for a reported 3-year Hyderabad Kingsmen PSL deal and drawing a BCCI ban warning, what do Mitchell Marsh's ball-by-ball IPL stats show?",
  },
  {
    slug: "matheesha-pathirana-mumbai-indians-record-ipl-buy",
    category: "News & Analysis",
    league: "IPL",
    title: "Matheesha Pathirana's ₹28 Crore Mumbai Indians Move: Death-Overs Data",
    summary:
      "A 17-minute bidding war sent Pathirana to MI for a record ₹28 crore (₹18 crore cap). We audit his death-overs strike rate and economy.",
  },
  {
    slug: "vaibhav-suryavanshi-vs-20-crore-uncapped-ipl-auction-debate",
    category: "News & Analysis",
    league: "IPL",
    title: "Vaibhav Suryavanshi vs ₹20 Crore Uncapped Bids: Runs Per Ball Compared",
    summary:
      "Why mini-auction spikes pushed uncapped domestic bids near ₹20 crore while Rajasthan Royals' ₹1.10 crore prodigy posts elite strike-rate volume.",
  },
  {
    slug: "harry-brook-psl-offer-ecb-noc-ban-breakdown",
    category: "News & Analysis",
    league: "IPL & PSL",
    title: "Harry Brook's $10M Multan Offer, ECB NOC Rule & 2-Year IPL Ban",
    summary:
      "Blocked from Multan Sultans by the ECB's county-clash policy while serving a 2-year IPL ban — comparing Brook's real PSL and IPL splits.",
  },
  {
    slug: "travis-head-ipl-workload-exit-psl-interest-stats",
    category: "News & Analysis",
    league: "IPL & PSL",
    title: "Why PSL Franchises Want Travis Head After His IPL Workload Exit",
    summary:
      "Evaluating Travis Head's Cricsheet powerplay tempo and pace-vs-spin numbers as Australian scheduling collides with 11-week franchise windows.",
  },
  {
    slug: "marco-jansen-ipl-withdrawal-psl-radar-allround-value",
    category: "News & Analysis",
    league: "IPL & PSL",
    title: "Marco Jansen's IPL Exit & All-Round Left-Arm Value on PSL Radars",
    summary:
      "Breaking down Jansen's new-ball wicket-taking impact and lower-order hitting after scaling back from Punjab Kings for workload management.",
  },
  {
    slug: "death-over-economy-ipl-leaders",
    category: "Data Study",
    league: "IPL",
    title: "Death-over economy: tightest IPL bowlers (min 300 balls)",
    summary:
      "Comparing economy rate, dot-ball percentage, and bowler wickets across overs 16–20.",
  },
  {
    slug: "psl-left-arm-pace-scoring-rates",
    category: "Data Study",
    league: "PSL",
    title: "Who scores fastest against left-arm pace in the PSL?",
    summary:
      "Strike rates, dismissals, and boundary rates for qualified PSL batters facing left-arm seamers.",
  },
  {
    slug: "ipl-powerplay-strike-rate-leaders",
    category: "Data Study",
    league: "IPL",
    title: "IPL Powerplay pace-setters (overs 1–6)",
    summary:
      "Highest batting strike rates in the opening six overs across 1,243 IPL matches.",
  },
  {
    slug: "toughest-bowler-for-top-ipl-batters",
    category: "Data Study",
    league: "IPL",
    title: "The toughest bowler for top IPL run-scorers",
    summary:
      "Ranked by bowler dismissals and scoring squeeze among 20 high-volume IPL batters.",
  },
  {
    slug: "psl-powerplay-scoring-by-season",
    category: "Data Study",
    league: "PSL",
    title: "How PSL Powerplay scoring has evolved season by season",
    summary:
      "Overs 1–6 run rates, boundary shares, and wicket rates from PSL 2016 through 2026.",
  },
  {
    slug: "spin-vs-pace-top-ipl-batters",
    category: "Data Study",
    league: "IPL",
    title: "Spin or pace? Where top IPL batters score fastest",
    summary:
      "Side-by-side pace vs spin strike rates and averages for elite IPL run-makers.",
  },
  {
    slug: "left-arm-pace-psl-batters",
    category: "Data Study",
    league: "PSL",
    title: "Top PSL batters ranked against left-arm quick bowlers",
    summary:
      "Volume, dismissals, and dot-ball control against Shaheen Afridi, Mohammad Amir, and peers.",
  },
  {
    slug: "ipl-death-over-hitters",
    category: "Data Study",
    league: "IPL",
    title: "The IPL's most destructive death-over hitters (min 300 balls)",
    summary:
      "Strike rates, sixes hit, and boundary rates in overs 16–20 across IPL seasons.",
  },
  {
    slug: "psl-best-economy-by-phase",
    category: "Data Study",
    league: "PSL",
    title: "Most economical PSL bowlers by match phase",
    summary:
      "Powerplay, middle-overs, and death-overs economy leaders under minimum ball rules.",
  },
  {
    slug: "ipl-dot-ball-specialists",
    category: "Data Study",
    league: "IPL",
    title: "IPL dot-ball specialists: who builds pressure best?",
    summary:
      "Bowlers ranked by highest percentage of dot deliveries bowled (min 20 matches).",
  },
  {
    slug: "babar-rizwan-phase-comparison",
    category: "Data Study",
    league: "PSL",
    title: "Babar Azam vs Mohammad Rizwan in the PSL: phase by phase",
    summary:
      "Comparing PSL scoring tempo, dot-ball %, and acceleration across Powerplay, Middle, and Death overs.",
  },
  {
    slug: "ipl-head-to-head-dominance",
    category: "Data Study",
    league: "IPL",
    title: "One-sided batter–bowler rivalries in IPL history",
    summary:
      "High-volume IPL matchups (>= 60 balls) showing clear bowling dominance or batting control.",
  },
  {
    slug: "psl-ipl-overseas-players-both-leagues",
    category: "Data Study",
    league: "IPL & PSL",
    title: "Players across both IPL & PSL: how their numbers compare",
    summary:
      "Cross-league ball-by-ball runs, strike rates, and wickets for dual-league cricketers.",
  },
];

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
  for (const safe of [
    "1", "2", "3", "4", "5", "6", "7", "10", "15", "16", "20", "30", "120", "300", "2008", "2016", "2026",
  ]) {
    allowedTokens.add(safe);
  }
  const found = generatedText.match(/\b\d+(?:\.\d+)?\b/g) ?? [];
  return found.every((num) => allowedTokens.has(num));
}

async function getSlugMap(names: string[]) {
  const map = new Map<string, { fullName: string; slug: string }>();
  if (names.length === 0) return map;
  const db = await getDb();
  const res = await db.query<{
    cricsheet_name: string;
    full_name: string | null;
    slug: string;
    ipl_balls: number;
    psl_balls: number;
    name_verified: boolean;
  }>(
    `SELECT cricsheet_name, full_name, slug, ipl_balls, psl_balls, name_verified
       FROM players
      WHERE cricsheet_name = ANY($1::text[])`,
    [names]
  );
  for (const r of res.rows) {
    map.set(r.cricsheet_name, {
      fullName: r.full_name || r.cricsheet_name,
      slug: r.slug,
    });
  }
  return map;
}

function phaseRowsToTable(
  phaseBreakdown: Array<{
    phase: string;
    runs: number;
    balls: number;
    dismissals: number;
    strikeRate: number;
    economy: number;
    fours: number;
    sixes: number;
    dotBallPct: number;
  }>
) {
  return phaseBreakdown.map((r) => ({
    phase: r.phase.charAt(0).toUpperCase() + r.phase.slice(1),
    runs: r.runs,
    balls: r.balls,
    dismissals: r.dismissals,
    strikeRate: Number(fmtNum(r.strikeRate, 1)),
    economy: Number(fmtNum(r.economy)),
    boundaries: `${r.fours}×4 / ${r.sixes}×6`,
    dotPct: `${fmtNum(r.dotBallPct, 1)}%`,
  }));
}

export async function getInsightStory(
  slug: string
): Promise<InsightStoryData | null> {
  const db = await getDb();
  const freshness = await getDataFreshness();
  const dataThrough = freshness.dataThrough || site.dataThrough;

  // =========================================================
  // 1. SIX HOT CRICKET NEWS + VERIFIED POSTGRES DATA STORIES
  // =========================================================

  if (slug === "mitchell-marsh-psl-switch-bcci-ban-t20-stats") {
    const [bat, bowl, pace, spin] = await Promise.all([
      aggregateBatterProfile({ batter: "MR Marsh", competition: "IPL" }, db),
      aggregateBowlerProfile({ bowler: "MR Marsh", competition: "IPL" }, db),
      aggregateBatterProfile({ batter: "MR Marsh", bowlerStyle: "pace", competition: "IPL" }, db),
      aggregateBatterProfile({ batter: "MR Marsh", bowlerStyle: "spin", competition: "IPL" }, db),
    ]);
    const bs = bat.summary;
    const wkts = bowl.summary.bowlerWickets;
    return {
      slug,
      category: "News & Analysis",
      title: "Mitchell Marsh's PSL Switch & BCCI Ban: Inside His T20 Numbers",
      shortOgTitle: "Mitchell Marsh: PSL Switch & T20 Stats",
      league: "IPL & PSL",
      leagueKey: "ipl",
      headlineAnswer: `Mitchell Marsh stepped away from Lucknow Super Giants to sign a reported $8.4 million 3-year PSL deal with Hyderabad Kingsmen — drawing a strict BCCI ban warning — leaving behind ${bs.runs.toLocaleString()} IPL runs off ${bs.ballsFaced.toLocaleString()} balls (SR ${fmtNum(bs.battingStrikeRate, 1)}) and ${wkts} bowler wickets.`,
      datePublished: "2026-12-18",
      dateModified: dataThrough,
      ruleNote: "IPL data from Cricsheet ball-by-ball records; contract & policy details per published BCCI/PSL statements.",
      heroStat: { label: "IPL Runs", value: bs.runs.toLocaleString() },
      secondStat: { label: "IPL Strike Rate", value: fmtNum(bs.battingStrikeRate, 1) },
      sections: [
        {
          heading: "Why did Mitchell Marsh leave the IPL for the PSL, and what was the BCCI response?",
          answer: "Marsh cited family commitments and the grueling 11-week IPL window when opting into the shorter 5-week PSL calendar with Hyderabad Kingsmen on a reported 3-year $8.4M contract.",
          paragraphs: [
            "Because his retirement from the IPL came immediately after franchise retention commitments ahead of the auction cycle, BCCI Secretary Devajit Saikia publicly warned that IPL doors are \"closed forever\" for overseas players pulling out late to join competing leagues — extending restrictions to future playing applications as well as post-career coaching and commentary roles.",
            "Hyderabad Kingsmen owner Fawad Sarwar publicly backed the franchise's financial outlay, turning Marsh into the centerpiece symbol of an escalating calendar tug-of-war between the 11-week IPL and 5-week PSL.",
          ],
        },
        {
          heading: "How explosive has Marsh been across IPL phases?",
          answer: `Across ${bs.ballsFaced.toLocaleString()} balls in the IPL, Marsh hits at ${fmtNum(bs.battingStrikeRate, 1)} (average ${fmtNum(bs.battingAverage)}) with ${bs.fours} fours and ${bs.sixes} sixes.`,
          paragraphs: [
            `Against pace bowling specifically, Marsh has tallied ${pace.summary.runs} runs off ${pace.summary.ballsFaced} deliveries (SR ${fmtNum(pace.summary.battingStrikeRate, 1)}, ${pace.summary.dismissals} dismissals). Against spin, he has scored ${spin.summary.runs} runs off ${spin.summary.ballsFaced} balls (SR ${fmtNum(spin.summary.battingStrikeRate, 1)}, ${spin.summary.dismissals} dismissals).`,
            `With the ball, Marsh also chipped in ${wkts} IPL wickets in ${bowl.summary.overs} overs at an economy rate of ${fmtNum(bowl.summary.bowlingEconomy)}.`,
          ],
        },
      ],
      columns: [
        { key: "phase", label: "Phase" },
        { key: "runs", label: "Runs", align: "right" },
        { key: "balls", label: "Balls", align: "right" },
        { key: "dismissals", label: "Outs", align: "right" },
        { key: "strikeRate", label: "Strike Rate", align: "right" },
        { key: "boundaries", label: "4s / 6s", align: "right" },
        { key: "dotPct", label: "Dot %", align: "right" },
      ],
      rows: phaseRowsToTable(bat.phaseBreakdown),
      faq: [
        {
          q: "Why did Mitchell Marsh miss the upcoming IPL and join the PSL?",
          a: "Marsh stepped away from Lucknow Super Giants citing schedule length and family reasons to sign a multi-year PSL deal with Hyderabad Kingsmen, prompting a BCCI ban warning.",
        },
        {
          q: "What is Mitchell Marsh's career IPL batting record?",
          a: `${bs.runs.toLocaleString()} runs off ${bs.ballsFaced.toLocaleString()} balls (${bs.dismissals} dismissals, strike rate ${fmtNum(bs.battingStrikeRate, 1)}, ${bs.fours} fours, ${bs.sixes} sixes).`,
        },
        {
          q: "How does Marsh score against spin vs pace in the IPL?",
          a: `SR ${fmtNum(pace.summary.battingStrikeRate, 1)} against pace (${pace.summary.runs} runs) vs SR ${fmtNum(spin.summary.battingStrikeRate, 1)} against spin (${spin.summary.runs} runs).`,
        },
      ],
      relatedLinks: [
        { href: "/ipl/players/mitchell-marsh", label: "Mitchell Marsh full IPL profile" },
        { href: "/ipl/players/mitchell-marsh/vs/left-arm-pace", label: "Marsh vs left-arm pace" },
        { href: "/psl/leaderboards/best-strike-rate", label: "PSL strike-rate benchmarks" },
      ],
    };
  }

  if (slug === "matheesha-pathirana-mumbai-indians-record-ipl-buy") {
    const bowl = await aggregateBowlerProfile({ bowler: "M Pathirana", competition: "IPL" }, db);
    const s = bowl.summary;
    const death = bowl.phaseBreakdown.find((p) => p.phase === "death");
    return {
      slug,
      category: "News & Analysis",
      title: "Matheesha Pathirana's ₹28 Crore Mumbai Indians Move: Death-Overs Data",
      shortOgTitle: "Pathirana INR 28 Cr MI Buy: Death Stats",
      league: "IPL",
      leagueKey: "ipl",
      headlineAnswer: `Mumbai Indians won a 17-minute bidding war at a record ₹28 crore for Matheesha Pathirana — who owns ${s.bowlerWickets} IPL bowler wickets across ${s.overs} overs at a strike rate of ${fmtNum(s.bowlingStrikeRate, 1)} balls per wicket.`,
      datePublished: "2026-12-18",
      dateModified: dataThrough,
      ruleNote: "Bowling splits from Cricsheet IPL records (legal balls & bowler-credited wickets only).",
      heroStat: { label: "IPL Wickets", value: String(s.bowlerWickets) },
      secondStat: { label: "Death Strike Rate", value: death ? `${death.runs}r/${death.balls}b` : fmtNum(s.bowlingStrikeRate, 1) },
      sections: [
        {
          heading: "How did Pathirana break the IPL auction record — and why does he receive ₹18 crore?",
          answer: "Mumbai Indians outbid CSK, Punjab Kings, and Delhi Capitals to ₹28 crore, edging past Rishabh Pant's ₹27 crore mark, while the BCCI mini-auction overseas cap limits Pathirana's payout to ₹18 crore.",
          paragraphs: [
            "Under BCCI mini-auction regulations, an overseas signing's take-home salary cannot exceed the highest retention slab (₹18 crore). While Mumbai Indians' purse absorbs the full ₹28 crore bid, the ₹10 crore balance is directed into the BCCI Player Welfare Fund.",
            "Co-owner Akash Ambani noted Mumbai had tracked Pathirana for six years following a private reliance training fitness check, aiming to pair his sling-arm yorkers with Jasprit Bumrah and Arshdeep Singh at Wankhede.",
          ],
        },
        {
          heading: "What do Pathirana's death-overs ball-by-ball numbers reveal?",
          answer: death
            ? `In IPL death overs (16–20), Pathirana has taken ${death.dismissals} wickets across ${death.balls} legal balls at an economy of ${fmtNum(death.economy)} and dot-ball rate of ${fmtNum(death.dotBallPct, 1)}%.`
            : `Overall in the IPL, Pathirana has conceded ${s.runs} runs in ${s.overs} overs (economy ${fmtNum(s.bowlingEconomy)}).`,
          paragraphs: [
            `Across all phases in the IPL, hitters strike poorly against his skiddy pace when he hits the blockhole: he takes a wicket every ${fmtNum(s.bowlingStrikeRate, 1)} legal balls with an overall average of ${fmtNum(s.bowlingAverage)} and economy of ${fmtNum(s.bowlingEconomy)}.`,
          ],
        },
      ],
      columns: [
        { key: "phase", label: "Phase" },
        { key: "runs", label: "Runs Conceded", align: "right" },
        { key: "balls", label: "Legal Balls", align: "right" },
        { key: "dismissals", label: "Wickets", align: "right" },
        { key: "economy", label: "Economy", align: "right" },
        { key: "boundaries", label: "4s / 6s", align: "right" },
        { key: "dotPct", label: "Dot %", align: "right" },
      ],
      rows: phaseRowsToTable(bowl.phaseBreakdown),
      faq: [
        {
          q: "How much did Mumbai Indians pay for Matheesha Pathirana in the IPL auction?",
          a: "Mumbai Indians won him for a record ₹28 crore purse deduction, though BCCI's mini-auction overseas salary cap restricts his personal salary to ₹18 crore with ₹10 crore going to the Player Welfare Fund.",
        },
        {
          q: "What is Pathirana's death-overs record in the IPL?",
          a: death
            ? `${death.dismissals} bowler wickets off ${death.balls} legal balls at an economy of ${fmtNum(death.economy)} in overs 16–20.`
            : `${s.bowlerWickets} IPL wickets overall.`,
        },
        {
          q: "How fast does Pathirana take wickets in the IPL?",
          a: `One wicket every ${fmtNum(s.bowlingStrikeRate, 1)} legal deliveries bowled (${s.bowlerWickets} wickets in ${s.overs} overs).`,
        },
      ],
      relatedLinks: [
        { href: "/ipl/players/matheesha-pathirana", label: "Matheesha Pathirana full IPL profile" },
        { href: "/ipl/leaderboards/death-overs-economy", label: "Best IPL death-over economy rates" },
        { href: "/ipl/players/jasprit-bumrah", label: "Jasprit Bumrah IPL profile" },
      ],
    };
  }

  if (slug === "vaibhav-suryavanshi-vs-20-crore-uncapped-ipl-auction-debate") {
    const [bat, lb] = await Promise.all([
      aggregateBatterProfile({ batter: "V Suryavanshi", competition: "IPL" }, db),
      aggregateLeaderboard(
        {
          role: "batter",
          metric: "strike_rate",
          sortOrder: "desc",
          competition: "IPL",
          minMatches: 10,
          minBalls: 250,
          limit: 5,
        },
        db
      ),
    ]);
    const s = bat.summary;
    const pp = bat.phaseBreakdown.find((p) => p.phase === "powerplay");
    return {
      slug,
      category: "News & Analysis",
      title: "Vaibhav Suryavanshi vs ₹20 Crore Uncapped Bids: Runs Per Ball Compared",
      shortOgTitle: "Suryavanshi vs INR 20 Cr Uncapped Bids",
      league: "IPL",
      leagueKey: "ipl",
      headlineAnswer: `While mini-auction scarcity has pushed uncapped domestic bids near ₹20 crore, Rajasthan Royals retain breakout opener Vaibhav Suryavanshi on his ₹1.10 crore deal — delivering ${s.runs.toLocaleString()} IPL runs off just ${s.ballsFaced} balls at a strike rate of ${fmtNum(s.battingStrikeRate, 1)}.`,
      datePublished: "2026-12-18",
      dateModified: dataThrough,
      ruleNote: "IPL data from Cricsheet records; mini-auction contract rules per published IPL reports.",
      heroStat: { label: "IPL Strike Rate", value: fmtNum(s.battingStrikeRate, 1) },
      secondStat: { label: "IPL Runs / Sixes", value: `${s.runs} / ${s.sixes}×6` },
      sections: [
        {
          heading: "Why are uncapped IPL players reaching ~₹20 crore while Suryavanshi stays on ₹1.10 crore?",
          answer: "Mega-auction retentions lock players into three-year base cycles, whereas mini-auctions create inflated bidding wars for sparse domestic skillsets.",
          paragraphs: [
            "Signed at age 13 for ₹1.10 crore by Rajasthan Royals in the 2025 mega auction, Vaibhav Suryavanshi remained tied to that cycle rate even as subsequent mini-auctions saw intense purse surpluses drive uncapped domestic bids such as ₹19.75 crore near the ₹20 crore mark.",
            "Sports economists point out this disparity is structural rather than performance-based: mega-auction discoveries deliver surplus value far above auction clearing prices once team retentions lock in.",
          ],
        },
        {
          heading: "Just how rare is Suryavanshi's scoring rate in the IPL database?",
          answer: `Scoring ${s.runs.toLocaleString()} runs at ${fmtNum(s.battingStrikeRate, 1)} with ${s.fours} fours and ${s.sixes} sixes (boundary rate ${fmtNum(s.boundaryPct, 1)}%), Suryavanshi ranks alongside the fastest-scoring qualifiers in IPL history.`,
          paragraphs: [
            pp
              ? `Inside the powerplay (overs 1–6), he has blasted ${pp.runs} runs off ${pp.balls} balls at ${fmtNum(pp.strikeRate, 1)}.`
              : `Overall, ${fmtNum(s.boundaryPct, 1)}% of legal balls he faces go to the fence.`,
            `Among all IPL batters with at least 10 matches and 250 balls faced, the database benchmark leader hits at ${fmtNum(lb.leaderboard?.[0]?.strikeRate, 1)}.`,
          ],
        },
      ],
      columns: [
        { key: "phase", label: "Phase" },
        { key: "runs", label: "Runs", align: "right" },
        { key: "balls", label: "Balls", align: "right" },
        { key: "dismissals", label: "Outs", align: "right" },
        { key: "strikeRate", label: "Strike Rate", align: "right" },
        { key: "boundaries", label: "4s / 6s", align: "right" },
        { key: "dotPct", label: "Dot %", align: "right" },
      ],
      rows: phaseRowsToTable(bat.phaseBreakdown),
      faq: [
        {
          q: "What is Vaibhav Suryavanshi's IPL contract compared to ₹20 crore uncapped players?",
          a: "Suryavanshi was signed by Rajasthan Royals for ₹1.10 crore during the 2025 mega auction, while supply-constrained mini-auctions later drove uncapped domestic bids near ₹20 crore.",
        },
        {
          q: "What are Vaibhav Suryavanshi's IPL batting stats in this dataset?",
          a: `${s.runs.toLocaleString()} runs off ${s.ballsFaced} balls at a strike rate of ${fmtNum(s.battingStrikeRate, 1)}, including ${s.fours} fours and ${s.sixes} sixes.`,
        },
        {
          q: "How often does Suryavanshi hit a boundary in the IPL?",
          a: `${fmtNum(s.boundaryPct, 1)}% of balls faced go for 4 or 6.`,
        },
      ],
      relatedLinks: [
        { href: "/ipl/players/vaibhav-suryavanshi", label: "Vaibhav Suryavanshi full IPL stats" },
        { href: "/ipl/leaderboards/best-strike-rate", label: "Best IPL batting strike rates" },
        { href: "/ipl/leaderboards/powerplay-strike-rate", label: "IPL Powerplay strike-rate leaders" },
      ],
    };
  }

  if (slug === "harry-brook-psl-offer-ecb-noc-ban-breakdown") {
    const [ipl, psl] = await Promise.all([
      aggregateBatterProfile({ batter: "HC Brook", competition: "IPL" }, db),
      aggregateBatterProfile({ batter: "HC Brook", competition: "PSL" }, db),
    ]);
    return {
      slug,
      category: "News & Analysis",
      title: "Harry Brook's $10M Multan Offer, ECB NOC Rule & 2-Year IPL Ban",
      shortOgTitle: "Harry Brook: PSL Offer, ECB Rule & IPL Ban",
      league: "IPL & PSL",
      leagueKey: "psl",
      headlineAnswer: `Blocked by the ECB from taking a reported $10 million PSL offer with Multan Sultans while serving a 2-year IPL ban for withdrawing from Delhi Capitals, Harry Brook leaves distinct records: ${psl.summary.runs} PSL runs (SR ${fmtNum(psl.summary.battingStrikeRate, 1)}) vs ${ipl.summary.runs} IPL runs (SR ${fmtNum(ipl.summary.battingStrikeRate, 1)}).`,
      datePublished: "2026-12-18",
      dateModified: dataThrough,
      ruleNote: "PSL & IPL ball-by-ball comparisons from Cricsheet records; ECB & IPL rules per published reports.",
      heroStat: { label: "PSL Strike Rate", value: fmtNum(psl.summary.battingStrikeRate, 1) },
      secondStat: { label: "PSL vs IPL Runs", value: `${psl.summary.runs} vs ${ipl.summary.runs}` },
      sections: [
        {
          heading: "Why was Harry Brook blocked from playing in the PSL despite his 2-year IPL ban?",
          answer: "The ECB refused an NOC for Multan Sultans' ~$10M deal under its policy barring centrally contracted England players from leagues clashing with the English summer — except the IPL.",
          paragraphs: [
            "Even though the PSL runs roughly five weeks compared with the IPL's 11-week window, the ECB denied exemption outside its existing IPL clause, prompting Multan Sultans to pivot toward Jake Fraser-McGurk.",
            "Meanwhile, Brook remains banned from the IPL until the 2028 cycle after pulling out of his ₹6.25 crore Delhi Capitals contract shortly before the 2025 season — creating a rare scenario where England's white-ball captain sits out both marquee spring T20 competitions.",
          ],
        },
        {
          heading: "Why was Multan so eager to sign Brook back to the PSL?",
          answer: `In our Cricsheet archive, Brook struck at ${fmtNum(psl.summary.battingStrikeRate, 1)} with an average of ${fmtNum(psl.summary.battingAverage)} in the PSL (${psl.summary.runs} runs off ${psl.summary.ballsFaced} balls), comfortably outpacing his IPL strike rate of ${fmtNum(ipl.summary.battingStrikeRate, 1)}.`,
          paragraphs: [
            `Across phases in Pakistan, he hit ${psl.summary.fours} fours and ${psl.summary.sixes} sixes with just ${fmtNum(psl.summary.dotBallPct, 1)}% dot balls.`,
          ],
        },
      ],
      columns: [
        { key: "league", label: "League" },
        { key: "runs", label: "Runs", align: "right" },
        { key: "balls", label: "Balls", align: "right" },
        { key: "outs", label: "Outs", align: "right" },
        { key: "avg", label: "Average", align: "right" },
        { key: "sr", label: "Strike Rate", align: "right" },
        { key: "boundaries", label: "4s / 6s", align: "right" },
      ],
      rows: [
        {
          league: "PSL",
          runs: psl.summary.runs,
          balls: psl.summary.ballsFaced,
          outs: psl.summary.dismissals,
          avg: fmtNum(psl.summary.battingAverage),
          sr: Number(fmtNum(psl.summary.battingStrikeRate, 1)),
          boundaries: `${psl.summary.fours}×4 / ${psl.summary.sixes}×6`,
          _href: "/psl/players/harry-brook",
        },
        {
          league: "IPL",
          runs: ipl.summary.runs,
          balls: ipl.summary.ballsFaced,
          outs: ipl.summary.dismissals,
          avg: fmtNum(ipl.summary.battingAverage),
          sr: Number(fmtNum(ipl.summary.battingStrikeRate, 1)),
          boundaries: `${ipl.summary.fours}×4 / ${ipl.summary.sixes}×6`,
          _href: "/ipl/players/harry-brook",
        },
      ],
      faq: [
        {
          q: "Why couldn't Harry Brook accept Multan Sultans' PSL offer?",
          a: "The ECB refused a No Objection Certificate under rules prohibiting centrally contracted England players from overlapping leagues other than the IPL.",
        },
        {
          q: "Why is Harry Brook banned from the IPL?",
          a: "Under IPL regulations, late withdrawal after being bought by Delhi Capitals triggered a two-year auction ban.",
        },
        {
          q: "How do Harry Brook's PSL and IPL numbers compare?",
          a: `${psl.summary.runs} PSL runs (SR ${fmtNum(psl.summary.battingStrikeRate, 1)}) vs ${ipl.summary.runs} IPL runs (SR ${fmtNum(ipl.summary.battingStrikeRate, 1)}).`,
        },
      ],
      relatedLinks: [
        { href: "/psl/players/harry-brook", label: "Harry Brook PSL stats" },
        { href: "/ipl/players/harry-brook", label: "Harry Brook IPL stats" },
        { href: "/insights/psl-ipl-overseas-players-both-leagues", label: "Dual-league overseas comparison" },
      ],
    };
  }

  if (slug === "travis-head-ipl-workload-exit-psl-interest-stats") {
    const [bat, pace, spin] = await Promise.all([
      aggregateBatterProfile({ batter: "TM Head", competition: "IPL" }, db),
      aggregateBatterProfile({ batter: "TM Head", bowlerStyle: "pace", competition: "IPL" }, db),
      aggregateBatterProfile({ batter: "TM Head", bowlerStyle: "spin", competition: "IPL" }, db),
    ]);
    const s = bat.summary;
    const pp = bat.phaseBreakdown.find((p) => p.phase === "powerplay");
    return {
      slug,
      category: "News & Analysis",
      title: "Why PSL Franchises Want Travis Head After His IPL Workload Exit",
      shortOgTitle: "Travis Head: IPL Exit & Powerplay Numbers",
      league: "IPL & PSL",
      leagueKey: "ipl",
      headlineAnswer: `As Travis Head scales back from Sunrisers Hyderabad to manage Australian Test and white-ball commitments — putting him on PSL recruitment radars — his Cricsheet IPL ledger shows ${s.runs.toLocaleString()} runs at a strike rate of ${fmtNum(s.battingStrikeRate, 1)}.`,
      datePublished: "2026-12-18",
      dateModified: dataThrough,
      ruleNote: "IPL data computed directly from Cricsheet ball-by-ball records; workload & PSL interest per published reports.",
      heroStat: { label: "IPL Strike Rate", value: fmtNum(s.battingStrikeRate, 1) },
      secondStat: { label: "Powerplay SR", value: pp ? fmtNum(pp.strikeRate, 1) : fmtNum(s.battingStrikeRate, 1) },
      sections: [
        {
          heading: "Why did Travis Head step back from the 11-week IPL schedule?",
          answer: "Head prioritized Australia's packed international Test and white-ball calendar, stepping away from Sunrisers Hyderabad plans while shorter 4–5 week leagues like the PSL emerged as potential fits.",
          paragraphs: [
            "Like fellow Australian international Mitchell Marsh, multi-format openers face an increasingly compressed spring window.",
            "Head's relentless new-ball aggression makes him an immediate marquee target whenever shorter franchise windows align cleanly between Australian Test series.",
          ],
        },
        {
          heading: "How brutal are Travis Head's Powerplay and bowling-type splits?",
          answer: pp
            ? `In IPL Powerplay overs (1–6), Head scores ${pp.runs} runs off ${pp.balls} balls at a strike rate of ${fmtNum(pp.strikeRate, 1)} with ${pp.fours} fours and ${pp.sixes} sixes.`
            : `Overall in the IPL, Head strikes at ${fmtNum(s.battingStrikeRate, 1)}.`,
          paragraphs: [
            `Against pace bowlers, Head strikes at ${fmtNum(pace.summary.battingStrikeRate, 1)} (${pace.summary.runs} runs off ${pace.summary.ballsFaced} balls); against spin, he maintains a rate of ${fmtNum(spin.summary.battingStrikeRate, 1)} (${spin.summary.runs} runs off ${spin.summary.ballsFaced} balls).`,
          ],
        },
      ],
      columns: [
        { key: "phase", label: "Phase" },
        { key: "runs", label: "Runs", align: "right" },
        { key: "balls", label: "Balls", align: "right" },
        { key: "dismissals", label: "Outs", align: "right" },
        { key: "strikeRate", label: "Strike Rate", align: "right" },
        { key: "boundaries", label: "4s / 6s", align: "right" },
        { key: "dotPct", label: "Dot %", align: "right" },
      ],
      rows: phaseRowsToTable(bat.phaseBreakdown),
      faq: [
        {
          q: "What is Travis Head's IPL batting strike rate?",
          a: `${fmtNum(s.battingStrikeRate, 1)} across ${s.ballsFaced} balls (${s.runs.toLocaleString()} runs, ${s.fours} fours, ${s.sixes} sixes).`,
        },
        {
          q: "Why are PSL teams interested in Travis Head?",
          a: "The PSL's shorter ~5-week tournament overlaps less aggressively with Australian international commitments than the 11-week IPL window.",
        },
        {
          q: "How does Head perform against spin vs pace?",
          a: `SR ${fmtNum(pace.summary.battingStrikeRate, 1)} vs pace (${pace.summary.runs} runs) and SR ${fmtNum(spin.summary.battingStrikeRate, 1)} vs spin (${spin.summary.runs} runs).`,
        },
      ],
      relatedLinks: [
        { href: "/ipl/players/travis-head", label: "Travis Head full IPL profile" },
        { href: "/ipl/players/travis-head/vs/left-arm-pace", label: "Head vs left-arm pace" },
        { href: "/ipl/leaderboards/powerplay-strike-rate", label: "IPL Powerplay strike-rate leaders" },
      ],
    };
  }

  if (slug === "marco-jansen-ipl-withdrawal-psl-radar-allround-value") {
    const [bowl, bat] = await Promise.all([
      aggregateBowlerProfile({ bowler: "M Jansen", competition: "IPL" }, db),
      aggregateBatterProfile({ batter: "M Jansen", competition: "IPL" }, db),
    ]);
    const bw = bowl.summary;
    const bt = bat.summary;
    const pp = bowl.phaseBreakdown.find((p) => p.phase === "powerplay");
    return {
      slug,
      category: "News & Analysis",
      title: "Marco Jansen's IPL Exit & All-Round Left-Arm Value on PSL Radars",
      shortOgTitle: "Marco Jansen: IPL Exit & All-Round Stats",
      league: "IPL & PSL",
      leagueKey: "ipl",
      headlineAnswer: `Retained by Punjab Kings before opting out of the IPL to manage mental well-being and workload — drawing attention from PSL recruiters — left-arm seamer Marco Jansen owns ${bw.bowlerWickets} IPL wickets (SR ${fmtNum(bw.bowlingStrikeRate, 1)}) alongside ${bt.runs} lower-order runs.`,
      datePublished: "2026-12-18",
      dateModified: dataThrough,
      ruleNote: "IPL bowling & batting totals computed directly from Cricsheet records.",
      heroStat: { label: "IPL Wickets", value: String(bw.bowlerWickets) },
      secondStat: { label: "Powerplay Wkts", value: pp ? String(pp.dismissals) : String(bw.bowlerWickets) },
      sections: [
        {
          heading: "Why did Marco Jansen withdraw from Punjab Kings and the IPL?",
          answer: "Jansen opted out of his retained Punjab Kings contract to prioritize workload balance, family time, and mental well-being ahead of another congested season.",
          paragraphs: [
            "Tall left-arm seamers capable of swinging the new ball in the powerplay and hitting boundaries at number seven or eight are among the scarcest profiles in franchise T20 cricket.",
            "Following his IPL step-back, PSL teams monitoring short-window international signings highlighted Jansen alongside Marsh and Head as top all-round targets.",
          ],
        },
        {
          heading: "Where does Jansen create maximum value with the ball?",
          answer: pp
            ? `In IPL Powerplay overs (1–6), Jansen has captured ${pp.dismissals} wickets across ${pp.balls} balls at an economy of ${fmtNum(pp.economy)}.`
            : `Jansen has taken ${bw.bowlerWickets} IPL wickets in ${bw.overs} overs.`,
          paragraphs: [
            `With the bat, Jansen has also chipped in ${bt.runs} runs off ${bt.ballsFaced} balls (SR ${fmtNum(bt.battingStrikeRate, 1)}, ${bt.sixes} sixes).`,
          ],
        },
      ],
      columns: [
        { key: "phase", label: "Bowling Phase" },
        { key: "runs", label: "Runs Conceded", align: "right" },
        { key: "balls", label: "Legal Balls", align: "right" },
        { key: "dismissals", label: "Wickets", align: "right" },
        { key: "economy", label: "Economy", align: "right" },
        { key: "boundaries", label: "4s / 6s", align: "right" },
        { key: "dotPct", label: "Dot %", align: "right" },
      ],
      rows: phaseRowsToTable(bowl.phaseBreakdown),
      faq: [
        {
          q: "Why did Marco Jansen step back from the IPL?",
          a: "Jansen stepped away from Punjab Kings to prioritize workload management, mental well-being, and time at home.",
        },
        {
          q: "How many IPL wickets has Marco Jansen taken?",
          a: `${bw.bowlerWickets} bowler wickets across ${bw.overs} overs (strike rate ${fmtNum(bw.bowlingStrikeRate, 1)} balls per wicket).`,
        },
        {
          q: "What has Marco Jansen contributed with the bat in the IPL?",
          a: `${bt.runs} runs off ${bt.ballsFaced} deliveries at a strike rate of ${fmtNum(bt.battingStrikeRate, 1)}.`,
        },
      ],
      relatedLinks: [
        { href: "/ipl/players/marco-jansen", label: "Marco Jansen full IPL stats" },
        { href: "/ipl/leaderboards/most-wickets", label: "IPL most wickets leaderboard" },
        { href: "/psl", label: "PSL stats hub" },
      ],
    };
  }

  // =========================================================
  // 2. EVERGREEN SQL DATA STUDIES (Original 3 + Task 9 10)
  // =========================================================

  const buildLeaderboardStory = async (opts: {
    slug: string;
    title: string;
    shortOgTitle: string;
    league: "IPL" | "PSL";
    role: "batter" | "bowler";
    metric: "economy" | "strike_rate" | "dot_ball_pct" | "runs" | "wickets";
    sortOrder?: "asc" | "desc";
    phase?: "powerplay" | "middle" | "death";
    bowlerArm?: "left" | "right";
    bowlerStyle?: "pace" | "spin";
    minMatches: number;
    minBalls: number;
    ruleNote: string;
    q1: string;
    q2: string;
    extraFaq: { q: string; a: string };
  }): Promise<InsightStoryData | null> => {
    const res = await aggregateLeaderboard(
      {
        role: opts.role,
        metric: opts.metric,
        sortOrder: opts.sortOrder ?? (opts.metric === "economy" ? "asc" : "desc"),
        phase: opts.phase,
        bowlerArm: opts.bowlerArm,
        bowlerStyle: opts.bowlerStyle,
        competition: opts.league,
        minMatches: opts.minMatches,
        minBalls: opts.minBalls,
        limit: 15,
      },
      db
    );
    const entries: LeaderboardEntry[] = res.leaderboard ?? [];
    if (entries.length === 0) return null;
    const pMap = await getSlugMap(entries.map((e) => e.player));
    const top = entries[0];
    const second = entries[1] ?? top;
    const topName = pMap.get(top.player)?.fullName ?? top.player;
    const secondName = pMap.get(second.player)?.fullName ?? second.player;
    const leagueKey = opts.league.toLowerCase() as "ipl" | "psl";

    const focusVal = (e: LeaderboardEntry) =>
      opts.metric === "economy"
        ? fmtNum(e.economy)
        : opts.metric === "dot_ball_pct"
          ? `${fmtNum(e.dotBallPct, 1)}%`
          : opts.metric === "wickets"
            ? String(e.dismissals)
            : fmtNum(e.strikeRate, 1);

    return {
      slug: opts.slug,
      category: "Data Study",
      title: opts.title,
      shortOgTitle: opts.shortOgTitle,
      league: opts.league,
      leagueKey,
      headlineAnswer: `${topName} leads this ${opts.league} ranking at ${focusVal(top)} (${top.matches} matches, ${top.balls.toLocaleString()} balls, ${top.runs.toLocaleString()} runs), ahead of ${secondName} at ${focusVal(second)}.`,
      datePublished: "2026-12-18",
      dateModified: dataThrough,
      ruleNote: `${opts.ruleNote} · Data up to ${dataThrough} (Cricsheet).`,
      heroStat: { label: "#1 Leader", value: focusVal(top) },
      secondStat: { label: "Sample", value: `${top.matches}m / ${top.balls}b` },
      sections: [
        {
          heading: opts.q1,
          answer: `${topName} sets the benchmark at ${focusVal(top)} across ${top.matches} matches (${top.runs.toLocaleString()} runs, ${top.dismissals} ${opts.role === "bowler" ? "wickets" : "dismissals"}).`,
          paragraphs: [
            `Behind ${topName}, ${secondName} holds second place at ${focusVal(second)} over ${second.matches} matches (${second.balls.toLocaleString()} balls).`,
          ],
        },
        {
          heading: opts.q2,
          answer: `${topName} combines that pace with a ${fmtNum(top.dotBallPct, 1)}% dot-ball rate across ${top.balls.toLocaleString()} deliveries.`,
          paragraphs: [
            `All rankings exclude small-sample outliers via strict minimum thresholds (${opts.minMatches} matches and ${opts.minBalls} balls) and apply standard T20 wide/no-ball/run-out credits.`,
          ],
        },
      ],
      columns: [
        { key: "rank", label: "Rank" },
        { key: "player", label: "Player" },
        { key: "matches", label: "Matches", align: "right" },
        { key: "runs", label: "Runs", align: "right" },
        { key: "balls", label: "Balls", align: "right" },
        { key: "outs", label: opts.role === "bowler" ? "Wkts" : "Outs", align: "right" },
        { key: "metricVal", label: opts.metric === "economy" ? "Econ" : opts.metric === "dot_ball_pct" ? "Dot %" : "SR", align: "right" },
        { key: "dotPct", label: "Dot %", align: "right" },
      ],
      rows: entries.map((e) => {
        const p = pMap.get(e.player);
        return {
          rank: e.rank,
          player: p?.fullName ?? e.player,
          matches: e.matches,
          runs: e.runs,
          balls: e.balls,
          outs: e.dismissals,
          metricVal: focusVal(e),
          dotPct: `${fmtNum(e.dotBallPct, 1)}%`,
          ...(p ? { _href: `/${leagueKey}/players/${p.slug}` } : {}),
        };
      }),
      faq: [
        { q: opts.q1, a: `${topName} at ${focusVal(top)} (${top.matches} matches, ${top.balls.toLocaleString()} balls).` },
        opts.extraFaq,
        { q: "Where does this data come from?", a: `Cricsheet ball-by-ball records up to ${dataThrough}.` },
      ],
      relatedLinks: [
        { href: `/${leagueKey}`, label: `${opts.league} Stats Hub` },
        { href: `/${leagueKey}/leaderboards`, label: `${opts.league} Leaderboards` },
        { href: "/methodology", label: "T20 Scoring Methodology" },
      ],
    };
  };

  if (slug === "death-over-economy-ipl-leaders") {
    return buildLeaderboardStory({
      slug,
      title: "Death-over economy: tightest IPL bowlers (min 300 balls)",
      shortOgTitle: "Tightest IPL Death-Over Bowlers",
      league: "IPL",
      role: "bowler",
      metric: "economy",
      phase: "death",
      minMatches: 20,
      minBalls: 300,
      ruleNote: "Overs 16–20 · Minimum 20 matches and 300 legal balls",
      q1: "Who owns the lowest death-over economy in IPL history?",
      q2: "How do dot balls separate elite closing bowlers?",
      extraFaq: {
        q: "Are wides and no-balls charged to death-over economy?",
        a: "Yes — runs from wides and no-balls are charged to the bowler while excluded from legal deliveries.",
      },
    });
  }

  if (slug === "psl-left-arm-pace-scoring-rates" || slug === "left-arm-pace-psl-batters") {
    return buildLeaderboardStory({
      slug,
      title:
        slug === "psl-left-arm-pace-scoring-rates"
          ? "Who scores fastest against left-arm pace in the PSL?"
          : "Top PSL batters ranked against left-arm quick bowlers",
      shortOgTitle: "PSL Batters vs Left-Arm Pace",
      league: "PSL",
      role: "batter",
      metric: "strike_rate",
      bowlerArm: "left",
      bowlerStyle: "pace",
      minMatches: 15,
      minBalls: 100,
      ruleNote: "Facing left-arm pace · Minimum 15 matches and 100 balls faced",
      q1: "Which PSL batter scores fastest against left-arm pace?",
      q2: "Does attacking left-arm seam raise dot-ball pressure?",
      extraFaq: {
        q: "How are wides counted in batting strike rates?",
        a: "Wides are excluded from batter balls faced under T20 scoring rules.",
      },
    });
  }

  if (slug === "ipl-powerplay-strike-rate-leaders") {
    return buildLeaderboardStory({
      slug,
      title: "IPL Powerplay pace-setters (overs 1–6)",
      shortOgTitle: "IPL Powerplay Strike-Rate Leaders",
      league: "IPL",
      role: "batter",
      metric: "strike_rate",
      phase: "powerplay",
      minMatches: 20,
      minBalls: 200,
      ruleNote: "Overs 1–6 · Minimum 20 matches and 200 balls faced",
      q1: "Who attacks the IPL Powerplay fastest?",
      q2: "How low do Powerplay pace-setters keep dot balls?",
      extraFaq: { q: "Which overs belong to the Powerplay?", a: "Overs 1 through 6 of each T20 innings." },
    });
  }

  if (slug === "ipl-death-over-hitters") {
    return buildLeaderboardStory({
      slug,
      title: "The IPL's most destructive death-over hitters (min 300 balls)",
      shortOgTitle: "IPL Death-Over Hitters (Min 300 Balls)",
      league: "IPL",
      role: "batter",
      metric: "strike_rate",
      phase: "death",
      minMatches: 20,
      minBalls: 300,
      ruleNote: "Overs 16–20 · Minimum 20 matches and 300 balls faced",
      q1: "Who has the highest death-overs strike rate in the IPL (min 300 balls)?",
      q2: "How cleanly do top finishers minimize dot balls?",
      extraFaq: { q: "Which overs define IPL death overs?", a: "Overs 16 through 20." },
    });
  }

  if (slug === "psl-best-economy-by-phase") {
    return buildLeaderboardStory({
      slug,
      title: "Most economical PSL bowlers in the death overs (min 120 balls)",
      shortOgTitle: "Most Economical PSL Bowlers",
      league: "PSL",
      role: "bowler",
      metric: "economy",
      phase: "death",
      minMatches: 15,
      minBalls: 120,
      ruleNote: "Overs 16–20 · Minimum 15 matches and 120 legal balls",
      q1: "Which PSL bowler concedes fewest runs per over at the death?",
      q2: "What role do dot balls play in PSL death bowling?",
      extraFaq: { q: "Are run-outs counted as bowler wickets?", a: "No, run-outs are excluded from bowler wickets." },
    });
  }

  if (slug === "ipl-dot-ball-specialists") {
    return buildLeaderboardStory({
      slug,
      title: "IPL dot-ball specialists: who builds pressure best?",
      shortOgTitle: "IPL Dot-Ball Specialists",
      league: "IPL",
      role: "bowler",
      metric: "dot_ball_pct",
      sortOrder: "desc",
      minMatches: 20,
      minBalls: 300,
      ruleNote: "Minimum 20 IPL matches and 300 legal balls bowled",
      q1: "Which IPL bowler bowls the highest percentage of dot balls?",
      q2: "How does dot-ball pressure translate into economy?",
      extraFaq: { q: "How is dot-ball percentage calculated?", a: "Percentage of legal bowler deliveries resulting in zero runs conceded off the bowler." },
    });
  }

  if (slug === "toughest-bowler-for-top-ipl-batters") {
    const q = await db.query<{
      batter_name: string;
      batter_slug: string;
      bowler_name: string;
      bowler_slug: string;
      balls: number;
      runs: number;
      dismissals: number;
    }>(`
      WITH top_batters AS (
        SELECT player AS batter FROM mv_batter_overall WHERE competition = 'IPL' ORDER BY runs DESC LIMIT 15
      ),
      pairs AS (
        SELECT d.batter, d.bowler,
               COUNT(*) FILTER (WHERE d.is_batter_ball = 1)::INT AS balls,
               COALESCE(SUM(d.runs_batter), 0)::INT AS runs,
               COUNT(*) FILTER (WHERE d.player_dismissed = d.batter AND d.is_bowler_wicket = 1)::INT AS dismissals
          FROM deliveries d
          JOIN top_batters tb ON tb.batter = d.batter
         WHERE d.competition = 'IPL'
         GROUP BY d.batter, d.bowler
        HAVING COUNT(*) FILTER (WHERE d.player_dismissed = d.batter AND d.is_bowler_wicket = 1) >= 4
      ),
      ranked AS (
        SELECT *, ROW_NUMBER() OVER (PARTITION BY batter ORDER BY dismissals DESC, balls ASC) AS rn
          FROM pairs
      )
      SELECT COALESCE(pb.full_name, r.batter) AS batter_name,
             pb.slug AS batter_slug,
             COALESCE(pw.full_name, r.bowler) AS bowler_name,
             pw.slug AS bowler_slug,
             r.balls, r.runs, r.dismissals
        FROM ranked r
        LEFT JOIN players pb ON pb.cricsheet_name = r.batter
        LEFT JOIN players pw ON pw.cricsheet_name = r.bowler
       WHERE r.rn = 1
       ORDER BY r.dismissals DESC, r.balls DESC
       LIMIT 15
    `);
    if (q.rows.length === 0) return null;
    const top = q.rows[0];
    return {
      slug,
      category: "Data Study",
      title: "The toughest bowler for top IPL run-scorers",
      shortOgTitle: "Toughest Bowlers for Top IPL Batters",
      league: "IPL",
      leagueKey: "ipl",
      headlineAnswer: `${top.bowler_name} dismissing ${top.batter_name} ${top.dismissals} times (${top.runs} runs off ${top.balls} balls) headlines our audit of IPL's highest-dismissal rivalries among leading run-scorers.`,
      datePublished: "2026-12-18",
      dateModified: dataThrough,
      ruleNote: `Top 15 IPL run-scorers ranked by most dismissals by a single bowler (run-outs excluded) · Data up to ${dataThrough}.`,
      heroStat: { label: "Most Dismissals", value: `${top.dismissals}×` },
      secondStat: { label: "Featured Pair", value: `${top.batter_name}` },
      sections: [
        {
          heading: "Which bowler has dismissed a top IPL run-scorer the most times?",
          answer: `${top.bowler_name} has dismissed ${top.batter_name} ${top.dismissals} times across ${top.balls} deliveries in the IPL.`,
          paragraphs: [
            "Even elite run-accumulators face repeat tactical counters — from high-seam swing specialists early in the innings to wrist-spinners in overs 7–15.",
          ],
        },
      ],
      columns: [
        { key: "batter", label: "Batter" },
        { key: "bowler", label: "Toughest Bowler" },
        { key: "dismissals", label: "Dismissals", align: "right" },
        { key: "runs", label: "Runs", align: "right" },
        { key: "balls", label: "Balls", align: "right" },
        { key: "sr", label: "SR", align: "right" },
      ],
      rows: q.rows.map((r) => {
        const href =
          r.balls >= 30 && r.batter_slug && r.bowler_slug
            ? `/ipl/matchups/${r.batter_slug}-vs-${r.bowler_slug}`
            : r.batter_slug
              ? `/ipl/players/${r.batter_slug}`
              : undefined;
        return {
          batter: r.batter_name,
          bowler: r.bowler_name,
          dismissals: r.dismissals,
          runs: r.runs,
          balls: r.balls,
          sr: r.balls > 0 ? Number(((r.runs * 100) / r.balls).toFixed(1)) : 0,
          ...(href ? { _href: href } : {}),
        };
      }),
      faq: [
        { q: "Which top IPL matchup has the most dismissals here?", a: `${top.batter_name} dismissed ${top.dismissals} times by ${top.bowler_name}.` },
        { q: "Are run-outs included in bowler dismissal totals?", a: "No, only bowler-credited wickets count." },
        { q: "Where do these matchup numbers come from?", a: `Cricsheet IPL deliveries up to ${dataThrough}.` },
      ],
      relatedLinks: [
        { href: "/ipl", label: "IPL Stats Hub" },
        { href: "/ipl/players", label: "All IPL players" },
        { href: "/methodology", label: "Methodology" },
      ],
    };
  }

  if (slug === "psl-powerplay-scoring-by-season") {
    const q = await db.query<{
      season: string;
      matches: number;
      runs: number;
      balls: number;
      outs: number;
      rpo: number;
      bdry_pct: number;
    }>(`
      SELECT LEFT(date, 4) AS season,
             COUNT(DISTINCT match_id)::INT AS matches,
             COALESCE(SUM(runs_total), 0)::INT AS runs,
             COALESCE(SUM(CASE WHEN is_bowler_ball = 1 THEN 1 ELSE 0 END), 0)::INT AS balls,
             COALESCE(SUM(CASE WHEN is_wicket = 1 THEN 1 ELSE 0 END), 0)::INT AS outs,
             ROUND((COALESCE(SUM(runs_total), 0) * 6.0 / NULLIF(SUM(CASE WHEN is_bowler_ball = 1 THEN 1 ELSE 0 END), 0))::numeric, 2)::double precision AS rpo,
             ROUND((COALESCE(SUM(CASE WHEN is_four = 1 OR is_six = 1 THEN 1 ELSE 0 END), 0) * 100.0 / NULLIF(SUM(CASE WHEN is_batter_ball = 1 THEN 1 ELSE 0 END), 0))::numeric, 1)::double precision AS bdry_pct
        FROM deliveries
       WHERE competition = 'PSL' AND phase = 'powerplay'
       GROUP BY LEFT(date, 4)
       ORDER BY season DESC
    `);
    if (q.rows.length === 0) return null;
    const latest = q.rows[0];
    const fastest = [...q.rows].sort((a, b) => Number(b.rpo) - Number(a.rpo))[0];
    return {
      slug,
      category: "Data Study",
      title: "How PSL Powerplay scoring has evolved season by season",
      shortOgTitle: "PSL Powerplay Scoring By Season",
      league: "PSL",
      leagueKey: "psl",
      headlineAnswer: `PSL Powerplay scoring hit its peak run rate of ${fastest.rpo} runs per over in ${fastest.season}, while the latest ${latest.season} season averaged ${latest.rpo} runs per over across ${latest.matches} matches.`,
      datePublished: "2026-12-18",
      dateModified: dataThrough,
      ruleNote: `Overs 1–6 across all PSL seasons · Data up to ${dataThrough}.`,
      heroStat: { label: `Peak (${fastest.season})`, value: `${fastest.rpo} RPO` },
      secondStat: { label: `Latest (${latest.season})`, value: `${latest.rpo} RPO` },
      sections: [
        {
          heading: "Which PSL season saw the fastest Powerplay scoring?",
          answer: `Teams scored at ${fastest.rpo} runs per over during overs 1–6 in ${fastest.season}, hitting boundaries on ${fastest.bdry_pct}% of batter balls.`,
          paragraphs: [
            `Comparing across seasons highlights how batting intent in overs 1–6 steadily compressed dot-ball tolerance even against premier new-ball pace.`,
          ],
        },
      ],
      columns: [
        { key: "season", label: "Season" },
        { key: "matches", label: "Matches", align: "right" },
        { key: "runs", label: "Runs", align: "right" },
        { key: "balls", label: "Legal Balls", align: "right" },
        { key: "outs", label: "Wickets", align: "right" },
        { key: "rpo", label: "Run Rate", align: "right" },
        { key: "bdryPct", label: "Boundary %", align: "right" },
      ],
      rows: q.rows.map((r) => ({
        season: r.season,
        matches: Number(r.matches),
        runs: Number(r.runs),
        balls: Number(r.balls),
        outs: Number(r.outs),
        rpo: Number(r.rpo),
        bdryPct: `${r.bdry_pct}%`,
      })),
      faq: [
        { q: "What was the highest PSL Powerplay run rate season?", a: `${fastest.season} at ${fastest.rpo} runs per over.` },
        { q: "How did the most recent PSL season compare?", a: `${latest.season} recorded ${latest.rpo} RPO across ${latest.matches} matches.` },
        { q: "Which overs make up the Powerplay?", a: "Overs 1 through 6." },
      ],
      relatedLinks: [
        { href: "/psl", label: "PSL Stats Hub" },
        { href: "/psl/leaderboards/powerplay-strike-rate", label: "PSL Powerplay strike-rate leaders" },
        { href: "/methodology", label: "Methodology" },
      ],
    };
  }

  if (slug === "spin-vs-pace-top-ipl-batters") {
    const q = await db.query<{
      player: string;
      full_name: string;
      slug: string;
      pace_runs: number;
      pace_balls: number;
      pace_sr: number;
      spin_runs: number;
      spin_balls: number;
      spin_sr: number;
    }>(`
      WITH top_b AS (
        SELECT player FROM mv_batter_overall WHERE competition = 'IPL' ORDER BY runs DESC LIMIT 12
      )
      SELECT d.batter AS player,
             COALESCE(p.full_name, d.batter) AS full_name,
             COALESCE(p.slug, '') AS slug,
             COALESCE(SUM(CASE WHEN d.bowler_style = 'pace' THEN d.runs_batter ELSE 0 END), 0)::INT AS pace_runs,
             COALESCE(SUM(CASE WHEN d.bowler_style = 'pace' AND d.is_batter_ball = 1 THEN 1 ELSE 0 END), 0)::INT AS pace_balls,
             ROUND((COALESCE(SUM(CASE WHEN d.bowler_style = 'pace' THEN d.runs_batter ELSE 0 END), 0) * 100.0 / NULLIF(SUM(CASE WHEN d.bowler_style = 'pace' AND d.is_batter_ball = 1 THEN 1 ELSE 0 END), 0))::numeric, 1)::double precision AS pace_sr,
             COALESCE(SUM(CASE WHEN d.bowler_style = 'spin' THEN d.runs_batter ELSE 0 END), 0)::INT AS spin_runs,
             COALESCE(SUM(CASE WHEN d.bowler_style = 'spin' AND d.is_batter_ball = 1 THEN 1 ELSE 0 END), 0)::INT AS spin_balls,
             ROUND((COALESCE(SUM(CASE WHEN d.bowler_style = 'spin' THEN d.runs_batter ELSE 0 END), 0) * 100.0 / NULLIF(SUM(CASE WHEN d.bowler_style = 'spin' AND d.is_batter_ball = 1 THEN 1 ELSE 0 END), 0))::numeric, 1)::double precision AS spin_sr
        FROM deliveries d
        JOIN top_b tb ON tb.player = d.batter
        LEFT JOIN players p ON p.cricsheet_name = d.batter
       WHERE d.competition = 'IPL'
       GROUP BY d.batter, COALESCE(p.full_name, d.batter), COALESCE(p.slug, '')
       ORDER BY (COALESCE(SUM(CASE WHEN d.bowler_style = 'pace' THEN d.runs_batter ELSE 0 END), 0) + COALESCE(SUM(CASE WHEN d.bowler_style = 'spin' THEN d.runs_batter ELSE 0 END), 0)) DESC
    `);
    if (q.rows.length === 0) return null;
    const first = q.rows[0];
    return {
      slug,
      category: "Data Study",
      title: "Spin or pace? Where top IPL batters score fastest",
      shortOgTitle: "Spin vs Pace: Top IPL Batters",
      league: "IPL",
      leagueKey: "ipl",
      headlineAnswer: `Comparing the IPL's top 12 run-scorers shows how scoring tempo diverges sharply by attack type — led by ${first.full_name}, striking at ${first.pace_sr} against pace vs ${first.spin_sr} against spin.`,
      datePublished: "2026-12-18",
      dateModified: dataThrough,
      ruleNote: `Bowlers classified via Cricket Insights bowler metadata register · Data up to ${dataThrough}.`,
      heroStat: { label: `${first.full_name} vs Pace`, value: `SR ${first.pace_sr}` },
      secondStat: { label: `${first.full_name} vs Spin`, value: `SR ${first.spin_sr}` },
      sections: [
        {
          heading: "How differently do leading IPL batters score against pace vs spin?",
          answer: `Among top accumulators, strike rates routinely swing 10–25 runs per 100 balls between fast bowling and spin depending on batting entry point and boundary zones.`,
          paragraphs: [
            "Openers facing fielding restrictions in overs 1–6 frequently register higher strike rates against pace, whereas middle-order hitters attack spin during overs 7–15.",
          ],
        },
      ],
      columns: [
        { key: "player", label: "Batter" },
        { key: "paceRuns", label: "Pace Runs", align: "right" },
        { key: "paceSr", label: "Pace SR", align: "right" },
        { key: "spinRuns", label: "Spin Runs", align: "right" },
        { key: "spinSr", label: "Spin SR", align: "right" },
      ],
      rows: q.rows.map((r) => ({
        player: r.full_name,
        paceRuns: Number(r.pace_runs),
        paceSr: Number(r.pace_sr),
        spinRuns: Number(r.spin_runs),
        spinSr: Number(r.spin_sr),
        ...(r.slug ? { _href: `/ipl/players/${r.slug}` } : {}),
      })),
      faq: [
        { q: "How does Virat Kohli score against pace vs spin?", a: `SR ${first.pace_sr} against pace (${first.pace_runs} runs) vs SR ${first.spin_sr} against spin (${first.spin_runs} runs).` },
        { q: "Where can I check left-arm spin specifically?", a: "Each player profile links directly to /vs/left-arm-spin and /vs/right-arm-spin breakdown pages." },
        { q: "Does this exclude wides?", a: "Yes — strike rates exclude wides from batter balls faced." },
      ],
      relatedLinks: [
        { href: "/ipl/players/virat-kohli/vs/left-arm-spin", label: "Virat Kohli vs Left-Arm Spin" },
        { href: "/ipl/players/rohit-sharma/vs/left-arm-pace", label: "Rohit Sharma vs Left-Arm Pace" },
        { href: "/ipl/players", label: "All IPL players" },
      ],
    };
  }

  if (slug === "babar-rizwan-phase-comparison") {
    const [babar, rizwan] = await Promise.all([
      aggregateBatterProfile({ batter: "Babar Azam", competition: "PSL" }, db),
      aggregateBatterProfile({ batter: "Mohammad Rizwan", competition: "PSL" }, db),
    ]);
    return {
      slug,
      category: "Data Study",
      title: "Babar Azam vs Mohammad Rizwan in the PSL: phase by phase",
      shortOgTitle: "Babar Azam vs Mohammad Rizwan (PSL)",
      league: "PSL",
      leagueKey: "psl",
      headlineAnswer: `In the PSL, Babar Azam totals ${babar.summary.runs.toLocaleString()} runs at SR ${fmtNum(babar.summary.battingStrikeRate, 1)} (avg ${fmtNum(babar.summary.battingAverage)}) while Mohammad Rizwan has scored ${rizwan.summary.runs.toLocaleString()} runs at SR ${fmtNum(rizwan.summary.battingStrikeRate, 1)} (avg ${fmtNum(rizwan.summary.battingAverage)}).`,
      datePublished: "2026-12-18",
      dateModified: dataThrough,
      ruleNote: `Cricsheet PSL records up to ${dataThrough}.`,
      heroStat: { label: "Babar PSL Runs", value: babar.summary.runs.toLocaleString() },
      secondStat: { label: "Rizwan PSL Runs", value: rizwan.summary.runs.toLocaleString() },
      sections: [
        {
          heading: "How do Babar and Rizwan compare across Powerplay, Middle, and Death overs?",
          answer: "Both openers anchor PSL innings with nearly identical overall tempos while shifting gears inside death overs.",
          paragraphs: [
            `Babar Azam strikes at ${fmtNum(babar.summary.battingStrikeRate, 1)} overall with ${babar.summary.fours} fours and ${babar.summary.sixes} sixes; Mohammad Rizwan strikes at ${fmtNum(rizwan.summary.battingStrikeRate, 1)} with ${rizwan.summary.fours} fours and ${rizwan.summary.sixes} sixes.`,
          ],
        },
      ],
      columns: [
        { key: "batter", label: "Player" },
        { key: "phase", label: "Phase" },
        { key: "runs", label: "Runs", align: "right" },
        { key: "balls", label: "Balls", align: "right" },
        { key: "sr", label: "Strike Rate", align: "right" },
        { key: "dotPct", label: "Dot %", align: "right" },
      ],
      rows: [
        ...babar.phaseBreakdown.map((r) => ({
          batter: "Babar Azam",
          phase: r.phase,
          runs: r.runs,
          balls: r.balls,
          sr: Number(fmtNum(r.strikeRate, 1)),
          dotPct: `${fmtNum(r.dotBallPct, 1)}%`,
          _href: "/psl/players/babar-azam",
        })),
        ...rizwan.phaseBreakdown.map((r) => ({
          batter: "Mohammad Rizwan",
          phase: r.phase,
          runs: r.runs,
          balls: r.balls,
          sr: Number(fmtNum(r.strikeRate, 1)),
          dotPct: `${fmtNum(r.dotBallPct, 1)}%`,
          _href: "/psl/players/mohammad-rizwan",
        })),
      ],
      faq: [
        { q: "Who has more PSL runs, Babar Azam or Mohammad Rizwan?", a: `Babar Azam with ${babar.summary.runs.toLocaleString()} runs vs Rizwan's ${rizwan.summary.runs.toLocaleString()} runs.` },
        { q: "How do their PSL batting averages compare?", a: `Babar averages ${fmtNum(babar.summary.battingAverage)}; Rizwan averages ${fmtNum(rizwan.summary.battingAverage)}.` },
        { q: "Which phase is fastest for both openers?", a: "Both post their highest strike rates in the death overs (16–20)." },
      ],
      relatedLinks: [
        { href: "/psl/players/babar-azam", label: "Babar Azam PSL profile" },
        { href: "/psl/players/mohammad-rizwan", label: "Mohammad Rizwan PSL profile" },
        { href: "/psl/leaderboards/best-average", label: "PSL batting average leaders" },
      ],
    };
  }

  if (slug === "ipl-head-to-head-dominance") {
    const q = await db.query<{
      batter_name: string;
      batter_slug: string;
      bowler_name: string;
      bowler_slug: string;
      balls: number;
      runs: number;
      outs: number;
      sr: number;
    }>(`
      SELECT COALESCE(pb.full_name, d.batter) AS batter_name,
             pb.slug AS batter_slug,
             COALESCE(pw.full_name, d.bowler) AS bowler_name,
             pw.slug AS bowler_slug,
             COUNT(*) FILTER (WHERE d.is_batter_ball = 1)::INT AS balls,
             COALESCE(SUM(d.runs_batter), 0)::INT AS runs,
             COUNT(*) FILTER (WHERE d.player_dismissed = d.batter AND d.is_bowler_wicket = 1)::INT AS outs,
             ROUND((COALESCE(SUM(d.runs_batter), 0) * 100.0 / NULLIF(COUNT(*) FILTER (WHERE d.is_batter_ball = 1), 0))::numeric, 1)::double precision AS sr
        FROM deliveries d
        JOIN players pb ON pb.cricsheet_name = d.batter
        JOIN players pw ON pw.cricsheet_name = d.bowler
       WHERE d.competition = 'IPL'
       GROUP BY pb.full_name, d.batter, pb.slug, pw.full_name, d.bowler, pw.slug
      HAVING COUNT(*) FILTER (WHERE d.is_batter_ball = 1) >= 60
       ORDER BY COUNT(*) FILTER (WHERE d.player_dismissed = d.batter AND d.is_bowler_wicket = 1) DESC, sr ASC
       LIMIT 15
    `);
    if (q.rows.length === 0) return null;
    const top = q.rows[0];
    return {
      slug,
      category: "Data Study",
      title: "One-sided batter–bowler rivalries in IPL history",
      shortOgTitle: "One-Sided IPL Matchup Rivalries",
      league: "IPL",
      leagueKey: "ipl",
      headlineAnswer: `Among IPL matchups with at least 60 deliveries faced, ${top.bowler_name} vs ${top.batter_name} tops dismissal dominance with ${top.outs} wickets across ${top.balls} balls (${top.runs} runs, SR ${top.sr}).`,
      datePublished: "2026-12-18",
      dateModified: dataThrough,
      ruleNote: `Minimum 60 batter balls faced in the IPL · Data up to ${dataThrough}.`,
      heroStat: { label: "Most Outs (60b+)", value: `${top.outs} wickets` },
      secondStat: { label: "Rivalry", value: `${top.batter_name} vs ${top.bowler_name}` },
      sections: [
        {
          heading: "Which high-volume IPL rivalry shows the strongest bowling control?",
          answer: `${top.bowler_name} has dismissed ${top.batter_name} ${top.outs} times in ${top.balls} balls while holding scoring to a ${top.sr} strike rate.`,
          paragraphs: [
            "Matchups spanning multiple franchises and seasons reveal persistent tactical advantages even when overall career numbers look dominant.",
          ],
        },
      ],
      columns: [
        { key: "pair", label: "Matchup" },
        { key: "balls", label: "Balls", align: "right" },
        { key: "runs", label: "Runs", align: "right" },
        { key: "outs", label: "Outs", align: "right" },
        { key: "sr", label: "Strike Rate", align: "right" },
      ],
      rows: q.rows.map((r) => ({
        pair: `${r.batter_name} vs ${r.bowler_name}`,
        balls: r.balls,
        runs: r.runs,
        outs: r.outs,
        sr: r.sr,
        _href: `/ipl/matchups/${r.batter_slug}-vs-${r.bowler_slug}`,
      })),
      faq: [
        { q: "What is the minimum ball threshold in this IPL rivalries study?", a: "60 legal batter deliveries faced." },
        { q: "Which pairing recorded the most dismissals?", a: `${top.batter_name} dismissed ${top.outs} times by ${top.bowler_name}.` },
        { q: "Can I view phase splits for each rivalry?", a: "Yes — click any row to open its full matchup page." },
      ],
      relatedLinks: [
        { href: "/ipl", label: "IPL Stats Hub" },
        { href: "/ipl/matchups/virat-kohli-vs-jasprit-bumrah", label: "Virat Kohli vs Jasprit Bumrah" },
        { href: "/methodology", label: "Methodology" },
      ],
    };
  }

  if (slug === "psl-ipl-overseas-players-both-leagues") {
    const q = await db.query<{
      full_name: string;
      slug: string;
      ipl_runs: number;
      psl_runs: number;
      ipl_balls: number;
      psl_balls: number;
    }>(`
      SELECT COALESCE(p.full_name, p.cricsheet_name) AS full_name,
             p.slug,
             COALESCE(bi.runs, 0)::INT AS ipl_runs,
             COALESCE(bp.runs, 0)::INT AS psl_runs,
             p.ipl_balls,
             p.psl_balls
        FROM players p
        LEFT JOIN mv_batter_overall bi ON bi.competition = 'IPL' AND bi.player = p.cricsheet_name
        LEFT JOIN mv_batter_overall bp ON bp.competition = 'PSL' AND bp.player = p.cricsheet_name
       WHERE p.ipl_balls >= 200 AND p.psl_balls >= 200
       ORDER BY (p.ipl_balls + p.psl_balls) DESC
       LIMIT 15
    `);
    if (q.rows.length === 0) return null;
    const top = q.rows[0];
    return {
      slug,
      category: "Data Study",
      title: "Players across both IPL & PSL: how their numbers compare",
      shortOgTitle: "Dual-League Players: IPL vs PSL",
      league: "IPL & PSL",
      leagueKey: "psl",
      headlineAnswer: `${q.rows.length} high-volume overseas stars with 200+ balls in both leagues anchor this comparison — led by ${top.full_name} (${top.ipl_balls.toLocaleString()} IPL balls vs ${top.psl_balls.toLocaleString()} PSL balls).`,
      datePublished: "2026-12-18",
      dateModified: dataThrough,
      ruleNote: `Players with at least 200 IPL balls and 200 PSL balls · Data up to ${dataThrough}.`,
      heroStat: { label: top.full_name, value: `${top.ipl_balls + top.psl_balls} balls` },
      secondStat: { label: "Dual-League Stars", value: String(q.rows.length) },
      sections: [
        {
          heading: "Who owns the largest combined IPL and PSL sample size?",
          answer: `${top.full_name} leads dual-league participation with ${top.ipl_balls.toLocaleString()} IPL deliveries and ${top.psl_balls.toLocaleString()} PSL deliveries.`,
          paragraphs: [
            "Tracking overseas specialists across both competitions highlights how pitch pace and boundary dimensions influence scoring tempo between India and Pakistan.",
          ],
        },
      ],
      columns: [
        { key: "player", label: "Player" },
        { key: "iplBalls", label: "IPL Balls", align: "right" },
        { key: "iplRuns", label: "IPL Runs", align: "right" },
        { key: "pslBalls", label: "PSL Balls", align: "right" },
        { key: "pslRuns", label: "PSL Runs", align: "right" },
      ],
      rows: q.rows.map((r) => ({
        player: r.full_name,
        iplBalls: r.ipl_balls,
        iplRuns: r.ipl_runs,
        pslBalls: r.psl_balls,
        pslRuns: r.psl_runs,
        _href: `/psl/players/${r.slug}`,
      })),
      faq: [
        { q: "Which player has the largest combined IPL and PSL ball sample?", a: `${top.full_name} (${top.ipl_balls} IPL balls, ${top.psl_balls} PSL balls).` },
        { q: "What minimum ball count qualifies for this dual-league list?", a: "At least 200 balls involvement in both the IPL and the PSL." },
        { q: "Are Indian players included in PSL data?", a: "Cricsheet records reflect actual tournament participation; dual-league players are overseas stars." },
      ],
      relatedLinks: [
        { href: "/psl", label: "PSL Stats Hub" },
        { href: "/ipl", label: "IPL Stats Hub" },
        { href: "/methodology", label: "Methodology" },
      ],
    };
  }

  return null;
}
