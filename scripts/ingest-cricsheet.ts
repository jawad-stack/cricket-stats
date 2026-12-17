import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config();
import type {
  BowlingArm,
  BowlingStyle,
  DatasetSource,
  DeliveryDocument,
  MatchPhase,
} from "../src/types/cricket";
import {
  closeDb,
  ensureIndexes,
  getDb,
} from "../src/lib/db";

interface BowlerMetaEntry {
  arm: "left" | "right";
  style: "pace" | "spin";
}

type BowlerMetadataMap = Record<string, BowlerMetaEntry>;

interface CricsheetWicket {
  player_out: string;
  kind: string;
}

interface CricsheetDelivery {
  batter: string;
  bowler: string;
  non_striker: string;
  runs: {
    batter: number;
    extras: number;
    total: number;
    non_boundary?: boolean;
  };
  extras?: {
    wides?: number;
    noballs?: number;
    byes?: number;
    legbyes?: number;
    penalty?: number;
  };
  wickets?: CricsheetWicket[];
}

interface CricsheetMatchJson {
  info?: {
    dates?: string[];
    match_type?: string;
    event?: {
      name?: string;
    };
    venue?: string;
    city?: string;
    teams?: string[];
  };
  innings?: Array<{
    team: string;
    overs: Array<{
      over: number;
      deliveries: CricsheetDelivery[];
    }>;
  }>;
}

export const NON_BOWLER_WICKET_KINDS = new Set([
  "run out",
  "retired hurt",
  "retired out",
  "obstructing the field",
  "timed out",
  "handled the ball",
]);

export function normalizeCompetition(rawEvent?: string): string {
  const lower = (rawEvent || "").toLowerCase().trim();
  if (!lower) return "Unknown";
  if (lower.includes("indian premier league") || lower === "ipl") return "IPL";
  if (lower.includes("pakistan super league") || lower === "psl") return "PSL";
  return rawEvent!.trim();
}

export function normalizeFormat(rawFormat?: string): string {
  const upper = (rawFormat || "T20").toUpperCase();
  if (upper === "IT20" || upper === "T20" || upper === "T20I") return "T20";
  if (upper === "ODM" || upper === "ODI") return "ODI";
  if (upper === "MDM" || upper === "TEST") return "Test";
  return upper;
}

export function classifyPhase(over: number, format: string): MatchPhase {
  if (format === "ODI") {
    if (over < 10) return "powerplay";
    if (over < 40) return "middle";
    return "death";
  }
  if (format === "Test") {
    if (over < 15) return "powerplay";
    if (over < 60) return "middle";
    return "death";
  }
  // Default T20
  if (over < 6) return "powerplay";
  if (over < 15) return "middle";
  return "death";
}

export function lookupBowlerMetadata(
  bowlerName: string,
  metaMap: BowlerMetadataMap
): { arm: BowlingArm; style: BowlingStyle } {
  const cleanName = bowlerName.replace(/\s*\(\d+\)\s*$/, "").trim();
  if (metaMap[bowlerName]) {
    return metaMap[bowlerName];
  }
  if (metaMap[cleanName]) {
    return metaMap[cleanName];
  }

  // Match Cricsheet initial+surname ONLY when first token is initials (e.g. "JJ Bumrah" -> "Jasprit Bumrah")
  const tokens = cleanName.toLowerCase().replace(/[^a-z\s]/g, "").split(/\s+/).filter(Boolean);
  if (tokens.length >= 2 && tokens[0].length <= 2) {
    const firstInitial = tokens[0][0];
    const surname = tokens[tokens.length - 1];
    const matches = Object.entries(metaMap).filter(([fullName]) => {
      const fTokens = fullName.toLowerCase().replace(/[^a-z\s]/g, "").split(/\s+/).filter(Boolean);
      if (fTokens.length < 2) return false;
      return fTokens[0][0] === firstInitial && fTokens[fTokens.length - 1] === surname;
    });
    if (matches.length === 1) {
      return matches[0][1];
    }
  }

  return { arm: "unknown", style: "unknown" };
}

