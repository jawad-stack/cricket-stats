import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  createTempWorkspace,
  runIngestCli,
  startNextServer,
  type ServerHandle,
} from "../helpers/env";
import { HeadlessBrowserSession } from "../helpers/cdp";
import {
  createCricketRulesMatchJson,
  createTestFormatMatchJson,
  createZeroDivisionMatchJson,
  writeCricsheetFixtureWorkspace,
} from "../helpers/fixtures";
import {
  assertValidFourSteps,
  fetchHtmlPage,
  getHealth,
  postAnalyze,
} from "../helpers/http";
import type { E2ETestCase, TestContext } from "../types";

export function buildTier1Suite(): {
  tests: E2ETestCase[];
  cleanup: () => Promise<void>;
} {
  let cricsheetEnv: {
    server: ServerHandle;
    cleanupDir: () => void;
    dbPath: string;
  } | null = null;

  async function getCricsheetServer(ctx: TestContext): Promise<ServerHandle> {
    if (cricsheetEnv) return cricsheetEnv.server;
    const tmp = createTempWorkspace("tse-t1-cricsheet-");
    writeCricsheetFixtureWorkspace({
      projectRoot: ctx.projectRoot,
      targetDir: tmp.dir,
      matches: [
        { filename: "match-rules.json", content: createCricketRulesMatchJson() },
        { filename: "match-zero.json", content: createZeroDivisionMatchJson() },
        { filename: "match-test.json", content: createTestFormatMatchJson() },
      ],
    });
    const res = await runIngestCli({
      args: [],
      dbPath: tmp.dbPath,
      cwd: tmp.dir,
      projectRoot: ctx.projectRoot,
    });
    assert.equal(
      res.exitCode,
      0,
      `Cricsheet fixture ingestion failed:\nSTDOUT:\n${res.stdout}\nSTDERR:\n${res.stderr}`
    );
    const server = await startNextServer({
      projectRoot: ctx.projectRoot,
      dbPath: tmp.dbPath,
    });
    cricsheetEnv = { server, cleanupDir: tmp.cleanup, dbPath: tmp.dbPath };
    return server;
  }

  const cleanup = async () => {
    if (cricsheetEnv) {
      await cricsheetEnv.server.stop();
      cricsheetEnv.cleanupDir();
      cricsheetEnv = null;
    }
  };

  const tests: E2ETestCase[] = [
    // =========================================================================
    // F1: Embedded SQLite Database Layer (6 tests)
    // =========================================================================
    {
      id: "T1-F1-01",
      tier: 1,
      feature: "F1",
      name: "Health endpoint reports live embedded SQLite connection",
      run: async (ctx) => {
        const res = await getHealth(ctx.baseUrl);
        assert.equal(res.status, 200);
        assert.equal(res.body.ok, true);
        assert.equal(res.body.status, "connected");
        assert.ok(res.body.dbName.length > 0, "dbName must be non-empty");
      },
    },
    {
      id: "T1-F1-02",
      tier: 1,
      feature: "F1",
      name: "Seeded DB contains exact 175 deliveries across 12 matches in ODI and T20",
      run: async (ctx) => {
        const res = await getHealth(ctx.baseUrl);
        assert.equal(res.status, 200);
        assert.equal(res.body.datasetSource, "Sample Seed Dataset");
        assert.equal(res.body.deliveryCount, 175);
        assert.equal(res.body.matchCount, 12);
        assert.deepEqual([...res.body.formats].sort(), ["ODI", "T20"]);
      },
    },
    {
      id: "T1-F1-03",
      tier: 1,
      feature: "F1",
      name: "SQLITE_DB_PATH isolates CLI database creation to temp file",
      run: async (ctx) => {
        const tmp = createTempWorkspace("tse-t1-f1-iso-");
        try {
          assert.equal(fs.existsSync(tmp.dbPath), false);
          const cli = await runIngestCli({
            args: ["--seed-sample"],
            dbPath: tmp.dbPath,
            projectRoot: ctx.projectRoot,
          });
          assert.equal(cli.exitCode, 0, cli.stderr);
          assert.equal(fs.existsSync(tmp.dbPath), true, "Isolated SQLite file must be created");
          const stat = fs.statSync(tmp.dbPath);
          assert.ok(stat.size > 0, "SQLite database file must be non-empty");
        } finally {
          tmp.cleanup();
        }
      },
    },
    {
      id: "T1-F1-04",
      tier: 1,
      feature: "F1",
      name: "SQLite persisted dataset survives server stop and cold restart",
      run: async (ctx) => {
        const tmp = createTempWorkspace("tse-t1-f1-persist-");
        let server1: ServerHandle | null = null;
        let server2: ServerHandle | null = null;
        try {
          const cli = await runIngestCli({
            args: ["--seed-sample"],
            dbPath: tmp.dbPath,
            projectRoot: ctx.projectRoot,
          });
          assert.equal(cli.exitCode, 0, cli.stderr);

          server1 = await startNextServer({ projectRoot: ctx.projectRoot, dbPath: tmp.dbPath });
          const h1 = await getHealth(server1.baseUrl);
          assert.equal(h1.status, 200);
          assert.equal(h1.body.deliveryCount, 175);
          await server1.stop();
          server1 = null;

          server2 = await startNextServer({ projectRoot: ctx.projectRoot, dbPath: tmp.dbPath });
          const h2 = await getHealth(server2.baseUrl);
          assert.equal(h2.status, 200);
          assert.equal(h2.body.deliveryCount, 175);
          assert.equal(h2.body.datasetSource, "Sample Seed Dataset");
        } finally {
          if (server1) await server1.stop();
          if (server2) await server2.stop();
          tmp.cleanup();
        }
      },
    },
    {
      id: "T1-F1-05",
      tier: 1,
      feature: "F1",
      name: "Fresh unseeded SQLite DB auto-initializes schema with Uninitialized provenance",
      run: async (ctx) => {
        const tmp = createTempWorkspace("tse-t1-f1-uninit-");
        let server: ServerHandle | null = null;
        try {
          server = await startNextServer({ projectRoot: ctx.projectRoot, dbPath: tmp.dbPath });
          const h = await getHealth(server.baseUrl);
          assert.equal(h.status, 200);
          assert.equal(h.body.ok, true);
          assert.equal(h.body.status, "connected");
          assert.equal(h.body.datasetSource, "Uninitialized");
          assert.equal(h.body.deliveryCount, 0);
          assert.equal(h.body.matchCount, 0);
        } finally {
          if (server) await server.stop();
          tmp.cleanup();
        }
      },
    },
    {
      id: "T1-F1-06",
      tier: 1,
      feature: "F1",
      name: "Health metadata includes valid ISO-8601 ingestedAt timestamp",
      run: async (ctx) => {
        const res = await getHealth(ctx.baseUrl);
        assert.equal(res.status, 200);
        assert.ok(res.body.ingestedAt !== null, "ingestedAt must be populated");
        const parsed = Date.parse(res.body.ingestedAt);
        assert.ok(!Number.isNaN(parsed), `Invalid ISO timestamp: ${res.body.ingestedAt}`);
      },
    },

    // =========================================================================
    // F2: Cricsheet Ingestion & Seed CLI (6 tests)
    // =========================================================================
    {
      id: "T1-F2-01",
      tier: 1,
      feature: "F2",
      name: "Seed CLI (--seed-sample) exits 0 and logs 175 deliveries across 12 matches",
      run: async (ctx) => {
        const tmp = createTempWorkspace("tse-t1-f2-seed-");
        try {
          const cli = await runIngestCli({
            args: ["--seed-sample"],
            dbPath: tmp.dbPath,
            projectRoot: ctx.projectRoot,
          });
          assert.equal(cli.exitCode, 0, cli.stderr);
          assert.match(cli.stdout, /175 deliveries/i);
          assert.match(cli.stdout, /12 sample matches/i);
          assert.match(cli.stdout, /Sample Seed Dataset/);
        } finally {
          tmp.cleanup();
        }
      },
    },
    {
      id: "T1-F2-02",
      tier: 1,
      feature: "F2",
      name: "Seed CLI persists Sample Seed Dataset provenance observable via /api/health",
      run: async (ctx) => {
        const tmp = createTempWorkspace("tse-t1-f2-prov-");
        let server: ServerHandle | null = null;
        try {
          const cli = await runIngestCli({
            args: ["--seed-sample"],
            dbPath: tmp.dbPath,
            projectRoot: ctx.projectRoot,
          });
          assert.equal(cli.exitCode, 0, cli.stderr);
          server = await startNextServer({ projectRoot: ctx.projectRoot, dbPath: tmp.dbPath });
          const h = await getHealth(server.baseUrl);
          assert.equal(h.body.datasetSource, "Sample Seed Dataset");
          assert.equal(h.body.deliveryCount, 175);
        } finally {
          if (server) await server.stop();
          tmp.cleanup();
        }
      },
    },
    {
      id: "T1-F2-03",
      tier: 1,
      feature: "F2",
      name: "Cricsheet JSON ingestion CLI parses match JSONs and logs Cricsheet Match Data",
      run: async (ctx) => {
        const tmp = createTempWorkspace("tse-t1-f2-cricsheet-");
        try {
          writeCricsheetFixtureWorkspace({
            projectRoot: ctx.projectRoot,
            targetDir: tmp.dir,
            matches: [
              { filename: "match-rules.json", content: createCricketRulesMatchJson() },
              { filename: "match-zero.json", content: createZeroDivisionMatchJson() },
            ],
          });
          const cli = await runIngestCli({
            args: [],
            dbPath: tmp.dbPath,
            cwd: tmp.dir,
            projectRoot: ctx.projectRoot,
          });
          assert.equal(cli.exitCode, 0, cli.stderr);
          assert.match(cli.stdout, /17 deliveries/i);
          assert.match(cli.stdout, /2 Cricsheet files/i);
          assert.match(cli.stdout, /Cricsheet Match Data/);
        } finally {
          tmp.cleanup();
        }
      },
    },
    {
      id: "T1-F2-04",
      tier: 1,
      feature: "F2",
      name: "Cricsheet-ingested DB reports Cricsheet Match Data and normalized IT20/ODM/MDM formats",
      run: async (ctx) => {
        const server = await getCricsheetServer(ctx);
        const h = await getHealth(server.baseUrl);
        assert.equal(h.status, 200);
        assert.equal(h.body.datasetSource, "Cricsheet Match Data");
        assert.equal(h.body.matchCount, 3);
        assert.equal(h.body.deliveryCount, 20);
        assert.deepEqual([...h.body.formats].sort(), ["ODI", "T20", "Test"]);
      },
    },
    {
      id: "T1-F2-05",
      tier: 1,
      feature: "F2",
      name: "Ingestion enriches Cricsheet initial+surname bowlers using bowler-metadata.json",
      run: async (ctx) => {
        const server = await getCricsheetServer(ctx);
        const res = await postAnalyze(server.baseUrl, {
          query: "How does Aarav Striker perform against right-arm pace?",
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.status, "success");
        assert.equal(res.body.datasetSource, "Cricsheet Match Data");
        assert.equal(res.body.data?.summary.totalDeliveries, 15);
        assert.equal(res.body.queryTrace.resolvedEntities.batter, "Aarav Striker");
        assert.equal(res.body.queryTrace.resolvedEntities.bowlerArm, "right");
        assert.equal(res.body.queryTrace.resolvedEntities.bowlerStyle, "pace");
      },
    },
    {
      id: "T1-F2-06",
      tier: 1,
      feature: "F2",
      name: "Re-running seed CLI replaces previous deliveries idempotently without duplication",
      run: async (ctx) => {
        const tmp = createTempWorkspace("tse-t1-f2-idem-");
        let server: ServerHandle | null = null;
        try {
          const run1 = await runIngestCli({
            args: ["--seed-sample"],
            dbPath: tmp.dbPath,
            projectRoot: ctx.projectRoot,
          });
          assert.equal(run1.exitCode, 0, run1.stderr);

          const run2 = await runIngestCli({
            args: ["--seed-sample"],
            dbPath: tmp.dbPath,
            projectRoot: ctx.projectRoot,
          });
          assert.equal(run2.exitCode, 0, run2.stderr);

          server = await startNextServer({ projectRoot: ctx.projectRoot, dbPath: tmp.dbPath });
          const h = await getHealth(server.baseUrl);
          assert.equal(h.body.deliveryCount, 175);
          assert.equal(h.body.matchCount, 12);
        } finally {
          if (server) await server.stop();
          tmp.cleanup();
        }
      },
    },

    // =========================================================================
    // F3: Cricket Domain Scoring Rules (6 tests)
    // =========================================================================
    {
      id: "T1-F3-01",
      tier: 1,
      feature: "F3",
      name: "Wides are excluded from ballsFaced and legalBowlerBalls while counted in wides",
      run: async (ctx) => {
        // Babar Azam vs Shaheen Shah Afridi: 27 deliveries, 2 wides, 1 noball -> 25 ballsFaced, 24 legalBowlerBalls
        const res = await postAnalyze(ctx.baseUrl, {
          query: "Babar Azam vs Shaheen Shah Afridi",
        });
        assert.equal(res.status, 200);
        const s = res.body.data?.summary;
        assert.ok(s, "Expected aggregation summary");
        assert.equal(s.totalDeliveries, 27);
        assert.equal(s.wides, 2);
        assert.equal(s.ballsFaced, 25);
        assert.equal(s.legalBowlerBalls, 24);
        assert.equal(s.runs, 44);
      },
    },
    {
      id: "T1-F3-02",
      tier: 1,
      feature: "F3",
      name: "No-balls count toward batter ballsFaced but not legalBowlerBalls",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "Babar Azam vs Shaheen Shah Afridi",
        });
        assert.equal(res.status, 200);
        const s = res.body.data?.summary;
        assert.ok(s);
        assert.equal(s.noballs, 1);
        assert.equal(s.ballsFaced - s.legalBowlerBalls, 1);
        assert.equal(s.overs, "4.0");
      },
    },
    {
      id: "T1-F3-03",
      tier: 1,
      feature: "F3",
      name: "Bowler profile charges wides and no-balls to runs conceded",
      run: async (ctx) => {
        // Shaheen Shah Afridi overall: seed-t20-001 (44 batter + 2W + 1NB = 47) + seed-t20-006 (29 batter + 1W = 30) = 77 runs conceded
        const res = await postAnalyze(ctx.baseUrl, {
          query: "Shaheen Shah Afridi bowling economy and wickets",
        });
        assert.equal(res.status, 200);
        const s = res.body.data?.summary;
        assert.ok(s);
        assert.equal(s.runs, 77);
        assert.equal(s.wides, 3);
        assert.equal(s.noballs, 1);
        assert.equal(s.legalBowlerBalls, 36);
        assert.equal(s.overs, "6.0");
        assert.equal(s.bowlingEconomy, 12.83);
      },
    },
    {
      id: "T1-F3-04",
      tier: 1,
      feature: "F3",
      name: "Run-outs count as batter dismissals but not bowler wickets",
      run: async (ctx) => {
        // Babar Azam vs Rashid Khan has 1 run out -> dismissals: 1, bowlerWickets: 0
        const res = await postAnalyze(ctx.baseUrl, {
          query: "Babar Azam vs Rashid Khan",
        });
        assert.equal(res.status, 200);
        const s = res.body.data?.summary;
        assert.ok(s);
        assert.equal(s.runs, 11);
        assert.equal(s.ballsFaced, 12);
        assert.equal(s.dismissals, 1);
        assert.equal(s.bowlerWickets, 0);
        assert.equal(s.battingAverage, 11);
      },
    },
    {
      id: "T1-F3-05",
      tier: 1,
      feature: "F3",
      name: "Bowler profile credits caught/bowled wickets while excluding run-outs",
      run: async (ctx) => {
        // Jasprit Bumrah death overs: 3 bowled/caught + 1 run out -> bowlerWickets: 3, dismissals: 4
        const res = await postAnalyze(ctx.baseUrl, {
          query: "Jasprit Bumrah economy and wickets in the death overs",
        });
        assert.equal(res.status, 200);
        const s = res.body.data?.summary;
        assert.ok(s);
        assert.equal(s.dismissals, 4);
        assert.equal(s.bowlerWickets, 3);
      },
    },
    {
      id: "T1-F3-06",
      tier: 1,
      feature: "F3",
      name: "All 6 non-bowler dismissal kinds and non_boundary flags enforced in Cricsheet match",
      run: async (ctx) => {
        const server = await getCricsheetServer(ctx);
        const batterRes = await postAnalyze(server.baseUrl, {
          query: "Aarav Striker vs JJ Bumrah",
        });
        assert.equal(batterRes.status, 200);
        const s = batterRes.body.data?.summary;
        assert.ok(s);
        assert.equal(s.totalDeliveries, 15);
        assert.equal(s.runs, 22);
        assert.equal(s.ballsFaced, 14);
        assert.equal(s.legalBowlerBalls, 12);
        assert.equal(s.fours, 1, "non_boundary 4 must not count as a four");
        assert.equal(s.sixes, 1, "non_boundary 6 must not count as a six");
        assert.equal(s.dismissals, 7, "6 non-bowler dismissals + 1 caught; non-striker run out excluded");
        assert.equal(s.bowlerWickets, 1, "Only caught counts as bowler wicket");

        const bowlerRes = await postAnalyze(server.baseUrl, {
          query: "JJ Bumrah bowling economy and wickets",
        });
        assert.equal(bowlerRes.status, 200);
        assert.equal(
          bowlerRes.body.data?.summary.runs,
          25,
          "Legbyes off no-ball excluded from runs_bowler; wides & noballs charged"
        );
      },
    },

    // =========================================================================
    // F4: Parameterized Aggregations & Zero-Division Guards (6 tests)
    // =========================================================================
    {
      id: "T1-F4-01",
      tier: 1,
      feature: "F4",
      name: "Batter profile aggregation returns exact summary metrics for Babar Azam vs left-arm pace",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "How does Babar Azam perform against left-arm pace?",
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.status, "success");
        const data = res.body.data;
        assert.ok(data);
        assert.equal(data.mode, "batter_profile");
        assert.equal(data.isSmallSample, false);
        assert.equal(data.summary.runs, 78);
        assert.equal(data.summary.ballsFaced, 49);
        assert.equal(data.summary.dismissals, 3);
        assert.equal(data.summary.battingStrikeRate, 159.18);
        assert.equal(data.summary.battingAverage, 26);
        assert.equal(data.summary.fours, 10);
        assert.equal(data.summary.sixes, 2);
        assert.equal(data.summary.dotBalls, 17);
        assert.equal(data.summary.dotBallPct, 34.69);
        assert.equal(data.summary.boundaryPct, 24.49);
      },
    },
    {
      id: "T1-F4-02",
      tier: 1,
      feature: "F4",
      name: "Matchup aggregation returns exact summary and small-sample flag for Kohli vs Starc T20",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "Virat Kohli vs Mitchell Starc in T20s",
        });
        assert.equal(res.status, 200);
        const data = res.body.data;
        assert.ok(data);
        assert.equal(data.mode, "matchup");
        assert.equal(data.isSmallSample, true);
        assert.equal(data.summary.totalDeliveries, 19);
        assert.equal(data.summary.runs, 40);
        assert.equal(data.summary.ballsFaced, 18);
        assert.equal(data.summary.dismissals, 1);
        assert.equal(data.summary.battingStrikeRate, 222.22);
        assert.equal(data.summary.battingAverage, 40);
        assert.equal(data.summary.fours, 4);
        assert.equal(data.summary.sixes, 2);
      },
    },
    {
      id: "T1-F4-03",
      tier: 1,
      feature: "F4",
      name: "Bowler profile aggregation returns exact economy, SR, average, and overs",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "Jasprit Bumrah economy and wickets in the death overs",
        });
        assert.equal(res.status, 200);
        const data = res.body.data;
        assert.ok(data);
        assert.equal(data.mode, "bowler_profile");
        assert.equal(data.isSmallSample, true);
        assert.equal(data.summary.runs, 16);
        assert.equal(data.summary.legalBowlerBalls, 24);
        assert.equal(data.summary.overs, "4.0");
        assert.equal(data.summary.bowlerWickets, 3);
        assert.equal(data.summary.bowlingEconomy, 4);
        assert.equal(data.summary.bowlingAverage, 5.33);
        assert.equal(data.summary.bowlingStrikeRate, 8);
        assert.equal(data.summary.dotBalls, 14);
        assert.equal(data.summary.dotBallPct, 58.33);
      },
    },
    {
      id: "T1-F4-04",
      tier: 1,
      feature: "F4",
      name: "Phase breakdown returns sorted powerplay, middle, and death rows matching totals",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "How does Babar Azam perform against left-arm pace?",
        });
        assert.equal(res.status, 200);
        const pb = res.body.data?.phaseBreakdown ?? [];
        assert.deepEqual(
          pb.map((r) => r.phase),
          ["powerplay", "middle", "death"]
        );
        assert.equal(pb[0].runs, 37);
        assert.equal(pb[0].balls, 31);
        assert.equal(pb[1].runs, 9);
        assert.equal(pb[1].balls, 6);
        assert.equal(pb[2].runs, 32);
        assert.equal(pb[2].balls, 12);
      },
    },
    {
      id: "T1-F4-05",
      tier: 1,
      feature: "F4",
      name: "Format filter accurately isolates ODI vs T20 deliveries for Babar Azam",
      run: async (ctx) => {
        const odiRes = await postAnalyze(ctx.baseUrl, {
          query: "How does Babar Azam perform in ODI?",
        });
        assert.equal(odiRes.status, 200);
        assert.equal(odiRes.body.data?.summary.runs, 11);
        assert.equal(odiRes.body.data?.summary.ballsFaced, 12);
        assert.equal(odiRes.body.data?.summary.dismissals, 0);
        assert.equal(odiRes.body.data?.summary.battingAverage, null);
        assert.equal(odiRes.body.queryTrace.matchFilter.format, "ODI");
      },
    },
    {
      id: "T1-F4-06",
      tier: 1,
      feature: "F4",
      name: "Combined phase and bowling style filter computes exact Rohit Sharma powerplay spin stats",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "How does Rohit Sharma score against spin in the powerplay?",
        });
        assert.equal(res.status, 200);
        const s = res.body.data?.summary;
        assert.ok(s);
        assert.equal(s.runs, 44);
        assert.equal(s.ballsFaced, 12);
        assert.equal(s.wides, 1);
        assert.equal(s.dismissals, 0);
        assert.equal(s.battingAverage, null);
        assert.equal(s.battingStrikeRate, 366.67);
        assert.equal(s.fours, 4);
        assert.equal(s.sixes, 4);
        assert.equal(s.dotBalls, 1);
        assert.equal(s.dotBallPct, 8.33);
        assert.equal(s.boundaryPct, 66.67);
      },
    },

    // =========================================================================
    // F5: Player Alias & Fuzzy Resolution (6 tests)
    // =========================================================================
    {
      id: "T1-F5-01",
      tier: 1,
      feature: "F5",
      name: "Exact canonical name resolves cleanly for Virat Kohli",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "How does Virat Kohli perform against left-arm pace?",
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.status, "success");
        assert.equal(res.body.queryTrace.resolvedEntities.batter, "Virat Kohli");
      },
    },
    {
      id: "T1-F5-02",
      tier: 1,
      feature: "F5",
      name: "COMMON_ALIASES resolves 'hitman' to Rohit Sharma",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "How does hitman perform against spin in the powerplay?",
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.status, "success");
        assert.equal(res.body.queryTrace.resolvedEntities.batter, "Rohit Sharma");
        assert.equal(res.body.data?.summary.runs, 44);
      },
    },
    {
      id: "T1-F5-03",
      tier: 1,
      feature: "F5",
      name: "COMMON_ALIASES resolves bowler nickname 'boom' to Jasprit Bumrah",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "boom bowling economy and wickets in death overs",
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.status, "success");
        assert.equal(res.body.queryTrace.resolvedEntities.bowler, "Jasprit Bumrah");
        assert.equal(res.body.data?.summary.bowlerWickets, 3);
      },
    },
    {
      id: "T1-F5-04",
      tier: 1,
      feature: "F5",
      name: "Multi-token subset resolves 'Shaheen Afridi' to 'Shaheen Shah Afridi'",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "Babar Azam vs Shaheen Afridi",
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.status, "success");
        assert.equal(res.body.queryTrace.resolvedEntities.bowler, "Shaheen Shah Afridi");
      },
    },
    {
      id: "T1-F5-05",
      tier: 1,
      feature: "F5",
      name: "Initial + surname resolves 'V Kohli vs M Starc in T20s'",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "V Kohli vs M Starc in T20s",
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.status, "success");
        assert.equal(res.body.queryTrace.resolvedEntities.batter, "Virat Kohli");
        assert.equal(res.body.queryTrace.resolvedEntities.bowler, "Mitchell Starc");
      },
    },
    {
      id: "T1-F5-06",
      tier: 1,
      feature: "F5",
      name: "Fuzzy Levenshtein matching resolves minor typo 'Babr Azam' to 'Babar Azam'",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "How does Babr Azam perform against left-arm pace?",
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.status, "success");
        assert.equal(res.body.queryTrace.resolvedEntities.batter, "Babar Azam");
        assert.equal(res.body.data?.summary.runs, 78);
      },
    },

    // =========================================================================
    // F6: Guardrailed LangGraph Pipeline & Fallback (6 tests)
    // =========================================================================
    {
      id: "T1-F6-01",
      tier: 1,
      feature: "F6",
      name: "Pipeline routes batter profile query to get_batter_tactical_profile with 4 completed steps",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "How does Babar Azam perform against left-arm pace?",
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.queryTrace.toolName, "get_batter_tactical_profile");
        assertValidFourSteps(res.body);
        for (const step of res.body.queryTrace.steps) {
          assert.equal(step.status, "completed");
        }
      },
    },
    {
      id: "T1-F6-02",
      tier: 1,
      feature: "F6",
      name: "Pipeline routes head-to-head query to get_matchup_stats with 4 completed steps",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "Virat Kohli vs Mitchell Starc in T20s",
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.queryTrace.toolName, "get_matchup_stats");
        assertValidFourSteps(res.body);
        for (const step of res.body.queryTrace.steps) {
          assert.equal(step.status, "completed");
        }
      },
    },
    {
      id: "T1-F6-03",
      tier: 1,
      feature: "F6",
      name: "Pipeline routes bowler query to get_bowler_tactical_profile with 4 completed steps",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "Jasprit Bumrah economy and wickets in the death overs",
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.queryTrace.toolName, "get_bowler_tactical_profile");
        assertValidFourSteps(res.body);
        for (const step of res.body.queryTrace.steps) {
          assert.equal(step.status, "completed");
        }
      },
    },
    {
      id: "T1-F6-04",
      tier: 1,
      feature: "F6",
      name: "Out-of-scope guardrail exits early with execute_aggregation skipped",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "What is the weather forecast in Lahore tomorrow?",
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.ok, false);
        assert.equal(res.body.status, "out_of_scope");
        assert.equal(res.body.data, null);
        assert.equal(res.body.queryTrace.toolName, "none");
        assertValidFourSteps(res.body);
        assert.equal(res.body.queryTrace.steps[0].status, "failed");
        assert.equal(res.body.queryTrace.steps[1].status, "skipped");
        assert.equal(res.body.queryTrace.steps[2].status, "skipped");
        assert.equal(res.body.queryTrace.steps[3].status, "skipped");
      },
    },
    {
      id: "T1-F6-05",
      tier: 1,
      feature: "F6",
      name: "Unknown player guardrail exits early at resolve_entities without DB aggregation",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "How does Don Bradman perform against spin?",
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.ok, false);
        assert.equal(res.body.status, "entity_not_found");
        assert.equal(res.body.data, null);
        assert.equal(res.body.queryTrace.toolName, "none");
        assertValidFourSteps(res.body);
        assert.equal(res.body.queryTrace.steps[0].status, "completed");
        assert.equal(res.body.queryTrace.steps[1].status, "failed");
        assert.equal(res.body.queryTrace.steps[2].status, "skipped");
        assert.equal(res.body.queryTrace.steps[3].status, "skipped");
      },
    },
    {
      id: "T1-F6-06",
      tier: 1,
      feature: "F6",
      name: "Deterministic fallback produces grounded brief citing exact computed metrics",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "How does Babar Azam perform against left-arm pace?",
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.status, "success");
        assert.match(res.body.brief, /78/);
        assert.match(res.body.brief, /49/);
        assert.match(res.body.brief, /159\.18/);
      },
    },

    // =========================================================================
    // F7: Auditability API Endpoints (6 tests)
    // =========================================================================
    {
      id: "T1-F7-01",
      tier: 1,
      feature: "F7",
      name: "GET /api/health returns JSON content-type and full HealthResponse schema",
      run: async (ctx) => {
        const res = await getHealth(ctx.baseUrl);
        assert.equal(res.status, 200);
        assert.match(res.headers.get("content-type") ?? "", /application\/json/i);
        const keys = [
          "ok",
          "status",
          "dbName",
          "deliveryCount",
          "matchCount",
          "datasetSource",
          "formats",
          "ingestedAt",
        ];
        for (const k of keys) {
          assert.ok(k in res.body, `HealthResponse missing key: ${k}`);
        }
      },
    },
    {
      id: "T1-F7-02",
      tier: 1,
      feature: "F7",
      name: "POST /api/analyze returns JSON content-type and full AnalyzeResponse schema",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "Virat Kohli vs Mitchell Starc in T20s",
        });
        assert.equal(res.status, 200);
        assert.match(res.headers.get("content-type") ?? "", /application\/json/i);
        const keys = ["ok", "status", "query", "brief", "datasetSource", "data", "queryTrace"];
        for (const k of keys) {
          assert.ok(k in res.body, `AnalyzeResponse missing key: ${k}`);
        }
      },
    },
    {
      id: "T1-F7-03",
      tier: 1,
      feature: "F7",
      name: "queryTrace.resolvedEntities records batter, bowler, arm, style, phase, and format",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "How does Rohit Sharma score against spin in the powerplay in T20?",
        });
        assert.equal(res.status, 200);
        assert.deepEqual(res.body.queryTrace.resolvedEntities, {
          batter: "Rohit Sharma",
          bowlerStyle: "spin",
          phase: "powerplay",
          format: "T20",
        });
      },
    },
    {
      id: "T1-F7-04",
      tier: 1,
      feature: "F7",
      name: "queryTrace.matchFilter exposes exact inspectable parameterized filter object",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "How does Babar Azam perform against left-arm pace?",
        });
        assert.equal(res.status, 200);
        assert.deepEqual(res.body.queryTrace.matchFilter, {
          batter: "Babar Azam",
          bowler_arm: "left",
          bowler_style: "pace",
        });
      },
    },
    {
      id: "T1-F7-05",
      tier: 1,
      feature: "F7",
      name: "queryTrace.rawMetrics matches response.data and includes latencyMs >= 0",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "Jasprit Bumrah economy and wickets in the death overs",
        });
        assert.equal(res.status, 200);
        assert.deepEqual(res.body.queryTrace.rawMetrics, res.body.data);
        assert.ok(res.body.queryTrace.latencyMs >= 0);
        assert.ok(
          res.body.queryTrace.llmMode === "gemini" ||
            res.body.queryTrace.llmMode === "deterministic-fallback"
        );
      },
    },
    {
      id: "T1-F7-06",
      tier: 1,
      feature: "F7",
      name: "POST /api/analyze echoes trimmed query and live datasetSource",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "   Virat Kohli vs Mitchell Starc in T20s   ",
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.query, "Virat Kohli vs Mitchell Starc in T20s");
        assert.equal(res.body.datasetSource, "Sample Seed Dataset");
      },
    },

    // =========================================================================
    // F8: Dark-Mode Analytics Dashboard UI (6 tests)
    // =========================================================================
    {
      id: "T1-F8-01",
      tier: 1,
      feature: "F8",
      name: "Dashboard / loads in dark mode with live DB & dataset badges and zero console errors",
      run: async (ctx) => {
        const htmlRes = await fetchHtmlPage(ctx.baseUrl, "/");
        assert.equal(htmlRes.status, 200);
        assert.match(htmlRes.html, /class="dark"/i);

        const browser = await HeadlessBrowserSession.launch(ctx.browserPath);
        try {
          await browser.navigate(ctx.baseUrl);
          await browser.waitFor(
            `document.body.innerText.includes("Sample Seed Dataset") && document.body.innerText.includes("175 balls")`
          );
          const text = await browser.getBodyText();
          assert.match(text, /Cricket Tactical Stats Engine/);
          assert.match(text, /175 balls/);
          assert.match(text, /Dataset:\s*Sample Seed Dataset/);
          assert.match(text, /1\. Batter vs Bowling Archetype/);
          assert.match(text, /2\. Head-to-Head Matchups/);
          assert.match(text, /3\. Full Query Auditability/);
          assert.deepEqual(browser.getAllErrors(), []);
        } finally {
          await browser.close();
        }
      },
    },
    {
      id: "T1-F8-02",
      tier: 1,
      feature: "F8",
      name: "QueryBar renders search input, Run Query button, and all 4 tactical preset chips",
      run: async (ctx) => {
        const browser = await HeadlessBrowserSession.launch(ctx.browserPath);
        try {
          await browser.navigate(ctx.baseUrl);
          const text = await browser.getBodyText();
          assert.match(text, /How does Babar Azam perform against left-arm pace\?/);
          assert.match(text, /Virat Kohli vs Mitchell Starc in T20s/);
          assert.match(text, /Jasprit Bumrah economy and wickets in the death overs/);
          assert.match(text, /How does Rohit Sharma score against spin in the powerplay\?/);
          const hasInputAndSubmit = await browser.evaluate<boolean>(
            `Boolean(document.querySelector('input[type="text"]')) && Array.from(document.querySelectorAll('button')).some(b => b.innerText.includes('Run Query'))`
          );
          assert.equal(hasInputAndSubmit, true);
          assert.deepEqual(browser.getAllErrors(), []);
        } finally {
          await browser.close();
        }
      },
    },
    {
      id: "T1-F8-03",
      tier: 1,
      feature: "F8",
      name: "Clicking preset chip triggers 4-step PipelineStepper with latency badge",
      run: async (ctx) => {
        const browser = await HeadlessBrowserSession.launch(ctx.browserPath);
        try {
          await browser.navigate(ctx.baseUrl);
          await browser.clickButtonContaining("How does Babar Azam perform against left-arm pace?");
          await browser.waitFor(
            `document.body.innerText.includes("LangGraph Execution Pipeline") && document.body.innerText.includes("51 deliveries matched")`
          );
          const text = await browser.getBodyText();
          assert.match(text, /1\.\s+Intent & Guardrail/);
          assert.match(text, /2\.\s+Entity Resolution/);
          assert.match(text, /3\.\s+/);
          assert.match(text, /4\.\s+Grounded Brief/);
          assert.match(text, /Total:\s+\d+\s*ms/);
          assert.deepEqual(browser.getAllErrors(), []);
        } finally {
          await browser.close();
        }
      },
    },
    {
      id: "T1-F8-04",
      tier: 1,
      feature: "F8",
      name: "TacticalBrief displays grounded brief, LLM mode badge, and Small Sample Warning (< 30)",
      run: async (ctx) => {
        const browser = await HeadlessBrowserSession.launch(ctx.browserPath);
        try {
          await browser.navigate(ctx.baseUrl);
          await browser.clickButtonContaining("Virat Kohli vs Mitchell Starc in T20s");
          await browser.waitFor(
            `document.body.innerText.includes("Tactical Intelligence Brief") && document.body.innerText.includes("Small Sample Warning")`
          );
          const text = await browser.getBodyText();
          assert.match(text, /Small Sample Warning \(18 balls < 30\)/);
          assert.match(text, /Gemini Grounded|Deterministic Grounded Brief/);
          assert.match(text, /40/);
          assert.deepEqual(browser.getAllErrors(), []);
        } finally {
          await browser.close();
        }
      },
    },
    {
      id: "T1-F8-05",
      tier: 1,
      feature: "F8",
      name: "StatsDashboard renders 5 KPI cards and Recharts phase breakdown SVG BarChart",
      run: async (ctx) => {
        const browser = await HeadlessBrowserSession.launch(ctx.browserPath);
        try {
          await browser.navigate(ctx.baseUrl);
          await browser.clickButtonContaining("How does Babar Azam perform against left-arm pace?");
          await browser.waitFor(
            `document.body.innerText.includes("Phase Breakdown") && document.querySelectorAll("svg.recharts-surface").length > 0`
          );
          const text = await browser.getBodyText();
          assert.match(text, /Runs Scored/i);
          assert.match(text, /Balls Faced/i);
          assert.match(text, /Strike Rate/i);
          assert.match(text, /Average/i);
          assert.match(text, /Dot Ball %/i);
          assert.match(text, /51 deliveries matched/);
          const barCount = await browser.evaluate<number>(
            `document.querySelectorAll('svg.recharts-surface .recharts-bar-rectangle path, svg.recharts-surface rect').length`
          );
          assert.ok(barCount > 0, `Expected Recharts SVG bars > 0, got ${barCount}`);
          assert.deepEqual(browser.getAllErrors(), []);
        } finally {
          await browser.close();
        }
      },
    },
    {
      id: "T1-F8-06",
      tier: 1,
      feature: "F8",
      name: "QueryTraceDrawer is collapsed by default and expands to display audit JSON",
      run: async (ctx) => {
        const browser = await HeadlessBrowserSession.launch(ctx.browserPath);
        try {
          await browser.navigate(ctx.baseUrl);
          await browser.clickButtonContaining("How does Babar Azam perform against left-arm pace?");
          await browser.waitFor(`document.body.innerText.includes("Audit Query Trace")`);

          const preBefore = await browser.evaluate<number>(
            `document.querySelectorAll('pre').length`
          );
          assert.equal(preBefore, 0, "Trace drawer JSON must be collapsed initially");

          await browser.clickButtonContaining("Audit Query Trace");
          await browser.waitFor(`document.querySelectorAll('pre').length === 1`);

          const preText = await browser.evaluate<string>(
            `document.querySelector('pre')?.innerText ?? ""`
          );
          const parsed = JSON.parse(preText) as Record<string, unknown>;
          assert.equal(parsed.toolName, "get_batter_tactical_profile");
          assert.deepEqual(parsed.matchFilter, {
            batter: "Babar Azam",
            bowler_arm: "left",
            bowler_style: "pace",
          });
          const hasCopyBtn = await browser.evaluate<boolean>(
            `Array.from(document.querySelectorAll('button')).some(b => b.innerText.includes('Copy JSON'))`
          );
          assert.equal(hasCopyBtn, true);
          assert.deepEqual(browser.getAllErrors(), []);
        } finally {
          await browser.close();
        }
      },
    },
  ];

  return { tests, cleanup };
}
