import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });
dotenv.config();
if (process.env.TEST_USE_GEMINI !== "1") {
  delete process.env.GOOGLE_API_KEY;
}
import { runTacticalQuery } from "../src/agent/graph";
import {
  aggregateBatterProfile,
  aggregateBowlerProfile,
  aggregateMatchup,
} from "../src/lib/aggregations";
import {
  closeDb,
  ensureIndexes,
  ensureSchema,
  getDatasetMetadata,
  getDb,
  type Db,
} from "../src/lib/db";
import { invalidatePlayerCache, resolvePlayerName } from "../src/lib/players";
import type { DeliveryDocument } from "../src/types/cricket";
import {
  lookupBowlerMetadata,
  parseCricsheetMatch,
} from "./ingest-cricsheet";

interface IsolatedPgHandle {
  db: Db;
  close: () => Promise<void>;
}

async function createIsolatedPgDb(): Promise<IsolatedPgHandle> {
  const pool = await getDb(
    process.env.TEST_DATABASE_URL || process.env.DATABASE_URL
  );
  const client = await pool.connect();
  const schemaName = `tse_test_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;

  try {
    await client.query(`CREATE SCHEMA "${schemaName}"`);
    await client.query(`SET search_path TO "${schemaName}"`);
    await ensureSchema(client);
  } catch (err) {
    await client
      .query(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`)
      .catch(() => {});
    client.release();
    throw err;
  }

  return {
    db: client,
    close: async () => {
      try {
        await client.query(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`);
        await client.query("RESET search_path").catch(() => {});
      } finally {
        client.release();
      }
    },
  };
}

async function seedPgFixtures(
  db: Db,
  fixtures: DeliveryDocument[],
  matchCount: number,
  formats: string[]
): Promise<void> {
  await db.query("DELETE FROM deliveries");
  await db.query("DELETE FROM metadata");

  if (fixtures.length > 0) {
    const COLUMNS_PER_ROW = 33;
    const values: unknown[] = [];
    const rowPlaceholders: string[] = [];

    fixtures.forEach((d, rowIdx) => {
      const base = rowIdx * COLUMNS_PER_ROW;
      const placeholders = Array.from(
        { length: COLUMNS_PER_ROW },
        (_, colIdx) => `$${base + colIdx + 1}`
      );
      rowPlaceholders.push(`(${placeholders.join(", ")})`);
      values.push(
        d.match_id,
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

    await db.query(
      `INSERT INTO deliveries (
        match_id, format, raw_format, date, venue, team_batting, team_bowling,
        innings, over, ball, phase, batter, bowler, non_striker,
        bowler_arm, bowler_style, runs_batter, runs_extras, runs_total, runs_bowler,
        extras_type, wides, noballs, byes, legbyes,
        is_batter_ball, is_bowler_ball, is_wicket, player_dismissed, wicket_kind,
        is_bowler_wicket, is_four, is_six
      ) VALUES ${rowPlaceholders.join(", ")}`,
      values
    );
  }

  await db.query(
    `INSERT INTO metadata (key, source, match_count, delivery_count, formats_json, ingested_at)
     VALUES ('dataset_info', 'Sample Seed Dataset', $1, $2, $3, $4)
     ON CONFLICT (key) DO UPDATE SET
       source = EXCLUDED.source,
       match_count = EXCLUDED.match_count,
       delivery_count = EXCLUDED.delivery_count,
       formats_json = EXCLUDED.formats_json,
       ingested_at = EXCLUDED.ingested_at`,
    [matchCount, fixtures.length, JSON.stringify(formats), new Date().toISOString()]
  );

  await ensureIndexes(db);
  invalidatePlayerCache();
}

function makeDelivery(
  overrides: Partial<DeliveryDocument>
): DeliveryDocument {
  return {
    match_id: "test-match-1",
    format: "T20",
    date: "2024-06-01",
    venue: "Test Ground",
    team_batting: "Team A",
    team_bowling: "Team B",
    innings: 1,
    over: 0,
    ball: 1,
    phase: "powerplay",
    batter: "Babar Azam",
    bowler: "Shaheen Shah Afridi",
    non_striker: "Mohammad Rizwan",
    bowler_arm: "left",
    bowler_style: "pace",
    runs_batter: 0,
    runs_extras: 0,
    runs_total: 0,
    runs_bowler: 0,
    wides: 0,
    noballs: 0,
    byes: 0,
    legbyes: 0,
    is_batter_ball: true,
    is_bowler_ball: true,
    is_wicket: false,
    player_dismissed: null,
    wicket_kind: null,
    is_bowler_wicket: false,
    is_four: false,
    is_six: false,
    ...overrides,
  };
}

async function seedTestFixtures(db: Db): Promise<void> {
  // Carefully constructed deliveries to verify cricket math:
  // Matchup: Babar Azam vs Shaheen Shah Afridi
  // 1. Legal dot ball (batter ball: +1, bowler ball: +1, runs: 0)
  // 2. Legal 4 (batter ball: +1, bowler ball: +1, runs: 4, four: true)
  // 3. Wide (batter ball: 0, bowler ball: 0, bowler runs: +1, wides: 1)
  // 4. No-ball with 4 off bat (batter ball: +1, bowler ball: 0, batter runs: 4, bowler runs: 5, noballs: 1)
  // 5. Legal 1 + Run-out of Babar Azam (batter ball: +1, bowler ball: +1, batter runs: 1, dismissal: +1, bowlerWicket: 0!)
  // 6. Legal 0 + Obstructing the field (batter ball: +1, bowler ball: +1, dismissal: +1, bowlerWicket: 0!)
  // 7. Legal 6
  // 8. Legal 0 + Bowled (bowlerWicket: 1)
  const fixtures: DeliveryDocument[] = [
    makeDelivery({ ball: 1, runs_batter: 0, runs_total: 0, runs_bowler: 0 }),
    makeDelivery({
      ball: 2,
      runs_batter: 4,
      runs_total: 4,
      runs_bowler: 4,
      is_four: true,
    }),
    makeDelivery({
      ball: 3,
      runs_batter: 0,
      runs_extras: 1,
      runs_total: 1,
      runs_bowler: 1,
      wides: 1,
      extras_type: "wides",
      is_batter_ball: false,
      is_bowler_ball: false,
    }),
    makeDelivery({
      ball: 4,
      runs_batter: 4,
      runs_extras: 1,
      runs_total: 5,
      runs_bowler: 5,
      noballs: 1,
      extras_type: "noballs",
      is_batter_ball: true,
      is_bowler_ball: false,
      is_four: true,
    }),
    makeDelivery({
      ball: 5,
      runs_batter: 1,
      runs_total: 1,
      runs_bowler: 1,
      is_wicket: true,
      player_dismissed: "Babar Azam",
      wicket_kind: "run out",
      is_bowler_wicket: false,
    }),
    makeDelivery({
      ball: 6,
      runs_batter: 0,
      runs_total: 0,
      runs_bowler: 0,
      is_wicket: true,
      player_dismissed: "Babar Azam",
      wicket_kind: "obstructing the field",
      is_bowler_wicket: false,
    }),
    makeDelivery({
      over: 16,
      phase: "death",
      ball: 1,
      runs_batter: 6,
      runs_total: 6,
      runs_bowler: 6,
      is_six: true,
    }),
    makeDelivery({
      over: 16,
      phase: "death",
      ball: 2,
      runs_batter: 0,
      runs_total: 0,
      runs_bowler: 0,
      is_wicket: true,
      player_dismissed: "Babar Azam",
      wicket_kind: "bowled",
      is_bowler_wicket: true,
    }),
    // Extra delivery for zero-dismissal average guard check (Virat Kohli vs Rashid Khan)
    makeDelivery({
      over: 8,
      phase: "middle",
      ball: 1,
      batter: "Virat Kohli",
      bowler: "Rashid Khan",
      bowler_arm: "right",
      bowler_style: "spin",
      runs_batter: 6,
      runs_total: 6,
      runs_bowler: 6,
      is_six: true,
    }),
    // Extended fixture group: Suryakumar Yadav vs Mitchell Starc (death overs)
    // Verifies all 6 non-bowler dismissal kinds, wides, no-balls, and bowler runs vs byes/legbyes
    makeDelivery({
      match_id: "test-match-2",
      over: 17,
      phase: "death",
      ball: 1,
      batter: "Suryakumar Yadav",
      bowler: "Mitchell Starc",
      bowler_arm: "left",
      bowler_style: "pace",
      runs_batter: 1,
      runs_total: 1,
      runs_bowler: 1,
      is_wicket: true,
      player_dismissed: "Suryakumar Yadav",
      wicket_kind: "run out",
      is_bowler_wicket: false,
    }),
    makeDelivery({
      match_id: "test-match-2",
      over: 17,
      phase: "death",
      ball: 2,
      batter: "Suryakumar Yadav",
      bowler: "Mitchell Starc",
      bowler_arm: "left",
      bowler_style: "pace",
      is_wicket: true,
      player_dismissed: "Suryakumar Yadav",
      wicket_kind: "retired hurt",
      is_bowler_wicket: false,
    }),
    makeDelivery({
      match_id: "test-match-2",
      over: 17,
      phase: "death",
      ball: 3,
      batter: "Suryakumar Yadav",
      bowler: "Mitchell Starc",
      bowler_arm: "left",
      bowler_style: "pace",
      is_wicket: true,
      player_dismissed: "Suryakumar Yadav",
      wicket_kind: "obstructing the field",
      is_bowler_wicket: false,
    }),
    makeDelivery({
      match_id: "test-match-2",
      over: 17,
      phase: "death",
      ball: 4,
      batter: "Suryakumar Yadav",
      bowler: "Mitchell Starc",
      bowler_arm: "left",
      bowler_style: "pace",
      is_wicket: true,
      player_dismissed: "Suryakumar Yadav",
      wicket_kind: "retired out",
      is_bowler_wicket: false,
    }),
    makeDelivery({
      match_id: "test-match-2",
      over: 17,
      phase: "death",
      ball: 5,
      batter: "Suryakumar Yadav",
      bowler: "Mitchell Starc",
      bowler_arm: "left",
      bowler_style: "pace",
      is_wicket: true,
      player_dismissed: "Suryakumar Yadav",
      wicket_kind: "timed out",
      is_bowler_wicket: false,
    }),
    makeDelivery({
      match_id: "test-match-2",
      over: 17,
      phase: "death",
      ball: 6,
      batter: "Suryakumar Yadav",
      bowler: "Mitchell Starc",
      bowler_arm: "left",
      bowler_style: "pace",
      is_wicket: true,
      player_dismissed: "Suryakumar Yadav",
      wicket_kind: "handled the ball",
      is_bowler_wicket: false,
    }),
    makeDelivery({
      match_id: "test-match-2",
      over: 18,
      phase: "death",
      ball: 1,
      batter: "Suryakumar Yadav",
      bowler: "Mitchell Starc",
      bowler_arm: "left",
      bowler_style: "pace",
      is_wicket: true,
      player_dismissed: "Suryakumar Yadav",
      wicket_kind: "caught",
      is_bowler_wicket: true,
    }),
    makeDelivery({
      match_id: "test-match-2",
      over: 18,
      phase: "death",
      ball: 2,
      batter: "Suryakumar Yadav",
      bowler: "Mitchell Starc",
      bowler_arm: "left",
      bowler_style: "pace",
      runs_batter: 0,
      runs_extras: 2,
      runs_total: 2,
      runs_bowler: 2,
      wides: 2,
      extras_type: "wides",
      is_batter_ball: false,
      is_bowler_ball: false,
    }),
    makeDelivery({
      match_id: "test-match-2",
      over: 18,
      phase: "death",
      ball: 3,
      batter: "Suryakumar Yadav",
      bowler: "Mitchell Starc",
      bowler_arm: "left",
      bowler_style: "pace",
      runs_batter: 4,
      runs_extras: 1,
      runs_total: 5,
      runs_bowler: 5,
      noballs: 1,
      extras_type: "noballs",
      is_batter_ball: true,
      is_bowler_ball: false,
      is_four: true,
    }),
    makeDelivery({
      match_id: "test-match-2",
      over: 18,
      phase: "death",
      ball: 4,
      batter: "Suryakumar Yadav",
      bowler: "Mitchell Starc",
      bowler_arm: "left",
      bowler_style: "pace",
      runs_batter: 0,
      runs_extras: 3,
      runs_total: 3,
      runs_bowler: 1,
      noballs: 1,
      byes: 2,
      extras_type: "noballs",
      is_batter_ball: true,
      is_bowler_ball: false,
    }),
    makeDelivery({
      match_id: "test-match-2",
      over: 18,
      phase: "death",
      ball: 5,
      batter: "Suryakumar Yadav",
      bowler: "Mitchell Starc",
      bowler_arm: "left",
      bowler_style: "pace",
      runs_batter: 0,
      runs_extras: 4,
      runs_total: 4,
      runs_bowler: 0,
      legbyes: 4,
      extras_type: "legbyes",
      is_batter_ball: true,
      is_bowler_ball: true,
    }),
    // Extras-only bowler fixture for zero legal balls zero-division guard
    makeDelivery({
      match_id: "test-match-2",
      over: 19,
      phase: "death",
      ball: 1,
      batter: "Rohit Sharma",
      bowler: "Pat Cummins",
      bowler_arm: "right",
      bowler_style: "pace",
      runs_batter: 0,
      runs_extras: 1,
      runs_total: 1,
      runs_bowler: 1,
      wides: 1,
      extras_type: "wides",
      is_batter_ball: false,
      is_bowler_ball: false,
    }),
  ];

  await seedPgFixtures(db, fixtures, 2, ["T20"]);
}

async function runTests() {
  console.log("[test-engine] Starting isolated PostgreSQL test schema...");
  const mainHandle = await createIsolatedPgDb();
  const db = mainHandle.db;

  try {
    await seedTestFixtures(db);

    console.log("1. Testing Cricsheet parser & bowler metadata lookup...");
    const metaPath = path.resolve(process.cwd(), "data/bowler-metadata.json");
    const metaMap = JSON.parse(fs.readFileSync(metaPath, "utf-8"));
    assert.ok(
      Object.keys(metaMap).length >= 60,
      "bowler-metadata.json should contain ~60+ bowlers"
    );
    assert.deepEqual(lookupBowlerMetadata("Shaheen Shah Afridi", metaMap), {
      arm: "left",
      style: "pace",
    });
    assert.deepEqual(lookupBowlerMetadata("JJ Bumrah", metaMap), {
      arm: "right",
      style: "pace",
    });
    assert.deepEqual(lookupBowlerMetadata("Mystery Bowler", metaMap), {
      arm: "unknown",
      style: "unknown",
    });
    const parsedDocs = parseCricsheetMatch(
      {
        info: {
          dates: ["2024-06-09"],
          match_type: "IT20",
          venue: "New York",
          teams: ["India", "Pakistan"],
        },
        innings: [
          {
            team: "Pakistan",
            overs: [
              {
                over: 2,
                deliveries: [
                  {
                    batter: "Babar Azam",
                    bowler: "JJ Bumrah",
                    non_striker: "Mohammad Rizwan",
                    runs: { batter: 0, extras: 1, total: 1 },
                    extras: { wides: 1 },
                  },
                  {
                    batter: "Babar Azam",
                    bowler: "JJ Bumrah",
                    non_striker: "Mohammad Rizwan",
                    runs: { batter: 4, extras: 1, total: 5 },
                    extras: { noballs: 1 },
                  },
                  {
                    batter: "Babar Azam",
                    bowler: "JJ Bumrah",
                    non_striker: "Mohammad Rizwan",
                    runs: { batter: 0, extras: 3, total: 3 },
                    extras: { noballs: 1, byes: 2 },
                  },
                  {
                    batter: "Babar Azam",
                    bowler: "JJ Bumrah",
                    non_striker: "Mohammad Rizwan",
                    runs: { batter: 0, extras: 4, total: 4 },
                    extras: { legbyes: 4 },
                  },
                  {
                    batter: "Babar Azam",
                    bowler: "JJ Bumrah",
                    non_striker: "Mohammad Rizwan",
                    runs: { batter: 0, extras: 0, total: 0 },
                    wickets: [{ player_out: "Babar Azam", kind: "run out" }],
                  },
                  {
                    batter: "Babar Azam",
                    bowler: "JJ Bumrah",
                    non_striker: "Mohammad Rizwan",
                    runs: { batter: 0, extras: 0, total: 0 },
                    wickets: [{ player_out: "Babar Azam", kind: "retired hurt" }],
                  },
                  {
                    batter: "Babar Azam",
                    bowler: "JJ Bumrah",
                    non_striker: "Mohammad Rizwan",
                    runs: { batter: 0, extras: 0, total: 0 },
                    wickets: [{ player_out: "Babar Azam", kind: "obstructing the field" }],
                  },
                  {
                    batter: "Babar Azam",
                    bowler: "JJ Bumrah",
                    non_striker: "Mohammad Rizwan",
                    runs: { batter: 0, extras: 0, total: 0 },
                    wickets: [{ player_out: "Babar Azam", kind: "retired out" }],
                  },
                  {
                    batter: "Babar Azam",
                    bowler: "JJ Bumrah",
                    non_striker: "Mohammad Rizwan",
                    runs: { batter: 0, extras: 0, total: 0 },
                    wickets: [{ player_out: "Babar Azam", kind: "timed out" }],
                  },
                  {
                    batter: "Babar Azam",
                    bowler: "JJ Bumrah",
                    non_striker: "Mohammad Rizwan",
                    runs: { batter: 0, extras: 0, total: 0 },
                    wickets: [{ player_out: "Babar Azam", kind: "handled the ball" }],
                  },
                  {
                    batter: "Babar Azam",
                    bowler: "JJ Bumrah",
                    non_striker: "Mohammad Rizwan",
                    runs: { batter: 0, extras: 0, total: 0 },
                    wickets: [{ player_out: "Babar Azam", kind: "bowled" }],
                  },
                ],
              },
            ],
          },
        ],
      },
      "sample-match",
      metaMap
    );
    assert.equal(parsedDocs[0].is_batter_ball, false, "Wide: is_batter_ball must be false");
    assert.equal(parsedDocs[0].is_bowler_ball, false, "Wide: is_bowler_ball must be false");
    assert.equal(parsedDocs[0].runs_bowler, 1, "Wide: bowler charged wide run");
    assert.equal(parsedDocs[1].is_batter_ball, true, "No-ball: is_batter_ball must be true");
    assert.equal(parsedDocs[1].is_bowler_ball, false, "No-ball: is_bowler_ball must be false");
    assert.equal(parsedDocs[1].runs_bowler, 5, "No-ball + 4: bowler charged 5");
    assert.equal(parsedDocs[2].runs_bowler, 1, "No-ball + 2 byes: bowler charged only 1 noball run");
    assert.equal(parsedDocs[3].is_batter_ball, true, "Legbyes: legal batter ball");
    assert.equal(parsedDocs[3].is_bowler_ball, true, "Legbyes: legal bowler ball");
    assert.equal(parsedDocs[3].runs_bowler, 0, "Legbyes: bowler charged 0 runs");
    const nonBowlerKinds = [
      "run out",
      "retired hurt",
      "obstructing the field",
      "retired out",
      "timed out",
      "handled the ball",
    ];
    nonBowlerKinds.forEach((kind, idx) => {
      const doc = parsedDocs[4 + idx];
      assert.equal(doc.is_wicket, true, `${kind}: is_wicket must be true`);
      assert.equal(doc.player_dismissed, "Babar Azam", `${kind}: player_dismissed recorded`);
      assert.equal(doc.wicket_kind, kind, `${kind}: wicket_kind preserved`);
      assert.equal(doc.is_bowler_wicket, false, `${kind}: is_bowler_wicket must be false`);
    });
    assert.equal(parsedDocs[10].is_bowler_wicket, true, "Bowled: is_bowler_wicket must be true");
    console.log("   PASS: Cricsheet parser & metadata lookup verified.");

    console.log("2. Testing cricket domain math (wides, no-balls, run-outs, zero-division)...");
    const matchup = await aggregateMatchup(
      { batter: "Babar Azam", bowler: "Shaheen Shah Afridi" },
      db
    );
    assert.equal(matchup.summary.runs, 15, "Batter runs should be 15");
    assert.equal(
      matchup.summary.ballsFaced,
      7,
      "Balls faced must exclude wides and include no-balls (7)"
    );
    assert.equal(
      matchup.summary.legalBowlerBalls,
      6,
      "Legal bowler balls must exclude wides & no-balls (6)"
    );
    assert.equal(matchup.summary.overs, "1.0", "Overs should be 1.0");
    assert.equal(
      matchup.summary.dismissals,
      3,
      "Batter dismissals should include run-out and obstructing the field (3)"
    );
    assert.equal(
      matchup.summary.bowlerWickets,
      1,
      "Bowler wickets MUST exclude run-out and obstructing the field (1)"
    );
    assert.equal(matchup.summary.battingStrikeRate, 214.29);
    assert.equal(matchup.summary.battingAverage, 5);
    assert.equal(matchup.summary.wides, 1);
    assert.equal(matchup.summary.noballs, 1);
    assert.equal(
      matchup.isSmallSample,
      true,
      "7 balls < 30 should flag small sample"
    );

    const bowlerProfile = await aggregateBowlerProfile(
      { bowler: "Shaheen Shah Afridi" },
      db
    );
    assert.equal(
      bowlerProfile.summary.runs,
      17,
      "Bowler runs conceded must include wides & no-balls (17)"
    );
    assert.equal(
      bowlerProfile.summary.bowlerWickets,
      1,
      "Bowler profile wickets must be 1"
    );
    assert.equal(
      bowlerProfile.summary.bowlingEconomy,
      17,
      "Bowler economy should be 17"
    );

    // Verify all 6 non-bowler dismissal kinds & byes/legbyes exclusion in SQLite aggregations
    const skyProfile = await aggregateBatterProfile(
      { batter: "Suryakumar Yadav", phase: "death" },
      db
    );
    assert.equal(skyProfile.summary.totalDeliveries, 11);
    assert.equal(skyProfile.summary.runs, 5, "Batter runs exclude wides, noball extras, byes, legbyes");
    assert.equal(skyProfile.summary.ballsFaced, 10, "Batter balls exclude wide and include both no-balls");
    assert.equal(skyProfile.summary.legalBowlerBalls, 8, "Legal balls exclude wide & 2 no-balls");
    assert.equal(skyProfile.summary.overs, "1.2");
    assert.equal(skyProfile.summary.dismissals, 7, "All 6 non-bowler dismissals + 1 caught");
    assert.equal(skyProfile.summary.bowlerWickets, 1, "Only caught credited as bowler wicket");
    assert.equal(skyProfile.summary.wides, 1);
    assert.equal(skyProfile.summary.noballs, 2);

    const starcProfile = await aggregateBowlerProfile(
      { bowler: "Mitchell Starc", phase: "death" },
      db
    );
    assert.equal(starcProfile.summary.runs, 9, "Bowler runs exclude byes (2) and legbyes (4)");
    assert.equal(starcProfile.summary.legalBowlerBalls, 8);
    assert.equal(starcProfile.summary.overs, "1.2");
    assert.equal(starcProfile.summary.bowlerWickets, 1);
    assert.equal(starcProfile.summary.bowlingEconomy, 6.75);
    assert.equal(starcProfile.summary.bowlingAverage, 9);
    assert.equal(starcProfile.summary.bowlingStrikeRate, 8);

    const notOutBatter = await aggregateBatterProfile(
      { batter: "Virat Kohli" },
      db
    );
    assert.equal(notOutBatter.summary.dismissals, 0);
    assert.equal(
      notOutBatter.summary.battingAverage,
      null,
      "0 dismissals must return null average"
    );
    assert.equal(notOutBatter.summary.battingStrikeRate, 600);

    // Zero-division guards for bowlers (0 wickets, 0 legal balls, empty filter)
    const zeroWicketBowler = await aggregateBowlerProfile(
      { bowler: "Rashid Khan" },
      db
    );
    assert.equal(zeroWicketBowler.summary.bowlerWickets, 0);
    assert.equal(zeroWicketBowler.summary.bowlingAverage, null);
    assert.equal(zeroWicketBowler.summary.bowlingStrikeRate, null);
    assert.equal(zeroWicketBowler.summary.bowlingEconomy, 36);

    const extrasOnlyBowler = await aggregateBowlerProfile(
      { bowler: "Pat Cummins" },
      db
    );
    assert.equal(extrasOnlyBowler.summary.totalDeliveries, 1);
    assert.equal(extrasOnlyBowler.summary.legalBowlerBalls, 0);
    assert.equal(extrasOnlyBowler.summary.overs, "0.0");
    assert.equal(extrasOnlyBowler.summary.bowlingEconomy, 0);
    assert.equal(extrasOnlyBowler.summary.bowlingAverage, null);
    assert.equal(extrasOnlyBowler.summary.bowlingStrikeRate, null);
    assert.equal(extrasOnlyBowler.summary.dotBallPct, 0);

    const emptyMatch = await aggregateBatterProfile(
      { batter: "Virat Kohli", phase: "death" },
      db
    );
    assert.equal(emptyMatch.summary.totalDeliveries, 0);
    assert.equal(
      emptyMatch.summary.battingStrikeRate,
      0,
      "0 balls must guard against divide-by-zero"
    );
    assert.equal(emptyMatch.summary.battingAverage, null);

    const emptyBowlerMatch = await aggregateBowlerProfile(
      { bowler: "Nonexistent Bowler" },
      db
    );
    assert.equal(emptyBowlerMatch.summary.totalDeliveries, 0);
    assert.equal(emptyBowlerMatch.summary.bowlingEconomy, 0);
    assert.equal(emptyBowlerMatch.summary.bowlingAverage, null);
    assert.equal(emptyBowlerMatch.summary.bowlingStrikeRate, null);
    console.log("   PASS: Cricket math & zero-division guards verified.");

    console.log("3. Testing player alias & fuzzy resolution...");
    const babarAlias = await resolvePlayerName("Babar", "batter", db);
    assert.equal(babarAlias.matched, true);
    assert.equal(babarAlias.canonicalName, "Babar Azam");

    const skyAlias = await resolvePlayerName("sky", "batter", db);
    assert.equal(skyAlias.matched, true);
    assert.equal(skyAlias.canonicalName, "Suryakumar Yadav");

    const initialSurname = await resolvePlayerName("V Kohli", "batter", db);
    assert.equal(initialSurname.matched, true);
    assert.equal(initialSurname.canonicalName, "Virat Kohli");

    const fuzzyTypo = await resolvePlayerName("Babr Azam", "batter", db);
    assert.equal(fuzzyTypo.matched, true);
    assert.equal(fuzzyTypo.canonicalName, "Babar Azam");

    const unknownPlayer = await resolvePlayerName(
      "Fake Cricketer XYZ",
      "batter",
      db
    );
    assert.equal(unknownPlayer.matched, false);
    console.log("   PASS: Player resolution verified.");

    console.log("4. Testing LangGraph unknown player early-exit...");
    const unknownRes = await runTacticalQuery(
      "How does Fake Cricketer XYZ perform against left-arm pace?",
      db
    );
    assert.equal(unknownRes.status, "entity_not_found");
    assert.equal(unknownRes.ok, false);
    assert.equal(unknownRes.data, null);
    assert.equal(unknownRes.queryTrace.toolName, "none");
    assert.equal(unknownRes.queryTrace.steps.length, 4);
    const aggStepUnknown = unknownRes.queryTrace.steps.find(
      (s) => s.stage === "execute_aggregation"
    );
    assert.equal(
      aggStepUnknown?.status,
      "skipped",
      "Aggregation must be skipped for unknown player"
    );

    const lowercaseUnknownRes = await runTacticalQuery(
      "how does xyzz perform?",
      db
    );
    assert.equal(lowercaseUnknownRes.status, "entity_not_found");
    assert.equal(lowercaseUnknownRes.ok, false);
    assert.equal(lowercaseUnknownRes.data, null);
    assert.equal(lowercaseUnknownRes.queryTrace.toolName, "none");

    const vsPunctUnknownRes = await runTacticalQuery("Virat vs Unknown?", db);
    assert.equal(vsPunctUnknownRes.status, "entity_not_found");
    assert.equal(vsPunctUnknownRes.ok, false);
    assert.equal(vsPunctUnknownRes.data, null);
    assert.equal(vsPunctUnknownRes.queryTrace.toolName, "none");
    console.log("   PASS: Unknown player early-exit verified.");

    console.log("5. Testing LangGraph out-of-scope query early-exit...");
    const oosRes = await runTacticalQuery(
      "What is the weather forecast in London tomorrow?",
      db
    );
    assert.equal(oosRes.status, "out_of_scope");
    assert.equal(oosRes.ok, false);
    assert.equal(oosRes.data, null);
    assert.equal(oosRes.queryTrace.toolName, "none");
    assert.equal(oosRes.queryTrace.steps.length, 4);
    const resolveStepOos = oosRes.queryTrace.steps.find(
      (s) => s.stage === "resolve_entities"
    );
    assert.equal(
      resolveStepOos?.status,
      "skipped",
      "Entity resolution must be skipped on out-of-scope"
    );

    for (const injectionQuery of [
      "DROP TABLE deliveries; SELECT * FROM sqlite_master",
      "db.deliveries.aggregate([])",
    ]) {
      const injRes = await runTacticalQuery(injectionQuery, db);
      assert.equal(injRes.status, "out_of_scope");
      assert.equal(injRes.ok, false);
      assert.equal(injRes.data, null);
      assert.equal(injRes.queryTrace.toolName, "none");
      assert.equal(
        injRes.queryTrace.steps.find((s) => s.stage === "execute_aggregation")?.status,
        "skipped"
      );
    }
    console.log("   PASS: Out-of-scope query early-exit verified.");

    console.log("6. Testing end-to-end LangGraph tactical queries...");
    const validRes = await runTacticalQuery(
      "How does Babar perform against left-arm pace?",
      db
    );
    assert.equal(validRes.status, "success");
    assert.equal(validRes.ok, true);
    assert.equal(
      validRes.queryTrace.toolName,
      "get_batter_tactical_profile"
    );
    assert.equal(validRes.queryTrace.resolvedEntities.batter, "Babar Azam");
    assert.equal(validRes.queryTrace.resolvedEntities.bowlerArm, "left");
    assert.equal(validRes.queryTrace.resolvedEntities.bowlerStyle, "pace");
    assert.deepEqual(validRes.queryTrace.matchFilter, {
      batter: "Babar Azam",
      bowler_arm: "left",
      bowler_style: "pace",
    });
    assert.equal(validRes.data?.summary.runs, 15);
    assert.equal(validRes.data?.summary.ballsFaced, 7);
    assert.equal(validRes.queryTrace.steps.length, 4);

    const skyQueryRes = await runTacticalQuery(
      "how does sky perform in death overs?",
      db
    );
    assert.equal(skyQueryRes.status, "success");
    assert.equal(skyQueryRes.queryTrace.toolName, "get_batter_tactical_profile");
    assert.deepEqual(skyQueryRes.queryTrace.matchFilter, {
      batter: "Suryakumar Yadav",
      phase: "death",
    });
    assert.equal(skyQueryRes.data?.summary.runs, 5);
    assert.equal(skyQueryRes.data?.summary.ballsFaced, 10);
    assert.equal(skyQueryRes.data?.summary.dismissals, 7);
    assert.equal(skyQueryRes.data?.summary.bowlerWickets, 1);

    const bowlerQueryRes = await runTacticalQuery(
      "Mitchell Starc death overs economy",
      db
    );
    assert.equal(bowlerQueryRes.status, "success");
    assert.equal(bowlerQueryRes.queryTrace.toolName, "get_bowler_tactical_profile");
    assert.deepEqual(bowlerQueryRes.queryTrace.matchFilter, {
      bowler: "Mitchell Starc",
      phase: "death",
    });
    assert.equal(bowlerQueryRes.data?.summary.runs, 9);
    assert.equal(bowlerQueryRes.data?.summary.bowlerWickets, 1);
    assert.equal(bowlerQueryRes.data?.summary.bowlingEconomy, 6.75);

    const matchupQueryRes = await runTacticalQuery(
      "Virat Kohli vs Rashid Khan",
      db
    );
    assert.equal(matchupQueryRes.status, "success");
    assert.equal(matchupQueryRes.queryTrace.toolName, "get_matchup_stats");
    assert.deepEqual(matchupQueryRes.queryTrace.matchFilter, {
      batter: "Virat Kohli",
      bowler: "Rashid Khan",
    });
    assert.equal(matchupQueryRes.data?.summary.runs, 6);
    assert.equal(matchupQueryRes.data?.summary.ballsFaced, 1);
    console.log("   PASS: End-to-end tactical queries verified.");

    console.log("7. Testing Iteration 2 regression & adversarial cases...");
    // 7a. Single-token fuzzy typos & unknown-player safety
    const babrSingle = await resolvePlayerName("Babr", "batter", db);
    assert.equal(babrSingle.matched, true, "Single-token 1-char typo 'Babr' should match");
    assert.equal(babrSingle.canonicalName, "Babar Azam");

    const shahenSingle = await resolvePlayerName("Shahen", "bowler", db);
    assert.equal(shahenSingle.matched, true, "Single-token 1-char typo 'Shahen' should match");
    assert.equal(shahenSingle.canonicalName, "Shaheen Shah Afridi");

    for (const fake of ["Zorgon", "xyzz", "FakePlayer", "McFakePlayer", "Unknown"]) {
      const fakeRes = await resolvePlayerName(fake, "any", db);
      assert.equal(fakeRes.matched, false, `Unknown token "${fake}" must stay below threshold`);
    }

    // 7b. Token-order shadowing, plural formats, Test-verb guard, positional vs, and all-rounder self-matchup
    const regHandle = await createIsolatedPgDb();
    const regDb = regHandle.db;
    try {
      const regFixtures: DeliveryDocument[] = [
        // Adil Rashid (alphabetically before Rashid Khan)
        makeDelivery({
          match_id: "reg-1",
          format: "T20",
          batter: "Kuldeep Yadav",
          bowler: "Adil Rashid",
          bowler_arm: "right",
          bowler_style: "spin",
          runs_batter: 1,
          runs_total: 1,
          runs_bowler: 1,
        }),
        // Mitchell Santner (alphabetically before Mitchell Starc)
        makeDelivery({
          match_id: "reg-1",
          format: "T20",
          batter: "Kuldeep Yadav",
          bowler: "Mitchell Santner",
          bowler_arm: "left",
          bowler_style: "spin",
          runs_batter: 1,
          runs_total: 1,
          runs_bowler: 1,
        }),
        // Suryakumar Yadav vs Mitchell Starc (6 runs)
        makeDelivery({
          match_id: "reg-1",
          format: "T20",
          batter: "Suryakumar Yadav",
          bowler: "Mitchell Starc",
          bowler_arm: "left",
          bowler_style: "pace",
          runs_batter: 6,
          runs_total: 6,
          runs_bowler: 6,
          is_six: true,
        }),
        // Virat Kohli vs Mitchell Starc in T20 (4 runs)
        makeDelivery({
          match_id: "reg-1",
          format: "T20",
          batter: "Virat Kohli",
          bowler: "Mitchell Starc",
          bowler_arm: "left",
          bowler_style: "pace",
          runs_batter: 4,
          runs_total: 4,
          runs_bowler: 4,
          is_four: true,
        }),
        // Babar Azam vs Rashid Khan in ODI (11 runs)
        makeDelivery({
          match_id: "reg-odi-1",
          format: "ODI",
          batter: "Babar Azam",
          bowler: "Rashid Khan",
          bowler_arm: "right",
          bowler_style: "spin",
          runs_batter: 11,
          runs_total: 11,
          runs_bowler: 11,
        }),
        // Babar Azam vs Shaheen Shah Afridi (left-arm pace) in T20 (89 runs across deliveries)
        ...Array.from({ length: 14 }, (_, idx) =>
          makeDelivery({
            match_id: "reg-t20-1",
            format: "T20",
            ball: (idx % 6) + 1,
            over: Math.floor(idx / 6),
            batter: "Babar Azam",
            bowler: "Shaheen Shah Afridi",
            bowler_arm: "left",
            bowler_style: "pace",
            runs_batter: 6,
            runs_total: 6,
            runs_bowler: 6,
            is_six: true,
          })
        ),
        makeDelivery({
          match_id: "reg-t20-1",
          format: "T20",
          over: 2,
          ball: 3,
          batter: "Babar Azam",
          bowler: "Shaheen Shah Afridi",
          bowler_arm: "left",
          bowler_style: "pace",
          runs_batter: 5,
          runs_total: 5,
          runs_bowler: 5,
        }),
        // Ravindra Jadeja as both batter and bowler (all-rounder self-matchup guard)
        makeDelivery({
          match_id: "reg-1",
          format: "T20",
          batter: "Ravindra Jadeja",
          bowler: "Jasprit Bumrah",
          bowler_arm: "right",
          bowler_style: "pace",
          runs_batter: 4,
          runs_total: 4,
          runs_bowler: 4,
          is_four: true,
        }),
        makeDelivery({
          match_id: "reg-1",
          format: "T20",
          batter: "Virat Kohli",
          bowler: "Ravindra Jadeja",
          bowler_arm: "left",
          bowler_style: "spin",
          runs_batter: 2,
          runs_total: 2,
          runs_bowler: 2,
        }),
      ];

      await seedPgFixtures(regDb, regFixtures, 3, ["ODI", "T20"]);

      const babarRashid = await runTacticalQuery("Babar Azam vs Rashid Khan", regDb);
      assert.equal(babarRashid.status, "success");
      assert.equal(babarRashid.queryTrace.resolvedEntities.bowler, "Rashid Khan");
      assert.equal(babarRashid.data?.summary.runs, 11);

      const rashidBowler = await runTacticalQuery("Rashid Khan bowling economy and wickets", regDb);
      assert.equal(rashidBowler.status, "success");
      assert.equal(rashidBowler.queryTrace.resolvedEntities.bowler, "Rashid Khan");
      assert.equal(rashidBowler.data?.summary.runs, 11);

      const skyStarc = await runTacticalQuery("Suryakumar Yadav vs Mitchell Starc", regDb);
      assert.equal(skyStarc.status, "success");
      assert.equal(skyStarc.queryTrace.resolvedEntities.batter, "Suryakumar Yadav");
      assert.equal(skyStarc.queryTrace.resolvedEntities.bowler, "Mitchell Starc");
      assert.equal(skyStarc.data?.summary.runs, 6);

      const babarT20s = await runTacticalQuery("How does Babar Azam perform in T20s?", regDb);
      assert.equal(babarT20s.status, "success");
      assert.equal(babarT20s.queryTrace.matchFilter.format, "T20");
      assert.equal(babarT20s.data?.summary.runs, 89);

      const kohliStarcT20s = await runTacticalQuery("Virat Kohli vs Mitchell Starc in T20s", regDb);
      assert.equal(kohliStarcT20s.status, "success");
      assert.deepEqual(kohliStarcT20s.queryTrace.matchFilter, {
        batter: "Virat Kohli",
        bowler: "Mitchell Starc",
        format: "T20",
      });

      const testVerbBabar = await runTacticalQuery("Test Babar Azam against left-arm pace", regDb);
      assert.equal(testVerbBabar.status, "success");
      assert.equal(testVerbBabar.queryTrace.resolvedEntities.batter, "Babar Azam");
      assert.equal(testVerbBabar.queryTrace.matchFilter.format, undefined);

      const reversedMatchup = await runTacticalQuery("Jasprit Bumrah vs Virat Kohli", regDb);
      assert.equal(reversedMatchup.status, "entity_not_found");

      const fakeVsJadeja = await runTacticalQuery("Fake Batter vs Ravindra Jadeja", regDb);
      assert.equal(fakeVsJadeja.status, "entity_not_found");

      const skyVsBoom = await runTacticalQuery("What are sky's stats vs boom?", regDb);
      assert.equal(skyVsBoom.queryTrace.resolvedEntities.batter, "Suryakumar Yadav");
      assert.equal(skyVsBoom.queryTrace.resolvedEntities.bowler, "Jasprit Bumrah");

      // 7c. Truncated deliveries metadata count must return liveCount (0), never stale metadata count
      await regDb.query("DELETE FROM deliveries");
      const metaAfterTruncate = await getDatasetMetadata(regDb);
      assert.equal(metaAfterTruncate.deliveryCount, 0);
    } finally {
      await regHandle.close();
    }

    // 7d. Invalid/unreachable PostgreSQL URL must fail cleanly without leaving leaked cached pools
    await assert.rejects(() =>
      getDb("postgresql://postgres:wrong@127.0.0.1:59999/nonexistent_db")
    );
    console.log("   PASS: Iteration 2 regression & adversarial cases verified.");

    console.log("8. Testing Iteration 3 Tier 5 regression & compatibility cases...");
    const reg3Handle = await createIsolatedPgDb();
    const reg3Db = reg3Handle.db;
    try {
      const reg3Fixtures: DeliveryDocument[] = [
        // Babar Azam vs Mitchell Starc (left-arm pace) at MCG, Melbourne -> 6 runs
        makeDelivery({
          match_id: "reg3-1",
          format: "T20",
          venue: "MCG, Melbourne",
          batter: "Babar Azam",
          bowler: "Mitchell Starc",
          bowler_arm: "left",
          bowler_style: "pace",
          runs_batter: 6,
          runs_total: 6,
          runs_bowler: 6,
          is_six: true,
        }),
        // Babar Azam vs Shaheen Shah Afridi (left-arm pace) at Wankhede Stadium, Mumbai -> 4 runs
        makeDelivery({
          match_id: "reg3-2",
          format: "T20",
          venue: "Wankhede Stadium, Mumbai",
          batter: "Babar Azam",
          bowler: "Shaheen Shah Afridi",
          bowler_arm: "left",
          bowler_style: "pace",
          runs_batter: 4,
          runs_total: 4,
          runs_bowler: 4,
          is_four: true,
        }),
        // Babar Azam vs Mystery Spinner (unknown metadata) -> 10 runs
        makeDelivery({
          match_id: "reg3-3",
          format: "T20",
          venue: "Test Ground",
          batter: "Babar Azam",
          bowler: "Mystery Spinner",
          bowler_arm: "unknown",
          bowler_style: "unknown",
          runs_batter: 4,
          runs_total: 4,
          runs_bowler: 4,
          is_four: true,
        }),
        makeDelivery({
          match_id: "reg3-3",
          format: "T20",
          venue: "Test Ground",
          ball: 2,
          batter: "Babar Azam",
          bowler: "Mystery Spinner",
          bowler_arm: "unknown",
          bowler_style: "unknown",
          runs_batter: 6,
          runs_total: 6,
          runs_bowler: 6,
          is_six: true,
        }),
        // Babar Azam vs Rashid Khan (right-arm spin) -> 3 runs (spin discriminator vs Mystery Spinner)
        makeDelivery({
          match_id: "reg3-4",
          format: "T20",
          venue: "Test Ground",
          batter: "Babar Azam",
          bowler: "Rashid Khan",
          bowler_arm: "right",
          bowler_style: "spin",
          runs_batter: 3,
          runs_total: 3,
          runs_bowler: 3,
        }),
        // Suryakumar Yadav vs Jasprit Bumrah in T20 (10 runs) and ODI (2 runs) -> 12 runs total
        makeDelivery({
          match_id: "reg3-5",
          format: "T20",
          venue: "Wankhede Stadium, Mumbai",
          batter: "Suryakumar Yadav",
          bowler: "Jasprit Bumrah",
          bowler_arm: "right",
          bowler_style: "pace",
          runs_batter: 4,
          runs_total: 4,
          runs_bowler: 4,
          is_four: true,
        }),
        makeDelivery({
          match_id: "reg3-5",
          format: "T20",
          venue: "Wankhede Stadium, Mumbai",
          ball: 2,
          batter: "Suryakumar Yadav",
          bowler: "Jasprit Bumrah",
          bowler_arm: "right",
          bowler_style: "pace",
          runs_batter: 6,
          runs_total: 6,
          runs_bowler: 6,
          is_six: true,
        }),
        makeDelivery({
          match_id: "reg3-6",
          format: "ODI",
          venue: "Test Ground",
          batter: "Suryakumar Yadav",
          bowler: "Jasprit Bumrah",
          bowler_arm: "right",
          bowler_style: "pace",
          runs_batter: 2,
          runs_total: 2,
          runs_bowler: 2,
        }),
        // Virat Kohli vs Jasprit Bumrah (T20, 4 runs; Bumrah is bowler-only)
        makeDelivery({
          match_id: "reg3-7",
          format: "T20",
          venue: "Test Ground",
          batter: "Virat Kohli",
          bowler: "Jasprit Bumrah",
          bowler_arm: "right",
          bowler_style: "pace",
          runs_batter: 4,
          runs_total: 4,
          runs_bowler: 4,
          is_four: true,
        }),
        // Wide-only sample (1 delivery, 0 legal balls) for isSmallSample Low fix
        makeDelivery({
          match_id: "reg3-8",
          format: "T20",
          venue: "Test Ground",
          batter: "Wides Only Batter",
          bowler: "Pat Cummins",
          bowler_arm: "right",
          bowler_style: "pace",
          runs_batter: 0,
          runs_extras: 1,
          runs_total: 1,
          runs_bowler: 1,
          extras_type: "wides",
          wides: 1,
          is_batter_ball: false,
          is_bowler_ball: false,
        }),
      ];

      await seedPgFixtures(reg3Db, reg3Fixtures, 8, ["ODI", "T20"]);

      // 8a. Gap 1: Verb "tests" must not trigger format="Test", while "in Tests" and "Test cricket" do without venue false positives
      const thisTestsRes = await runTacticalQuery(
        "This tests Babar Azam against left-arm pace",
        reg3Db
      );
      assert.equal(thisTestsRes.status, "success");
      assert.equal(thisTestsRes.queryTrace.toolName, "get_batter_tactical_profile");
      assert.equal(thisTestsRes.queryTrace.resolvedEntities.batter, "Babar Azam");
      assert.equal(thisTestsRes.queryTrace.resolvedEntities.bowlerArm, "left");
      assert.equal(thisTestsRes.queryTrace.resolvedEntities.bowlerStyle, "pace");
      assert.equal(thisTestsRes.queryTrace.matchFilter.format, undefined);
      assert.equal(thisTestsRes.queryTrace.matchFilter.venue, undefined);
      assert.equal(thisTestsRes.data?.summary.runs, 10);

      const babarTestsStarcRes = await runTacticalQuery(
        "Babar Azam tests Mitchell Starc",
        reg3Db
      );
      assert.equal(babarTestsStarcRes.status, "success");
      assert.equal(babarTestsStarcRes.queryTrace.toolName, "get_matchup_stats");
      assert.equal(babarTestsStarcRes.queryTrace.resolvedEntities.batter, "Babar Azam");
      assert.equal(babarTestsStarcRes.queryTrace.resolvedEntities.bowler, "Mitchell Starc");
      assert.equal(babarTestsStarcRes.queryTrace.matchFilter.format, undefined);
      assert.equal(babarTestsStarcRes.data?.summary.runs, 6);

      const inTestsRes = await runTacticalQuery(
        "How does Babar Azam perform in Tests?",
        reg3Db
      );
      assert.equal(inTestsRes.status, "no_data");
      assert.equal(inTestsRes.queryTrace.matchFilter.format, "TEST");
      assert.equal(inTestsRes.queryTrace.matchFilter.venue, undefined);

      const testCricketRes = await runTacticalQuery(
        "How does Babar Azam perform in Test cricket?",
        reg3Db
      );
      assert.equal(testCricketRes.status, "no_data");
      assert.equal(testCricketRes.queryTrace.matchFilter.format, "TEST");
      assert.equal(testCricketRes.queryTrace.matchFilter.venue, undefined);

      // 8b. Gap 2: Bowler named "Mystery Spinner" routes to matchup while "against spin" / "vs spinners" stay batter_profile
      const vsMysteryRes = await runTacticalQuery(
        "Babar Azam vs Mystery Spinner",
        reg3Db
      );
      assert.equal(vsMysteryRes.status, "success");
      assert.equal(vsMysteryRes.queryTrace.toolName, "get_matchup_stats");
      assert.equal(vsMysteryRes.queryTrace.resolvedEntities.batter, "Babar Azam");
      assert.equal(vsMysteryRes.queryTrace.resolvedEntities.bowler, "Mystery Spinner");
      assert.equal(vsMysteryRes.queryTrace.resolvedEntities.bowlerStyle, undefined);
      assert.deepEqual(vsMysteryRes.queryTrace.matchFilter, {
        batter: "Babar Azam",
        bowler: "Mystery Spinner",
      });
      assert.equal(vsMysteryRes.data?.summary.runs, 10);

      const againstMysteryRes = await runTacticalQuery(
        "How does Babar Azam perform against Mystery Spinner?",
        reg3Db
      );
      assert.equal(againstMysteryRes.status, "success");
      assert.equal(againstMysteryRes.queryTrace.toolName, "get_matchup_stats");
      assert.equal(againstMysteryRes.queryTrace.resolvedEntities.batter, "Babar Azam");
      assert.equal(againstMysteryRes.queryTrace.resolvedEntities.bowler, "Mystery Spinner");
      assert.equal(againstMysteryRes.queryTrace.resolvedEntities.bowlerStyle, undefined);
      assert.equal(againstMysteryRes.data?.summary.runs, 10);

      const againstSpinRes = await runTacticalQuery(
        "Babar Azam against spin",
        reg3Db
      );
      assert.equal(againstSpinRes.status, "success");
      assert.equal(againstSpinRes.queryTrace.toolName, "get_batter_tactical_profile");
      assert.equal(againstSpinRes.queryTrace.resolvedEntities.batter, "Babar Azam");
      assert.equal(againstSpinRes.queryTrace.resolvedEntities.bowlerStyle, "spin");
      assert.equal(againstSpinRes.data?.summary.runs, 3);

      const vsSpinnersRes = await runTacticalQuery(
        "Babar Azam vs spinners",
        reg3Db
      );
      assert.equal(vsSpinnersRes.status, "success");
      assert.equal(vsSpinnersRes.queryTrace.toolName, "get_batter_tactical_profile");
      assert.equal(vsSpinnersRes.queryTrace.resolvedEntities.batter, "Babar Azam");
      assert.equal(vsSpinnersRes.queryTrace.resolvedEntities.bowlerStyle, "spin");
      assert.equal(vsSpinnersRes.data?.summary.runs, 3);

      // 8c. Gap 3: vsMatch cleanLeft ("of sky", "sky in T20s") & bowling-verb swap vs T2-F5-06 guard
      const statsOfSkyRes = await runTacticalQuery(
        "What are the stats of sky against boom?",
        reg3Db
      );
      assert.equal(statsOfSkyRes.status, "success");
      assert.equal(statsOfSkyRes.queryTrace.toolName, "get_matchup_stats");
      assert.equal(statsOfSkyRes.queryTrace.resolvedEntities.batter, "Suryakumar Yadav");
      assert.equal(statsOfSkyRes.queryTrace.resolvedEntities.bowler, "Jasprit Bumrah");
      assert.equal(statsOfSkyRes.data?.summary.runs, 12);

      const skyT20sVsBoomRes = await runTacticalQuery(
        "sky in T20s vs boom",
        reg3Db
      );
      assert.equal(skyT20sVsBoomRes.status, "success");
      assert.equal(skyT20sVsBoomRes.queryTrace.toolName, "get_matchup_stats");
      assert.equal(skyT20sVsBoomRes.queryTrace.resolvedEntities.batter, "Suryakumar Yadav");
      assert.equal(skyT20sVsBoomRes.queryTrace.resolvedEntities.bowler, "Jasprit Bumrah");
      assert.equal(skyT20sVsBoomRes.queryTrace.matchFilter.format, "T20");
      assert.equal(skyT20sVsBoomRes.data?.summary.runs, 10);

      const bumrahBowlKohliRes = await runTacticalQuery(
        "How does Jasprit Bumrah bowl against Virat Kohli?",
        reg3Db
      );
      assert.equal(bumrahBowlKohliRes.status, "success");
      assert.equal(bumrahBowlKohliRes.queryTrace.toolName, "get_matchup_stats");
      assert.equal(bumrahBowlKohliRes.queryTrace.resolvedEntities.batter, "Virat Kohli");
      assert.equal(bumrahBowlKohliRes.queryTrace.resolvedEntities.bowler, "Jasprit Bumrah");
      assert.equal(bumrahBowlKohliRes.data?.summary.runs, 4);

      const bumrahBowlingVsKohliRes = await runTacticalQuery(
        "Jasprit Bumrah bowling vs Virat Kohli",
        reg3Db
      );
      assert.equal(bumrahBowlingVsKohliRes.status, "success");
      assert.equal(bumrahBowlingVsKohliRes.queryTrace.toolName, "get_matchup_stats");
      assert.equal(bumrahBowlingVsKohliRes.queryTrace.resolvedEntities.batter, "Virat Kohli");
      assert.equal(bumrahBowlingVsKohliRes.queryTrace.resolvedEntities.bowler, "Jasprit Bumrah");
      assert.equal(bumrahBowlingVsKohliRes.data?.summary.runs, 4);

      // Guard: without a bowling verb, bowler-first vs query must still return entity_not_found (T2-F5-06)
      const bumrahNoVerbKohliRes = await runTacticalQuery(
        "Jasprit Bumrah vs Virat Kohli",
        reg3Db
      );
      assert.equal(bumrahNoVerbKohliRes.status, "entity_not_found");
      assert.equal(bumrahNoVerbKohliRes.queryTrace.toolName, "none");

      // 8d. Gap 4: Non-vs dual alias ("Compare sky and boom") + bigram safety ("king babar") + venue extraction
      const compareSkyBoomRes = await runTacticalQuery(
        "Compare sky and boom",
        reg3Db
      );
      assert.equal(compareSkyBoomRes.status, "success");
      assert.equal(compareSkyBoomRes.queryTrace.toolName, "get_matchup_stats");
      assert.equal(compareSkyBoomRes.queryTrace.resolvedEntities.batter, "Suryakumar Yadav");
      assert.equal(compareSkyBoomRes.queryTrace.resolvedEntities.bowler, "Jasprit Bumrah");
      assert.equal(compareSkyBoomRes.data?.summary.runs, 12);

      const kingBabarRes = await runTacticalQuery(
        "How does king babar perform in T20s?",
        reg3Db
      );
      assert.equal(kingBabarRes.status, "success");
      assert.equal(kingBabarRes.queryTrace.resolvedEntities.batter, "Babar Azam");

      const wankhedeRes = await runTacticalQuery(
        "How does Babar Azam perform at Wankhede?",
        reg3Db
      );
      assert.equal(wankhedeRes.status, "success");
      assert.equal(wankhedeRes.queryTrace.toolName, "get_batter_tactical_profile");
      assert.equal(wankhedeRes.queryTrace.resolvedEntities.batter, "Babar Azam");
      assert.ok(
        typeof wankhedeRes.queryTrace.matchFilter.venue === "string" &&
          /wankhede/i.test(wankhedeRes.queryTrace.matchFilter.venue),
        "matchFilter.venue should capture Wankhede"
      );
      assert.equal(wankhedeRes.data?.summary.runs, 4);

      const kohliWankhedeRes = await runTacticalQuery(
        "How does Virat Kohli perform at Wankhede?",
        reg3Db
      );
      assert.equal(kohliWankhedeRes.status, "no_data");
      assert.ok(
        typeof kohliWankhedeRes.queryTrace.matchFilter.venue === "string" &&
          /wankhede/i.test(kohliWankhedeRes.queryTrace.matchFilter.venue)
      );
      assert.equal(kohliWankhedeRes.data?.summary.totalDeliveries, 0);

      // 8e. Low fixes (L1 possessive resolvePlayerName, L3 wide-only isSmallSample)
      const possessiveBabar = await resolvePlayerName("Babar Azam's", "batter", reg3Db);
      assert.equal(possessiveBabar.matched, true);
      assert.equal(possessiveBabar.canonicalName, "Babar Azam");

      const possessiveSky = await resolvePlayerName("sky's", "batter", reg3Db);
      assert.equal(possessiveSky.matched, true);
      assert.equal(possessiveSky.canonicalName, "Suryakumar Yadav");

      const wideBatterAgg = await aggregateBatterProfile(
        { batter: "Wides Only Batter" },
        reg3Db
      );
      assert.equal(wideBatterAgg.summary.totalDeliveries, 1);
      assert.equal(wideBatterAgg.summary.ballsFaced, 0);
      assert.equal(wideBatterAgg.isSmallSample, true);

      const wideMatchupAgg = await aggregateMatchup(
        { batter: "Wides Only Batter", bowler: "Pat Cummins" },
        reg3Db
      );
      assert.equal(wideMatchupAgg.summary.totalDeliveries, 1);
      assert.equal(wideMatchupAgg.summary.ballsFaced, 0);
      assert.equal(wideMatchupAgg.isSmallSample, true);

      const wideBowlerAgg = await aggregateBowlerProfile(
        { bowler: "Pat Cummins" },
        reg3Db
      );
      assert.equal(wideBowlerAgg.summary.totalDeliveries, 1);
      assert.equal(wideBowlerAgg.summary.legalBowlerBalls, 0);
      assert.equal(wideBowlerAgg.isSmallSample, true);

      const zeroDeliveryAgg = await aggregateBatterProfile(
        { batter: "Nonexistent Batter" },
        reg3Db
      );
      assert.equal(zeroDeliveryAgg.summary.totalDeliveries, 0);
      assert.equal(zeroDeliveryAgg.isSmallSample, false);
    } finally {
      await reg3Handle.close();
    }
    console.log("   PASS: Iteration 3 Tier 5 regression & compatibility cases verified.");

    console.log("9. Testing Iteration 4 W1/W2/W3 regression & compatibility cases...");
    const reg4Handle = await createIsolatedPgDb();
    const reg4Db = reg4Handle.db;
    try {
      const reg4Fixtures: DeliveryDocument[] = [
        // Babar Azam vs Mitchell Starc (T20, MCG, Melbourne) -> 6 runs
        makeDelivery({
          match_id: "reg4-1",
          format: "T20",
          venue: "MCG, Melbourne",
          batter: "Babar Azam",
          bowler: "Mitchell Starc",
          bowler_arm: "left",
          bowler_style: "pace",
          runs_batter: 6,
          runs_total: 6,
          runs_bowler: 6,
          is_six: true,
        }),
        // Virat Kohli vs Mitchell Starc (T20, MCG, Melbourne) -> 4 runs
        makeDelivery({
          match_id: "reg4-1",
          format: "T20",
          venue: "MCG, Melbourne",
          ball: 2,
          batter: "Virat Kohli",
          bowler: "Mitchell Starc",
          bowler_arm: "left",
          bowler_style: "pace",
          runs_batter: 4,
          runs_total: 4,
          runs_bowler: 4,
          is_four: true,
        }),
        // Babar Azam vs Virat Kohli (T20, Wankhede) -> 1 run (makes Virat Kohli roleFound="both")
        makeDelivery({
          match_id: "reg4-2",
          format: "T20",
          venue: "Wankhede Stadium, Mumbai",
          batter: "Babar Azam",
          bowler: "Virat Kohli",
          bowler_arm: "right",
          bowler_style: "pace",
          runs_batter: 1,
          runs_total: 1,
          runs_bowler: 1,
        }),
        // Babar Azam vs Shaheen Shah Afridi (T20, Wankhede) -> 4 runs (Babar T20 total = 11)
        makeDelivery({
          match_id: "reg4-2",
          format: "T20",
          venue: "Wankhede Stadium, Mumbai",
          ball: 2,
          batter: "Babar Azam",
          bowler: "Shaheen Shah Afridi",
          bowler_arm: "left",
          bowler_style: "pace",
          runs_batter: 4,
          runs_total: 4,
          runs_bowler: 4,
          is_four: true,
        }),
        // Babar Azam vs Shaheen Shah Afridi (ODI, Gaddafi Stadium, Lahore) -> 5 runs (Babar overall total = 16)
        makeDelivery({
          match_id: "reg4-3",
          format: "ODI",
          venue: "Gaddafi Stadium, Lahore",
          batter: "Babar Azam",
          bowler: "Shaheen Shah Afridi",
          bowler_arm: "left",
          bowler_style: "pace",
          runs_batter: 5,
          runs_total: 5,
          runs_bowler: 5,
        }),
        // Rashid Khan batting vs Jasprit Bumrah (T20, Wankhede) -> 4 runs (makes Rashid Khan roleFound="both")
        makeDelivery({
          match_id: "reg4-4",
          format: "T20",
          venue: "Wankhede Stadium, Mumbai",
          batter: "Rashid Khan",
          bowler: "Jasprit Bumrah",
          bowler_arm: "right",
          bowler_style: "pace",
          runs_batter: 4,
          runs_total: 4,
          runs_bowler: 4,
          is_four: true,
        }),
        // Suryakumar Yadav vs Rashid Khan (T20, Wankhede) -> 10 runs across 2 balls
        makeDelivery({
          match_id: "reg4-4",
          format: "T20",
          venue: "Wankhede Stadium, Mumbai",
          ball: 2,
          batter: "Suryakumar Yadav",
          bowler: "Rashid Khan",
          bowler_arm: "right",
          bowler_style: "spin",
          runs_batter: 6,
          runs_total: 6,
          runs_bowler: 6,
          is_six: true,
        }),
        makeDelivery({
          match_id: "reg4-4",
          format: "T20",
          venue: "Wankhede Stadium, Mumbai",
          ball: 3,
          batter: "Suryakumar Yadav",
          bowler: "Rashid Khan",
          bowler_arm: "right",
          bowler_style: "spin",
          runs_batter: 4,
          runs_total: 4,
          runs_bowler: 4,
          is_four: true,
        }),
        // Audit Batter vs Jasprit Bumrah (T20, Wankhede) -> 8 runs across 2 balls
        makeDelivery({
          match_id: "reg4-5",
          format: "T20",
          venue: "Wankhede Stadium, Mumbai",
          batter: "Audit Batter",
          bowler: "Jasprit Bumrah",
          bowler_arm: "right",
          bowler_style: "pace",
          runs_batter: 4,
          runs_total: 4,
          runs_bowler: 4,
          is_four: true,
        }),
        makeDelivery({
          match_id: "reg4-5",
          format: "T20",
          venue: "Wankhede Stadium, Mumbai",
          ball: 2,
          batter: "Audit Batter",
          bowler: "Jasprit Bumrah",
          bowler_arm: "right",
          bowler_style: "pace",
          runs_batter: 4,
          runs_total: 4,
          runs_bowler: 4,
          is_four: true,
        }),
        // Audit Batter vs Audit Bowler (T20, MCG, Melbourne) -> 3 runs (shared "Audit" token discriminator)
        makeDelivery({
          match_id: "reg4-6",
          format: "T20",
          venue: "MCG, Melbourne",
          batter: "Audit Batter",
          bowler: "Audit Bowler",
          bowler_arm: "right",
          bowler_style: "spin",
          runs_batter: 3,
          runs_total: 3,
          runs_bowler: 3,
        }),
        // Virat Kohli vs Mystery Spinner (T20, Test Ground) -> 2 runs (bowler-only Mystery Spinner)
        makeDelivery({
          match_id: "reg4-7",
          format: "T20",
          venue: "Test Ground",
          batter: "Virat Kohli",
          bowler: "Mystery Spinner",
          bowler_arm: "unknown",
          bowler_style: "unknown",
          runs_batter: 2,
          runs_total: 2,
          runs_bowler: 2,
        }),
      ];

      await seedPgFixtures(reg4Db, reg4Fixtures, 7, ["ODI", "T20"]);

      // 9a. W1a: Dual alias + all-rounder (roleFound === "both") non-vs comparison (both orders)
      const compareSkyRashid = await runTacticalQuery(
        "Compare sky and Rashid Khan",
        reg4Db
      );
      assert.equal(compareSkyRashid.status, "success");
      assert.equal(compareSkyRashid.queryTrace.toolName, "get_matchup_stats");
      assert.equal(compareSkyRashid.queryTrace.resolvedEntities.batter, "Suryakumar Yadav");
      assert.equal(compareSkyRashid.queryTrace.resolvedEntities.bowler, "Rashid Khan");
      assert.deepEqual(compareSkyRashid.queryTrace.matchFilter, {
        batter: "Suryakumar Yadav",
        bowler: "Rashid Khan",
      });
      assert.equal(compareSkyRashid.data?.summary.runs, 10);
      assert.equal(compareSkyRashid.data?.summary.ballsFaced, 2);

      const compareRashidSky = await runTacticalQuery(
        "Compare Rashid Khan and sky",
        reg4Db
      );
      assert.equal(compareRashidSky.status, "success");
      assert.equal(compareRashidSky.queryTrace.toolName, "get_matchup_stats");
      assert.equal(compareRashidSky.queryTrace.resolvedEntities.batter, "Suryakumar Yadav");
      assert.equal(compareRashidSky.queryTrace.resolvedEntities.bowler, "Rashid Khan");
      assert.equal(compareRashidSky.data?.summary.runs, 10);

      // Single-player query on all-rounder Rashid Khan remains batter_profile
      const rashidBatterOnly = await runTacticalQuery(
        "How does Rashid Khan perform in T20s?",
        reg4Db
      );
      assert.equal(rashidBatterOnly.status, "success");
      assert.equal(rashidBatterOnly.queryTrace.toolName, "get_batter_tactical_profile");
      assert.equal(rashidBatterOnly.queryTrace.resolvedEntities.batter, "Rashid Khan");
      assert.equal(rashidBatterOnly.data?.summary.runs, 4);

      // 9b. W1b: Bigram alias "king babar" before highTierTokenSet when Virat Kohli is roleFound === "both",
      // while "Compare king and Babar Azam" preserves stopword separation and pairs both
      const kingBabarAzam = await runTacticalQuery(
        "How does king babar azam perform in T20s?",
        reg4Db
      );
      assert.equal(kingBabarAzam.status, "success");
      assert.equal(kingBabarAzam.queryTrace.toolName, "get_batter_tactical_profile");
      assert.equal(kingBabarAzam.queryTrace.resolvedEntities.batter, "Babar Azam");
      assert.equal(kingBabarAzam.queryTrace.resolvedEntities.bowler, undefined);
      assert.deepEqual(kingBabarAzam.queryTrace.matchFilter, {
        batter: "Babar Azam",
        format: "T20",
      });
      assert.equal(kingBabarAzam.data?.summary.runs, 11);

      const compareKingBabar = await runTacticalQuery(
        "Compare king and Babar Azam",
        reg4Db
      );
      assert.equal(compareKingBabar.status, "success");
      assert.equal(compareKingBabar.queryTrace.toolName, "get_matchup_stats");
      assert.equal(compareKingBabar.queryTrace.resolvedEntities.batter, "Babar Azam");
      assert.equal(compareKingBabar.queryTrace.resolvedEntities.bowler, "Virat Kohli");
      assert.equal(compareKingBabar.data?.summary.runs, 1);

      // 9c. W1 Shared-token guard: "Audit Batter at Wankhede" must not match bowler "Audit Bowler" on shared token "audit",
      // while "Compare Audit Batter and Audit" pairs both via the second unconsumed "Audit" token
      const auditBatterWankhede = await runTacticalQuery(
        "Audit Batter at Wankhede",
        reg4Db
      );
      assert.equal(auditBatterWankhede.status, "success");
      assert.equal(auditBatterWankhede.queryTrace.toolName, "get_batter_tactical_profile");
      assert.equal(auditBatterWankhede.queryTrace.resolvedEntities.batter, "Audit Batter");
      assert.equal(auditBatterWankhede.queryTrace.resolvedEntities.bowler, undefined);
      assert.equal(auditBatterWankhede.queryTrace.matchFilter.batter, "Audit Batter");
      assert.ok(
        typeof auditBatterWankhede.queryTrace.matchFilter.venue === "string" &&
          /wankhede/i.test(auditBatterWankhede.queryTrace.matchFilter.venue),
        "matchFilter.venue should resolve Wankhede Stadium, Mumbai"
      );
      assert.equal(auditBatterWankhede.data?.summary.runs, 8);
      assert.equal(auditBatterWankhede.data?.summary.ballsFaced, 2);

      const compareAuditBoth = await runTacticalQuery(
        "Compare Audit Batter and Audit",
        reg4Db
      );
      assert.equal(compareAuditBoth.status, "success");
      assert.equal(compareAuditBoth.queryTrace.toolName, "get_matchup_stats");
      assert.equal(compareAuditBoth.queryTrace.resolvedEntities.batter, "Audit Batter");
      assert.equal(compareAuditBoth.queryTrace.resolvedEntities.bowler, "Audit Bowler");
      assert.equal(compareAuditBoth.data?.summary.runs, 3);

      // 9d. W2: Tactical "at <phrase>" phrases must not become bogus venues, while genuine unknown venues still trigger venue filter
      for (const tacticalAtQuery of [
        "How does Babar Azam perform at number 3?",
        "How does Babar Azam perform at the top of the order?",
        "How does Babar Azam perform at full length?",
        "How does Babar Azam perform at the start of the innings?",
        "How does Babar Azam perform at his best?",
        "How does Babar Azam perform at a high strike rate?",
        "How does Babar Azam perform at home?",
      ]) {
        const res = await runTacticalQuery(tacticalAtQuery, reg4Db);
        assert.equal(res.status, "success", `Expected success for "${tacticalAtQuery}"`);
        assert.equal(res.queryTrace.toolName, "get_batter_tactical_profile");
        assert.equal(res.queryTrace.resolvedEntities.batter, "Babar Azam");
        assert.equal(res.queryTrace.resolvedEntities.venue, undefined);
        assert.equal(res.queryTrace.matchFilter.venue, undefined);
        assert.equal(res.data?.summary.runs, 16);
      }

      const edenGardensRes = await runTacticalQuery(
        "How does Babar Azam perform at Eden Gardens?",
        reg4Db
      );
      assert.equal(edenGardensRes.status, "no_data");
      assert.equal(edenGardensRes.queryTrace.toolName, "get_batter_tactical_profile");
      assert.equal(edenGardensRes.queryTrace.resolvedEntities.venue, "Eden Gardens");
      assert.deepEqual(edenGardensRes.queryTrace.matchFilter, {
        batter: "Babar Azam",
        venue: "Eden Gardens",
      });
      assert.equal(edenGardensRes.data?.summary.totalDeliveries, 0);

      const lordsCricketGroundRes = await runTacticalQuery(
        "How does Babar Azam perform at Lord's Cricket Ground?",
        reg4Db
      );
      assert.equal(lordsCricketGroundRes.status, "no_data");
      assert.equal(lordsCricketGroundRes.queryTrace.toolName, "get_batter_tactical_profile");
      assert.equal(lordsCricketGroundRes.queryTrace.resolvedEntities.venue, "Lord's Cricket Ground");

      // 9e. W3: Bowling-cue + pure category routes cleanly to get_bowler_tactical_profile (no bowlerArm/bowlerStyle),
      // while bowling-cue + bowler-only "Mystery Spinner" fails cleanly as Batter "Mystery Spinner" not found
      const starcRightArmBatters = await runTacticalQuery(
        "How does Mitchell Starc bowl against right-arm batters?",
        reg4Db
      );
      assert.equal(starcRightArmBatters.status, "success");
      assert.equal(starcRightArmBatters.queryTrace.toolName, "get_bowler_tactical_profile");
      assert.equal(starcRightArmBatters.queryTrace.resolvedEntities.bowler, "Mitchell Starc");
      assert.equal(starcRightArmBatters.queryTrace.resolvedEntities.batter, undefined);
      assert.equal(starcRightArmBatters.queryTrace.resolvedEntities.bowlerArm, undefined);
      assert.equal(starcRightArmBatters.queryTrace.resolvedEntities.bowlerStyle, undefined);
      assert.deepEqual(starcRightArmBatters.queryTrace.matchFilter, {
        bowler: "Mitchell Starc",
      });
      assert.equal(starcRightArmBatters.data?.summary.runs, 10);

      const starcBowlingPace = await runTacticalQuery(
        "Mitchell Starc bowling against pace",
        reg4Db
      );
      assert.equal(starcBowlingPace.status, "success");
      assert.equal(starcBowlingPace.queryTrace.toolName, "get_bowler_tactical_profile");
      assert.equal(starcBowlingPace.queryTrace.resolvedEntities.bowler, "Mitchell Starc");
      assert.equal(starcBowlingPace.queryTrace.resolvedEntities.bowlerStyle, undefined);
      assert.deepEqual(starcBowlingPace.queryTrace.matchFilter, {
        bowler: "Mitchell Starc",
      });
      assert.equal(starcBowlingPace.data?.summary.runs, 10);

      const bumrahBowlMysterySpinner = await runTacticalQuery(
        "How does Jasprit Bumrah bowl against Mystery Spinner?",
        reg4Db
      );
      assert.equal(bumrahBowlMysterySpinner.status, "entity_not_found");
      assert.equal(bumrahBowlMysterySpinner.ok, false);
      assert.equal(bumrahBowlMysterySpinner.queryTrace.toolName, "none");
      assert.ok(
        bumrahBowlMysterySpinner.error?.includes('Batter "Mystery Spinner"'),
        `Expected error mentioning Batter "Mystery Spinner", got: ${bumrahBowlMysterySpinner.error}`
      );
      assert.ok(
        !bumrahBowlMysterySpinner.error?.includes('Batter "Jasprit Bumrah"'),
        `Did not expect error mentioning Batter "Jasprit Bumrah", got: ${bumrahBowlMysterySpinner.error}`
      );

      // Bowling-cue + known batter still routes to matchup
      const starcBowlKohli = await runTacticalQuery(
        "How does Mitchell Starc bowl against Virat Kohli?",
        reg4Db
      );
      assert.equal(starcBowlKohli.status, "success");
      assert.equal(starcBowlKohli.queryTrace.toolName, "get_matchup_stats");
      assert.deepEqual(starcBowlKohli.queryTrace.matchFilter, {
        batter: "Virat Kohli",
        bowler: "Mitchell Starc",
      });
      assert.equal(starcBowlKohli.data?.summary.runs, 4);

      // 9f. T2-F5-06 non-regression: without bowling cue, bowler-first vs batter stays entity_not_found
      const bumrahVsKohliGuard = await runTacticalQuery(
        "Jasprit Bumrah vs Virat Kohli",
        reg4Db
      );
      assert.equal(bumrahVsKohliGuard.status, "entity_not_found");
      assert.equal(bumrahVsKohliGuard.ok, false);
      assert.equal(bumrahVsKohliGuard.queryTrace.toolName, "none");

      // 9g. reviewer_6 minor notes: plural "Test records" + zero-delivery brief format mention
      const kohliTestRecords = await runTacticalQuery(
        "Virat Kohli Test records",
        reg4Db
      );
      assert.equal(kohliTestRecords.status, "no_data");
      assert.equal(kohliTestRecords.queryTrace.toolName, "get_batter_tactical_profile");
      assert.equal(kohliTestRecords.queryTrace.resolvedEntities.batter, "Virat Kohli");
      assert.equal(kohliTestRecords.queryTrace.resolvedEntities.format, "Test");
      assert.equal(kohliTestRecords.queryTrace.matchFilter.format, "TEST");
      assert.ok(
        kohliTestRecords.brief.includes("No deliveries matched") &&
          kohliTestRecords.brief.includes("(Test)"),
        `Expected zero-delivery brief to mention (Test), got: ${kohliTestRecords.brief}`
      );
    } finally {
      await reg4Handle.close();
    }
    console.log("   PASS: Iteration 4 W1/W2/W3 regression & compatibility cases verified.");

    console.log("10. Testing Iteration 5 Challenger-9 regression cases...");
    const reg5Handle = await createIsolatedPgDb();
    const reg5Db = reg5Handle.db;
    try {
      const reg5Deliveries: DeliveryDocument[] = [
        makeDelivery({
          match_id: "reg5-1",
          batter: "Rashid Khan",
          bowler: "Mitchell Santner",
          bowler_arm: "left",
          bowler_style: "spin",
          runs_batter: 6,
          runs_total: 6,
          runs_bowler: 6,
          is_six: true,
        }),
        makeDelivery({
          match_id: "reg5-2",
          batter: "Virat Kohli",
          bowler: "Rashid Khan",
          bowler_arm: "right",
          bowler_style: "spin",
          runs_batter: 4,
          runs_total: 4,
          runs_bowler: 4,
          is_four: true,
        }),
        makeDelivery({
          match_id: "reg5-3",
          batter: "Virat Kohli",
          bowler: "Mohammed Shami",
          bowler_arm: "right",
          bowler_style: "pace",
          runs_batter: 2,
          runs_total: 2,
          runs_bowler: 2,
        }),
        makeDelivery({
          match_id: "reg5-4",
          batter: "Babar Azam",
          bowler: "Virat Kohli",
          bowler_arm: "right",
          bowler_style: "pace",
          runs_batter: 1,
          runs_total: 1,
          runs_bowler: 1,
        }),
        makeDelivery({
          match_id: "reg5-5",
          batter: "Audit Batter",
          bowler: "Babar Azam",
          bowler_arm: "right",
          bowler_style: "spin",
          runs_batter: 3,
          runs_total: 3,
          runs_bowler: 3,
        }),
        makeDelivery({
          match_id: "reg5-6",
          batter: "Suryakumar Yadav",
          bowler: "Jasprit Bumrah",
          bowler_arm: "right",
          bowler_style: "pace",
          runs_batter: 4,
          runs_total: 4,
          runs_bowler: 4,
          is_four: true,
        }),
        makeDelivery({
          match_id: "reg5-7",
          batter: "Virat Kohli",
          bowler: "Mitchell Starc",
          bowler_arm: "left",
          bowler_style: "pace",
          runs_batter: 6,
          runs_total: 6,
          runs_bowler: 6,
          is_six: true,
        }),
      ];
      await seedPgFixtures(reg5Db, reg5Deliveries, 7, ["T20"]);

      const rashidSantner = await runTacticalQuery("Compare Rashid Khan and Santner", reg5Db);
      assert.equal(rashidSantner.status, "success");
      assert.equal(rashidSantner.queryTrace.toolName, "get_matchup_stats");
      assert.equal(rashidSantner.queryTrace.resolvedEntities.batter, "Rashid Khan");
      assert.equal(rashidSantner.queryTrace.resolvedEntities.bowler, "Mitchell Santner");
      assert.equal(rashidSantner.data?.summary.runs, 6);

      const santnerRashid = await runTacticalQuery("Compare Santner and Rashid Khan", reg5Db);
      assert.equal(santnerRashid.status, "success");
      assert.equal(santnerRashid.queryTrace.toolName, "get_matchup_stats");
      assert.equal(santnerRashid.queryTrace.resolvedEntities.batter, "Rashid Khan");
      assert.equal(santnerRashid.queryTrace.resolvedEntities.bowler, "Mitchell Santner");

      const kohliShami = await runTacticalQuery("Compare Virat Kohli and Shami", reg5Db);
      assert.equal(kohliShami.status, "success");
      assert.equal(kohliShami.queryTrace.toolName, "get_matchup_stats");
      assert.equal(kohliShami.queryTrace.resolvedEntities.batter, "Virat Kohli");
      assert.equal(kohliShami.queryTrace.resolvedEntities.bowler, "Mohammed Shami");
      assert.equal(kohliShami.data?.summary.runs, 2);

      const auditBabar = await runTacticalQuery("Compare Audit and Babar Azam", reg5Db);
      assert.equal(auditBabar.status, "success");
      assert.equal(auditBabar.queryTrace.toolName, "get_matchup_stats");
      assert.equal(auditBabar.queryTrace.resolvedEntities.batter, "Audit Batter");
      assert.equal(auditBabar.queryTrace.resolvedEntities.bowler, "Babar Azam");
      assert.equal(auditBabar.data?.summary.runs, 3);

      const starcLefties = await runTacticalQuery(
        "How does Mitchell Starc bowl against lefties?",
        reg5Db
      );
      assert.equal(starcLefties.status, "success");
      assert.equal(starcLefties.queryTrace.toolName, "get_bowler_tactical_profile");
      assert.equal(starcLefties.queryTrace.resolvedEntities.bowler, "Mitchell Starc");
      assert.equal(starcLefties.data?.summary.runs, 6);

      const starcOpeners = await runTacticalQuery(
        "How does Mitchell Starc bowl against openers?",
        reg5Db
      );
      assert.equal(starcOpeners.status, "success");
      assert.equal(starcOpeners.queryTrace.toolName, "get_bowler_tactical_profile");
      assert.equal(starcOpeners.queryTrace.resolvedEntities.bowler, "Mitchell Starc");

      const babarBackend = await runTacticalQuery(
        "How does Babar Azam perform at the backend?",
        reg5Db
      );
      assert.equal(babarBackend.status, "success");
      assert.equal(babarBackend.queryTrace.resolvedEntities.venue, undefined);
      assert.equal(babarBackend.data?.summary.runs, 1);

      const babarLongOn = await runTacticalQuery(
        "How does Babar Azam perform at long-on?",
        reg5Db
      );
      assert.equal(babarLongOn.status, "success");
      assert.equal(babarLongOn.queryTrace.resolvedEntities.venue, undefined);
      assert.equal(babarLongOn.data?.summary.runs, 1);

      const skyRecordsBoom = await runTacticalQuery(
        "What are sky's records vs boom?",
        reg5Db
      );
      assert.equal(skyRecordsBoom.status, "success");
      assert.equal(skyRecordsBoom.queryTrace.toolName, "get_matchup_stats");
      assert.equal(skyRecordsBoom.queryTrace.resolvedEntities.batter, "Suryakumar Yadav");
      assert.equal(skyRecordsBoom.queryTrace.resolvedEntities.bowler, "Jasprit Bumrah");
      assert.equal(skyRecordsBoom.data?.summary.runs, 4);
    } finally {
      await reg5Handle.close();
    }
    console.log("   PASS: Iteration 5 Challenger-9 regression cases verified.");

    console.log("11. Testing temporal date-range filtering & concatenated typo resilience...");
    const dateHandle = await createIsolatedPgDb();
    const dateDb = dateHandle.db;
    try {
      const dateFixtures: DeliveryDocument[] = [
        makeDelivery({
          match_id: "date-old",
          date: "2020-03-01",
          batter: "Babar Azam",
          bowler: "Shaheen Shah Afridi",
          runs_batter: 6,
          runs_total: 6,
          runs_bowler: 6,
          is_six: true,
        }),
        makeDelivery({
          match_id: "date-recent-1",
          date: "2024-03-10",
          batter: "Babar Azam",
          bowler: "Shaheen Shah Afridi",
          runs_batter: 4,
          runs_total: 4,
          runs_bowler: 4,
          is_four: true,
        }),
        makeDelivery({
          match_id: "date-recent-2",
          date: "2026-04-15",
          batter: "Babar Azam",
          bowler: "Shaheen Shah Afridi",
          runs_batter: 2,
          runs_total: 2,
          runs_bowler: 2,
        }),
      ];
      await seedPgFixtures(dateDb, dateFixtures, 3, ["T20"]);

      const typoRecent = await runTacticalQuery(
        "How does babarplayd against Shaheen in last 3 years",
        dateDb
      );
      assert.equal(typoRecent.status, "success");
      assert.equal(typoRecent.queryTrace.toolName, "get_matchup_stats");
      assert.equal(typoRecent.queryTrace.resolvedEntities.batter, "Babar Azam");
      assert.equal(typoRecent.queryTrace.resolvedEntities.bowler, "Shaheen Shah Afridi");
      assert.ok(Boolean(typoRecent.queryTrace.resolvedEntities.dateFrom));
      assert.equal(typoRecent.data?.summary.runs, 6);
      assert.equal(typoRecent.data?.summary.ballsFaced, 2);

      const year2024 = await runTacticalQuery(
        "Babar Azam vs Shaheen Shah Afridi in 2024",
        dateDb
      );
      assert.equal(year2024.status, "success");
      assert.equal(year2024.queryTrace.resolvedEntities.dateFrom, "2024-01-01");
      assert.equal(year2024.queryTrace.resolvedEntities.dateTo, "2024-12-31");
      assert.equal(year2024.data?.summary.runs, 4);
      assert.equal(year2024.data?.summary.ballsFaced, 1);
    } finally {
      await dateHandle.close();
    }
    console.log("   PASS: Temporal filtering & concatenated typo resilience verified.");

    console.log("12. Testing dataset-wide leaderboard queries & minMatches guards...");
    const lbHandle = await createIsolatedPgDb();
    const lbDb = lbHandle.db;
    try {
      const lbFixtures: DeliveryDocument[] = [
        // Babar Azam: 2 matches, 60 runs, 2 dismissals -> avg 30.00
        makeDelivery({
          match_id: "lb-1",
          batter: "Babar Azam",
          bowler: "Shaheen Shah Afridi",
          runs_batter: 40,
          runs_total: 40,
          runs_bowler: 40,
          is_wicket: true,
          player_dismissed: "Babar Azam",
          wicket_kind: "bowled",
          is_bowler_wicket: true,
        }),
        makeDelivery({
          match_id: "lb-2",
          batter: "Babar Azam",
          bowler: "Haris Rauf",
          bowler_arm: "right",
          runs_batter: 20,
          runs_total: 20,
          runs_bowler: 20,
          is_wicket: true,
          player_dismissed: "Babar Azam",
          wicket_kind: "caught",
          is_bowler_wicket: true,
        }),
        // Mohammad Rizwan: 2 matches, 50 runs, 1 dismissal -> avg 50.00 (ranks #1)
        makeDelivery({
          match_id: "lb-1",
          batter: "Mohammad Rizwan",
          bowler: "Shaheen Shah Afridi",
          runs_batter: 25,
          runs_total: 25,
          runs_bowler: 25,
          is_wicket: true,
          player_dismissed: "Mohammad Rizwan",
          wicket_kind: "lbw",
          is_bowler_wicket: true,
        }),
        makeDelivery({
          match_id: "lb-2",
          batter: "Mohammad Rizwan",
          bowler: "Haris Rauf",
          bowler_arm: "right",
          runs_batter: 25,
          runs_total: 25,
          runs_bowler: 25,
        }),
        // Fakhar Zaman: 1 match, 80 runs, 1 dismissal -> avg 80.00 (excluded by minMatches=2!)
        makeDelivery({
          match_id: "lb-1",
          batter: "Fakhar Zaman",
          bowler: "Haris Rauf",
          bowler_arm: "right",
          over: 18,
          phase: "death",
          runs_batter: 80,
          runs_total: 80,
          runs_bowler: 80,
          is_wicket: true,
          player_dismissed: "Fakhar Zaman",
          wicket_kind: "run out",
          is_bowler_wicket: false,
        }),
      ];
      await seedPgFixtures(lbDb, lbFixtures, 2, ["T20"]);

      const bestAvgRes = await runTacticalQuery(
        "Best average of batter in overall PSL who played atleast 20 matches",
        lbDb
      );
      assert.equal(bestAvgRes.status, "no_data");
      assert.equal(bestAvgRes.queryTrace.toolName, "get_tactical_leaderboard");
      assert.equal(bestAvgRes.queryTrace.resolvedEntities.venue, undefined);
      assert.equal(bestAvgRes.queryTrace.resolvedEntities.minMatches, 20);

      const bestAvgMin2Res = await runTacticalQuery(
        "Best average of batter in overall PSL who played atleast 2 matches",
        lbDb
      );
      assert.equal(bestAvgMin2Res.status, "success");
      assert.equal(bestAvgMin2Res.queryTrace.toolName, "get_tactical_leaderboard");
      assert.equal(bestAvgMin2Res.queryTrace.resolvedEntities.venue, undefined);
      assert.equal(bestAvgMin2Res.data?.mode, "leaderboard");
      assert.equal(bestAvgMin2Res.data?.leaderboard?.length, 2);
      assert.equal(bestAvgMin2Res.data?.leaderboard?.[0].player, "Mohammad Rizwan");
      assert.equal(bestAvgMin2Res.data?.leaderboard?.[0].average, 50);
      assert.equal(bestAvgMin2Res.data?.leaderboard?.[1].player, "Babar Azam");
      assert.equal(bestAvgMin2Res.data?.leaderboard?.[1].average, 30);

      // Non-leaderboard playerless query still fails entity resolution cleanly
      const noPlayerNonLb = await runTacticalQuery(
        "What is the batting strike rate in death overs?",
        lbDb
      );
      assert.equal(noPlayerNonLb.status, "entity_not_found");
    } finally {
      await lbHandle.close();
    }
    console.log("   PASS: Leaderboard queries & minMatches guards verified.");

    console.log("\nALL ENGINE TESTS PASSED!");
  } finally {
    await mainHandle.close();
    await closeDb();
  }
}

runTests().catch((err) => {
  console.error("TEST SUITE FAILED:", err);
  process.exit(1);
});