export function parseCricsheetMatch(
  matchJson: CricsheetMatchJson,
  matchId: string,
  metaMap: BowlerMetadataMap
): DeliveryDocument[] {
  const docs: DeliveryDocument[] = [];
  const rawFormat = matchJson.info?.match_type || "T20";
  const format = normalizeFormat(rawFormat);
  const competition = normalizeCompetition(matchJson.info?.event?.name);
  const date = matchJson.info?.dates?.[0] || "2024-01-01";
  const venue = matchJson.info?.venue || matchJson.info?.city || "Unknown Venue";
  const teams = matchJson.info?.teams || [];

  (matchJson.innings ?? []).forEach((inning, idx) => {
    const teamBatting = inning.team || teams[0] || "Team A";
    const teamBowling =
      teams.find((t) => t !== teamBatting) || teams[1] || "Team B";

    for (const overObj of inning.overs ?? []) {
      const overNum = overObj.over;
      const phase = classifyPhase(overNum, format);

      overObj.deliveries.forEach((del, ballIdx) => {
        const wides = del.extras?.wides ?? 0;
        const noballs = del.extras?.noballs ?? 0;
        const byes = del.extras?.byes ?? 0;
        const legbyes = del.extras?.legbyes ?? 0;

        const isWide = wides > 0;
        const isNoBall = noballs > 0;

        const isBatterBall = !isWide;
        const isBowlerBall = !isWide && !isNoBall;

        const wicket = del.wickets?.[0];
        const wicketKind = wicket?.kind?.toLowerCase() ?? null;
        const isWicket = Boolean(wicket);
        const isBowlerWicket = Boolean(
          wicket && wicketKind && !NON_BOWLER_WICKET_KINDS.has(wicketKind)
        );

        const bowlerMeta = lookupBowlerMetadata(del.bowler, metaMap);
        const extrasType = isWide
          ? "wides"
          : isNoBall
          ? "noballs"
          : byes > 0
          ? "byes"
          : legbyes > 0
          ? "legbyes"
          : undefined;

        docs.push({
          match_id: matchId,
          competition,
          format,
          raw_format: rawFormat,
          date,
          venue,
          team_batting: teamBatting,
          team_bowling: teamBowling,
          innings: idx + 1,
          over: overNum,
          ball: ballIdx + 1,
          phase,
          batter: del.batter,
          bowler: del.bowler,
          non_striker: del.non_striker,
          bowler_arm: bowlerMeta.arm,
          bowler_style: bowlerMeta.style,
          runs_batter: del.runs.batter,
          runs_extras: del.runs.extras,
          runs_total: del.runs.total,
          runs_bowler: del.runs.batter + wides + noballs,
          extras_type: extrasType,
          wides,
          noballs,
          byes,
          legbyes,
          is_batter_ball: isBatterBall,
          is_bowler_ball: isBowlerBall,
          is_wicket: isWicket,
          player_dismissed: wicket?.player_out ?? null,
          wicket_kind: wicketKind,
          is_bowler_wicket: isBowlerWicket,
          is_four: del.runs.batter === 4 && !del.runs.non_boundary,
          is_six: del.runs.batter === 6 && !del.runs.non_boundary,
        });
      });
    }
  });

  return docs;
}

interface SeedScenario {
  matchId: string;
  format: "T20" | "ODI";
  date: string;
  venue: string;
  teamBatting: string;
  teamBowling: string;
  batter: string;
  bowler: string;
  nonStriker: string;
  overs: Array<{
    over: number;
    outcomes: Array<{
      runsBatter: number;
      wides?: number;
      noballs?: number;
      byes?: number;
      wicketKind?: string;
      playerOut?: string;
    }>;
  }>;
}

