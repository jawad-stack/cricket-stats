import fs from "node:fs";
import path from "node:path";

export interface CricsheetFixtureOptions {
  projectRoot: string;
  targetDir: string;
  matches: Array<{ filename: string; content: unknown }>;
}

export function writeCricsheetFixtureWorkspace(opts: CricsheetFixtureOptions): {
  cricsheetDir: string;
} {
  const dataDir = path.join(opts.targetDir, "data");
  const cricsheetDir = path.join(dataDir, "cricsheet");
  fs.mkdirSync(cricsheetDir, { recursive: true });

  const srcBowlerMeta = path.join(opts.projectRoot, "data", "bowler-metadata.json");
  const destBowlerMeta = path.join(dataDir, "bowler-metadata.json");
  fs.copyFileSync(srcBowlerMeta, destBowlerMeta);

  for (const match of opts.matches) {
    fs.writeFileSync(
      path.join(cricsheetDir, match.filename),
      JSON.stringify(match.content, null, 2),
      "utf-8"
    );
  }

  return { cricsheetDir };
}

export function createCricketRulesMatchJson() {
  return {
    info: {
      dates: ["2025-01-15"],
      match_type: "IT20",
      venue: "Synthetic Test Oval",
      teams: ["Alpha XI", "Beta XI"],
    },
    innings: [
      {
        team: "Alpha XI",
        overs: [
          {
            over: 0,
            deliveries: [
              {
                batter: "Aarav Striker",
                bowler: "JJ Bumrah",
                non_striker: "Aarav Partner",
                runs: { batter: 0, extras: 0, total: 0 },
              },
              {
                batter: "Aarav Striker",
                bowler: "JJ Bumrah",
                non_striker: "Aarav Partner",
                runs: { batter: 0, extras: 1, total: 1 },
                extras: { wides: 1 },
              },
              {
                batter: "Aarav Striker",
                bowler: "JJ Bumrah",
                non_striker: "Aarav Partner",
                runs: { batter: 4, extras: 1, total: 5 },
                extras: { noballs: 1 },
              },
              {
                batter: "Aarav Striker",
                bowler: "JJ Bumrah",
                non_striker: "Aarav Partner",
                runs: { batter: 0, extras: 3, total: 3 },
                extras: { noballs: 1, legbyes: 2 },
              },
              {
                batter: "Aarav Striker",
                bowler: "JJ Bumrah",
                non_striker: "Aarav Partner",
                runs: { batter: 4, extras: 0, total: 4, non_boundary: true },
              },
              {
                batter: "Aarav Striker",
                bowler: "JJ Bumrah",
                non_striker: "Aarav Partner",
                runs: { batter: 6, extras: 0, total: 6, non_boundary: true },
              },
              {
                batter: "Aarav Striker",
                bowler: "JJ Bumrah",
                non_striker: "Aarav Partner",
                runs: { batter: 6, extras: 0, total: 6 },
              },
            ],
          },
          {
            over: 8,
            deliveries: [
              {
                batter: "Aarav Striker",
                bowler: "JJ Bumrah",
                non_striker: "Aarav Partner",
                runs: { batter: 0, extras: 0, total: 0 },
                wickets: [{ player_out: "Aarav Striker", kind: "run out" }],
              },
              {
                batter: "Aarav Striker",
                bowler: "JJ Bumrah",
                non_striker: "Aarav Partner",
                runs: { batter: 0, extras: 0, total: 0 },
                wickets: [{ player_out: "Aarav Striker", kind: "retired hurt" }],
              },
              {
                batter: "Aarav Striker",
                bowler: "JJ Bumrah",
                non_striker: "Aarav Partner",
                runs: { batter: 1, extras: 0, total: 1 },
                wickets: [{ player_out: "Aarav Striker", kind: "obstructing the field" }],
              },
              {
                batter: "Aarav Striker",
                bowler: "JJ Bumrah",
                non_striker: "Aarav Partner",
                runs: { batter: 0, extras: 0, total: 0 },
                wickets: [{ player_out: "Aarav Striker", kind: "retired out" }],
              },
              {
                batter: "Aarav Striker",
                bowler: "JJ Bumrah",
                non_striker: "Aarav Partner",
                runs: { batter: 0, extras: 0, total: 0 },
                wickets: [{ player_out: "Aarav Striker", kind: "timed out" }],
              },
              {
                batter: "Aarav Striker",
                bowler: "JJ Bumrah",
                non_striker: "Aarav Partner",
                runs: { batter: 0, extras: 0, total: 0 },
                wickets: [{ player_out: "Aarav Striker", kind: "handled the ball" }],
              },
            ],
          },
          {
            over: 16,
            deliveries: [
              {
                batter: "Aarav Striker",
                bowler: "JJ Bumrah",
                non_striker: "Aarav Partner",
                runs: { batter: 0, extras: 0, total: 0 },
                wickets: [{ player_out: "Aarav Striker", kind: "caught" }],
              },
              {
                batter: "Aarav Striker",
                bowler: "JJ Bumrah",
                non_striker: "Aarav Partner",
                runs: { batter: 1, extras: 0, total: 1 },
                wickets: [{ player_out: "Aarav Partner", kind: "run out" }],
              },
            ],
          },
        ],
      },
    ],
  };
}

export function createZeroDivisionMatchJson() {
  return {
    info: {
      dates: ["2025-01-16"],
      match_type: "ODM",
      city: "Zero City",
      teams: ["Gamma XI", "Delta XI"],
    },
    innings: [
      {
        team: "Gamma XI",
        overs: [
          {
            over: 0,
            deliveries: [
              {
                batter: "Wides Only Batter",
                bowler: "MA Starc",
                non_striker: "Zero Partner",
                runs: { batter: 0, extras: 1, total: 1 },
                extras: { wides: 1 },
              },
              {
                batter: "Wides Only Batter",
                bowler: "MA Starc",
                non_striker: "Zero Partner",
                runs: { batter: 0, extras: 1, total: 1 },
                extras: { wides: 1 },
              },
            ],
          },
        ],
      },
    ],
  };
}

export function createTestFormatMatchJson() {
  return {
    info: {
      dates: ["2025-01-17"],
      match_type: "MDM",
      venue: "Lord's Cricket Ground",
      teams: ["Red Ball XI", "White Ball XI"],
    },
    innings: [
      {
        team: "Red Ball XI",
        overs: [
          {
            over: 10,
            deliveries: [
              {
                batter: "Redball Batter",
                bowler: "Mystery Spinner",
                non_striker: "Other Batter",
                runs: { batter: 4, extras: 0, total: 4 },
              },
            ],
          },
          {
            over: 30,
            deliveries: [
              {
                batter: "Redball Batter",
                bowler: "Mystery Spinner",
                non_striker: "Other Batter",
                runs: { batter: 1, extras: 0, total: 1 },
              },
            ],
          },
          {
            over: 65,
            deliveries: [
              {
                batter: "Redball Batter",
                bowler: "Mystery Spinner",
                non_striker: "Other Batter",
                runs: { batter: 2, extras: 0, total: 2 },
              },
            ],
          },
        ],
      },
    ],
  };
}