function buildSampleSeedDeliveries(metaMap: BowlerMetadataMap): DeliveryDocument[] {
  const scenarios: SeedScenario[] = [
    // 1. Babar Azam vs Shaheen Shah Afridi (left-arm pace) - T20
    {
      matchId: "seed-t20-001",
      format: "T20",
      date: "2024-05-22",
      venue: "Gaddafi Stadium, Lahore",
      teamBatting: "Pakistan",
      teamBowling: "All Stars",
      batter: "Babar Azam",
      bowler: "Shaheen Shah Afridi",
      nonStriker: "Mohammad Rizwan",
      overs: [
        {
          over: 0,
          outcomes: [
            { runsBatter: 0 },
            { runsBatter: 4 },
            { runsBatter: 0, wides: 1 },
            { runsBatter: 1 },
            { runsBatter: 0 },
            { runsBatter: 4 },
            { runsBatter: 0 },
          ],
        },
        {
          over: 2,
          outcomes: [
            { runsBatter: 1 },
            { runsBatter: 0 },
            { runsBatter: 4, noballs: 1 },
            { runsBatter: 2 },
            { runsBatter: 0 },
            { runsBatter: 0, wicketKind: "lbw", playerOut: "Babar Azam" },
            { runsBatter: 1 },
          ],
        },
        {
          over: 8,
          outcomes: [
            { runsBatter: 1 },
            { runsBatter: 2 },
            { runsBatter: 4 },
            { runsBatter: 1 },
            { runsBatter: 0 },
            { runsBatter: 1 },
          ],
        },
        {
          over: 17,
          outcomes: [
            { runsBatter: 4 },
            { runsBatter: 6 },
            { runsBatter: 1 },
            { runsBatter: 2 },
            { runsBatter: 0, wides: 1 },
            { runsBatter: 1 },
            { runsBatter: 4 },
          ],
        },
      ],
    },
    // 2. Babar Azam vs Mitchell Starc (left-arm pace) - T20 & ODI
    {
      matchId: "seed-t20-002",
      format: "T20",
      date: "2024-06-14",
      venue: "MCG, Melbourne",
      teamBatting: "Pakistan",
      teamBowling: "Australia",
      batter: "Babar Azam",
      bowler: "Mitchell Starc",
      nonStriker: "Fakhar Zaman",
      overs: [
        {
          over: 1,
          outcomes: [
            { runsBatter: 0 },
            { runsBatter: 0 },
            { runsBatter: 4 },
            { runsBatter: 1 },
            { runsBatter: 0, wicketKind: "bowled", playerOut: "Babar Azam" },
            { runsBatter: 2 },
          ],
        },
        {
          over: 16,
          outcomes: [
            { runsBatter: 1 },
            { runsBatter: 4 },
            { runsBatter: 6 },
            { runsBatter: 1 },
            { runsBatter: 2 },
            { runsBatter: 0 },
          ],
        },
      ],
    },
    // 3. Babar Azam vs Trent Boult (left-arm pace) - T20
    {
      matchId: "seed-t20-003",
      format: "T20",
      date: "2024-04-18",
      venue: "Eden Park, Auckland",
      teamBatting: "Pakistan",
      teamBowling: "New Zealand",
      batter: "Babar Azam",
      bowler: "Trent Boult",
      nonStriker: "Mohammad Rizwan",
      overs: [
        {
          over: 0,
          outcomes: [
            { runsBatter: 0 },
            { runsBatter: 1 },
            { runsBatter: 4 },
            { runsBatter: 0 },
            { runsBatter: 2 },
            { runsBatter: 0 },
          ],
        },
        {
          over: 4,
          outcomes: [
            { runsBatter: 4 },
            { runsBatter: 0 },
            { runsBatter: 1 },
            { runsBatter: 0 },
            { runsBatter: 0, wicketKind: "caught", playerOut: "Babar Azam" },
            { runsBatter: 1 },
          ],
        },
      ],
    },
    // 4. Babar Azam vs Rashid Khan (right-arm spin) - T20
    {
      matchId: "seed-t20-004",
      format: "T20",
      date: "2024-05-02",
      venue: "Sharjah Cricket Stadium",
      teamBatting: "Pakistan",
      teamBowling: "Afghanistan",
      batter: "Babar Azam",
      bowler: "Rashid Khan",
      nonStriker: "Mohammad Rizwan",
      overs: [
        {
          over: 7,
          outcomes: [
            { runsBatter: 1 },
            { runsBatter: 0 },
            { runsBatter: 1 },
            { runsBatter: 4 },
            { runsBatter: 0 },
            { runsBatter: 1 },
          ],
        },
        {
          over: 11,
          outcomes: [
            { runsBatter: 0 },
            { runsBatter: 2 },
            { runsBatter: 1 },
            { runsBatter: 0 },
            { runsBatter: 1, wicketKind: "run out", playerOut: "Babar Azam" },
            { runsBatter: 0 },
          ],
        },
      ],
    },
    // 5. Virat Kohli vs Mitchell Starc (left-arm pace) - T20
    {
      matchId: "seed-t20-005",
      format: "T20",
      date: "2024-06-24",
      venue: "Daren Sammy National Cricket Stadium",
      teamBatting: "India",
      teamBowling: "Australia",
      batter: "Virat Kohli",
      bowler: "Mitchell Starc",
      nonStriker: "Rohit Sharma",
      overs: [
        {
          over: 1,
          outcomes: [
            { runsBatter: 0 },
            { runsBatter: 4 },
            { runsBatter: 1 },
            { runsBatter: 6 },
            { runsBatter: 0, wides: 1 },
            { runsBatter: 1 },
            { runsBatter: 2 },
          ],
        },
        {
          over: 9,
          outcomes: [
            { runsBatter: 1 },
            { runsBatter: 2 },
            { runsBatter: 4 },
            { runsBatter: 0 },
            { runsBatter: 1 },
            { runsBatter: 4 },
          ],
        },
        {
          over: 17,
          outcomes: [
            { runsBatter: 6 },
            { runsBatter: 1 },
            { runsBatter: 4 },
            { runsBatter: 2 },
            { runsBatter: 0, wicketKind: "caught", playerOut: "Virat Kohli" },
            { runsBatter: 1 },
          ],
        },
      ],
    },
    // 6. Virat Kohli vs Shaheen Shah Afridi (left-arm pace) - T20
    {
      matchId: "seed-t20-006",
      format: "T20",
      date: "2024-06-09",
      venue: "Nassau County International Cricket Stadium, New York",
      teamBatting: "India",
      teamBowling: "Pakistan",
      batter: "Virat Kohli",
      bowler: "Shaheen Shah Afridi",
      nonStriker: "Rohit Sharma",
      overs: [
        {
          over: 0,
          outcomes: [
            { runsBatter: 4 },
            { runsBatter: 0 },
            { runsBatter: 1 },
            { runsBatter: 0 },
            { runsBatter: 2 },
            { runsBatter: 1 },
          ],
        },
        {
          over: 18,
          outcomes: [
            { runsBatter: 6 },
            { runsBatter: 2 },
            { runsBatter: 4 },
            { runsBatter: 0, wides: 1 },
            { runsBatter: 1 },
            { runsBatter: 6 },
            { runsBatter: 2 },
          ],
        },
      ],
    },
    // 7. Rohit Sharma vs Adam Zampa (right-arm spin) & Ravindra Jadeja (left-arm spin) - T20
    {
      matchId: "seed-t20-007",
      format: "T20",
      date: "2024-06-24",
      venue: "Daren Sammy National Cricket Stadium",
      teamBatting: "India",
      teamBowling: "Australia",
      batter: "Rohit Sharma",
      bowler: "Adam Zampa",
      nonStriker: "Suryakumar Yadav",
      overs: [
        {
          over: 4,
          outcomes: [
            { runsBatter: 6 },
            { runsBatter: 4 },
            { runsBatter: 1 },
            { runsBatter: 6 },
            { runsBatter: 0 },
            { runsBatter: 4 },
          ],
        },
        {
          over: 8,
          outcomes: [
            { runsBatter: 1 },
            { runsBatter: 6 },
            { runsBatter: 0 },
            { runsBatter: 4 },
            { runsBatter: 0, wicketKind: "caught", playerOut: "Rohit Sharma" },
            { runsBatter: 1 },
          ],
        },
      ],
    },
    {
      matchId: "seed-t20-008",
      format: "T20",
      date: "2024-05-11",
      venue: "Wankhede Stadium, Mumbai",
      teamBatting: "India",
      teamBowling: "England",
      batter: "Rohit Sharma",
      bowler: "Adil Rashid",
      nonStriker: "Virat Kohli",
      overs: [
        {
          over: 5,
          outcomes: [
            { runsBatter: 4 },
            { runsBatter: 6 },
            { runsBatter: 0, wides: 1 },
            { runsBatter: 1 },
            { runsBatter: 4 },
            { runsBatter: 2 },
            { runsBatter: 6 },
          ],
        },
        {
          over: 10,
          outcomes: [
            { runsBatter: 1 },
            { runsBatter: 4 },
            { runsBatter: 1 },
            { runsBatter: 0 },
            { runsBatter: 6 },
            { runsBatter: 0, wicketKind: "lbw", playerOut: "Rohit Sharma" },
          ],
        },
      ],
    },
    // 8. Jasprit Bumrah death overs & powerplay bowling - T20
    {
      matchId: "seed-t20-009",
      format: "T20",
      date: "2024-06-09",
      venue: "Nassau County International Cricket Stadium, New York",
      teamBatting: "Pakistan",
      teamBowling: "India",
      batter: "Mohammad Rizwan",
      bowler: "Jasprit Bumrah",
      nonStriker: "Babar Azam",
      overs: [
        {
          over: 2,
          outcomes: [
            { runsBatter: 0 },
            { runsBatter: 1 },
            { runsBatter: 0 },
            { runsBatter: 0 },
            { runsBatter: 0, wicketKind: "bowled", playerOut: "Mohammad Rizwan" },
            { runsBatter: 0 },
          ],
        },
        {
          over: 16,
          outcomes: [
            { runsBatter: 0 },
            { runsBatter: 1 },
            { runsBatter: 0 },
            { runsBatter: 1 },
            { runsBatter: 0, wicketKind: "caught", playerOut: "Mohammad Rizwan" },
            { runsBatter: 0 },
          ],
        },
        {
          over: 18,
          outcomes: [
            { runsBatter: 1 },
            { runsBatter: 0 },
            { runsBatter: 0, wides: 1 },
            { runsBatter: 0 },
            { runsBatter: 2 },
            { runsBatter: 0, wicketKind: "bowled", playerOut: "Mohammad Rizwan" },
            { runsBatter: 1 },
          ],
        },
      ],
    },
    {
      matchId: "seed-t20-010",
      format: "T20",
      date: "2024-06-29",
      venue: "Kensington Oval, Barbados",
      teamBatting: "England",
      teamBowling: "India",
      batter: "Jos Buttler",
      bowler: "Jasprit Bumrah",
      nonStriker: "Glenn Maxwell",
      overs: [
        {
          over: 15,
          outcomes: [
            { runsBatter: 1 },
            { runsBatter: 0 },
            { runsBatter: 0 },
            { runsBatter: 4 },
            { runsBatter: 1 },
            { runsBatter: 0 },
          ],
        },
        {
          over: 19,
          outcomes: [
            { runsBatter: 0 },
            { runsBatter: 1 },
            { runsBatter: 0, wicketKind: "run out", playerOut: "Jos Buttler" },
            { runsBatter: 2 },
            { runsBatter: 0 },
            { runsBatter: 0, wicketKind: "bowled", playerOut: "Jos Buttler" },
          ],
        },
      ],
    },
    // 9. Suryakumar Yadav vs Kuldeep Yadav / Rashid Khan - T20
    {
      matchId: "seed-t20-011",
      format: "T20",
      date: "2024-06-20",
      venue: "Kensington Oval, Barbados",
      teamBatting: "India",
      teamBowling: "Afghanistan",
      batter: "Suryakumar Yadav",
      bowler: "Rashid Khan",
      nonStriker: "Virat Kohli",
      overs: [
        {
          over: 10,
          outcomes: [
            { runsBatter: 4 },
            { runsBatter: 6 },
            { runsBatter: 1 },
            { runsBatter: 4 },
            { runsBatter: 0 },
            { runsBatter: 2 },
          ],
        },
        {
          over: 14,
          outcomes: [
            { runsBatter: 1 },
            { runsBatter: 6 },
            { runsBatter: 0 },
            { runsBatter: 4 },
            { runsBatter: 1 },
            { runsBatter: 0, wicketKind: "caught", playerOut: "Suryakumar Yadav" },
          ],
        },
      ],
    },
    // 10. Babar Azam vs Ravindra Jadeja (left-arm spin) - ODI
    {
      matchId: "seed-odi-001",
      format: "ODI",
      date: "2023-10-14",
      venue: "Narendra Modi Stadium, Ahmedabad",
      teamBatting: "Pakistan",
      teamBowling: "India",
      batter: "Babar Azam",
      bowler: "Ravindra Jadeja",
      nonStriker: "Mohammad Rizwan",
      overs: [
        {
          over: 22,
          outcomes: [
            { runsBatter: 1 },
            { runsBatter: 0 },
            { runsBatter: 1 },
            { runsBatter: 4 },
            { runsBatter: 0 },
            { runsBatter: 1 },
          ],
        },
        {
          over: 26,
          outcomes: [
            { runsBatter: 0 },
            { runsBatter: 1 },
            { runsBatter: 2 },
            { runsBatter: 0 },
            { runsBatter: 1 },
            { runsBatter: 0 },
          ],
        },
      ],
    },
  ];

  const docs: DeliveryDocument[] = [];
  for (const sc of scenarios) {
    const bowlerMeta = lookupBowlerMetadata(sc.bowler, metaMap);
    for (const overBlock of sc.overs) {
      const phase = classifyPhase(overBlock.over, sc.format);
      overBlock.outcomes.forEach((out, idx) => {
        const wides = out.wides ?? 0;
        const noballs = out.noballs ?? 0;
        const byes = out.byes ?? 0;
        const isWide = wides > 0;
        const isNoBall = noballs > 0;
        const wicketKind = out.wicketKind?.toLowerCase() ?? null;
        const isWicket = Boolean(wicketKind);
        const isBowlerWicket = Boolean(
          wicketKind && !NON_BOWLER_WICKET_KINDS.has(wicketKind)
        );

        docs.push({
          match_id: sc.matchId,
          competition: sc.format === "T20" ? "Sample" : "Sample",
          format: sc.format,
          raw_format: sc.format,
          date: sc.date,
          venue: sc.venue,
          team_batting: sc.teamBatting,
          team_bowling: sc.teamBowling,
          innings: 1,
          over: overBlock.over,
          ball: idx + 1,
          phase,
          batter: sc.batter,
          bowler: sc.bowler,
          non_striker: sc.nonStriker,
          bowler_arm: bowlerMeta.arm,
          bowler_style: bowlerMeta.style,
          runs_batter: out.runsBatter,
          runs_extras: wides + noballs + byes,
          runs_total: out.runsBatter + wides + noballs + byes,
          runs_bowler: out.runsBatter + wides + noballs,
          extras_type: isWide
            ? "wides"
            : isNoBall
            ? "noballs"
            : byes > 0
            ? "byes"
            : undefined,
          wides,
          noballs,
          byes,
          legbyes: 0,
          is_batter_ball: !isWide,
          is_bowler_ball: !isWide && !isNoBall,
          is_wicket: isWicket,
          player_dismissed: out.playerOut ?? null,
          wicket_kind: wicketKind,
          is_bowler_wicket: isBowlerWicket,
          is_four: out.runsBatter === 4,
          is_six: out.runsBatter === 6,
        });
      });
    }
  }

  return docs;
}

function collectJsonFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectJsonFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith(".json")) {
      results.push(fullPath);
    }
  }
  return results;
}

async function main() {
  const args = process.argv.slice(2);
  const seedSample = args.includes("--seed-sample");
  const urlArg =
    args.find((a) => a.startsWith("--url="))?.slice("--url=".length) ||
    process.env.DATABASE_URL_UNPOOLED?.trim();

  const metaPath = path.resolve(process.cwd(), "data/bowler-metadata.json");
  const metaMap: BowlerMetadataMap = JSON.parse(
    fs.readFileSync(metaPath, "utf-8")
  );

  let deliveries: DeliveryDocument[] = [];
  let source: DatasetSource = "Sample Seed Dataset";
  let matchCount = 0;

  if (seedSample) {
    deliveries = buildSampleSeedDeliveries(metaMap);
    source = "Sample Seed Dataset";
    matchCount = new Set(deliveries.map((d) => d.match_id)).size;
    console.log(
      `[ingest] Generated ${deliveries.length} deliveries across ${matchCount} sample matches.`
    );
  } else {
    const cricsheetDir = path.resolve(process.cwd(), "data/cricsheet");
    const files = collectJsonFiles(cricsheetDir);
    if (files.length === 0) {
      console.error(
        `[ingest] No Cricsheet JSON files found in ${cricsheetDir}.\n` +
          `Drop Cricsheet JSON match files there or run with --seed-sample.`
      );
      process.exit(1);
    }

    for (const filePath of files) {
      const raw = JSON.parse(fs.readFileSync(filePath, "utf-8")) as CricsheetMatchJson;
      const matchId = path.basename(filePath, ".json");
      const parsed = parseCricsheetMatch(raw, matchId, metaMap);
      deliveries.push(...parsed);
    }
    source = "Cricsheet Match Data";
    matchCount = files.length;
    console.log(
      `[ingest] Parsed ${deliveries.length} deliveries from ${matchCount} Cricsheet files.`
    );
  }

  const pool = await getDb(urlArg);
  const formats = Array.from(new Set(deliveries.map((d) => d.format))).sort();
  const ingestedAt = new Date().toISOString();

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM deliveries");

    const COLUMNS_PER_ROW = 34;
    const BATCH_SIZE = 700;

    for (let start = 0; start < deliveries.length; start += BATCH_SIZE) {
      const batch = deliveries.slice(start, start + BATCH_SIZE);
      const values: unknown[] = [];
      const rowPlaceholders: string[] = [];

      batch.forEach((d, rowIdx) => {
        const base = rowIdx * COLUMNS_PER_ROW;
        const placeholders = Array.from(
          { length: COLUMNS_PER_ROW },
          (_, colIdx) => `$${base + colIdx + 1}`
        );
        rowPlaceholders.push(`(${placeholders.join(", ")})`);
        values.push(
          d.match_id,
          d.competition ?? "Unknown",
          d.format,
          d.raw_format ?? null,
          d.date,
          d.venue,
          d.team_batting,
          d.team_bowling,
          d.innings,
          d.over,
          d.ball,
          d.phase,
          d.batter,
          d.bowler,
          d.non_striker,
          d.bowler_arm,
          d.bowler_style,
          d.runs_batter,
          d.runs_extras,
          d.runs_total,
          d.runs_bowler,
          d.extras_type ?? null,
          d.wides,
          d.noballs,
          d.byes,
          d.legbyes,
          d.is_batter_ball ? 1 : 0,
          d.is_bowler_ball ? 1 : 0,
          d.is_wicket ? 1 : 0,
          d.player_dismissed,
          d.wicket_kind,
          d.is_bowler_wicket ? 1 : 0,
          d.is_four ? 1 : 0,
          d.is_six ? 1 : 0
        );
      });

      await client.query(
        `INSERT INTO deliveries (
          match_id, competition, format, raw_format, date, venue, team_batting, team_bowling,
          innings, over, ball, phase, batter, bowler, non_striker,
          bowler_arm, bowler_style, runs_batter, runs_extras, runs_total, runs_bowler,
          extras_type, wides, noballs, byes, legbyes,
          is_batter_ball, is_bowler_ball, is_wicket, player_dismissed, wicket_kind,
          is_bowler_wicket, is_four, is_six
        ) VALUES ${rowPlaceholders.join(", ")}`,
        values
      );
    }

    await client.query(
      `INSERT INTO metadata (key, source, match_count, delivery_count, formats_json, ingested_at)
       VALUES ('dataset_info', $1, $2, $3, $4, $5)
       ON CONFLICT (key) DO UPDATE SET
         source = EXCLUDED.source,
         match_count = EXCLUDED.match_count,
         delivery_count = EXCLUDED.delivery_count,
         formats_json = EXCLUDED.formats_json,
         ingested_at = EXCLUDED.ingested_at`,
      [source, matchCount, deliveries.length, JSON.stringify(formats), ingestedAt]
    );

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  await ensureIndexes(pool);
  console.log(
    `[ingest] Successfully stored "${source}" (${deliveries.length} deliveries, formats: ${formats.join(", ")}).`
  );
  await closeDb();
}

const isDirectExecution =
  typeof require !== "undefined" && require.main === module;

if (isDirectExecution || process.argv[1]?.endsWith("ingest-cricsheet.ts")) {
  main().catch(async (err) => {
    console.error("[ingest] Failed:", err);
    await closeDb().catch(() => {});
    process.exit(1);
  });
}
