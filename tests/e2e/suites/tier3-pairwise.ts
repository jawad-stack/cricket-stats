import assert from "node:assert/strict";
import {
  createTempWorkspace,
  runIngestCli,
  startNextServer,
  type ServerHandle,
} from "../helpers/env";
import { HeadlessBrowserSession } from "../helpers/cdp";
import {
  createCricketRulesMatchJson,
  writeCricsheetFixtureWorkspace,
} from "../helpers/fixtures";
import { assertValidFourSteps, getHealth, postAnalyze } from "../helpers/http";
import type { E2ETestCase } from "../types";

export function buildTier3Suite(): {
  tests: E2ETestCase[];
  cleanup: () => Promise<void>;
} {
  const tests: E2ETestCase[] = [
    {
      id: "T3-01",
      tier: 3,
      feature: "CROSS",
      name: "F5+F4+F6: Alias 'king babar' + left-arm pace + powerplay phase aggregation",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "How does king babar perform against left-arm pace in powerplay?",
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.status, "success");
        assert.equal(res.body.queryTrace.resolvedEntities.batter, "Babar Azam");
        assert.deepEqual(res.body.queryTrace.matchFilter, {
          batter: "Babar Azam",
          bowler_arm: "left",
          bowler_style: "pace",
          phase: "powerplay",
        });
        assert.equal(res.body.data?.summary.runs, 37);
        assert.equal(res.body.data?.summary.ballsFaced, 31);
        assert.equal(res.body.data?.summary.dismissals, 3);
        assert.equal(res.body.data?.isSmallSample, false);
        assertValidFourSteps(res.body);
      },
    },
    {
      id: "T3-02",
      tier: 3,
      feature: "CROSS",
      name: "F5+F4+F3: Initial+surname matchup + T20 format + wides exclusion + small sample",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "V Kohli vs M Starc in T20s",
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.status, "success");
        assert.deepEqual(res.body.queryTrace.matchFilter, {
          batter: "Virat Kohli",
          bowler: "Mitchell Starc",
          format: "T20",
        });
        assert.equal(res.body.data?.summary.runs, 40);
        assert.equal(res.body.data?.summary.ballsFaced, 18);
        assert.equal(res.body.data?.summary.wides, 1);
        assert.equal(res.body.data?.isSmallSample, true);
      },
    },
    {
      id: "T3-03",
      tier: 3,
      feature: "CROSS",
      name: "F3+F4+F7: Bowler death-overs profile excludes run-out from wickets & matches rawMetrics",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "Jasprit Bumrah economy and wickets in the death overs",
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.queryTrace.toolName, "get_bowler_tactical_profile");
        assert.equal(res.body.data?.summary.dismissals, 4);
        assert.equal(res.body.data?.summary.bowlerWickets, 3);
        assert.equal(res.body.data?.summary.overs, "4.0");
        assert.equal(res.body.data?.summary.bowlingEconomy, 4);
        assert.deepEqual(res.body.queryTrace.rawMetrics, res.body.data);
      },
    },
    {
      id: "T3-04",
      tier: 3,
      feature: "CROSS",
      name: "F2+F1+F7: Cricsheet CLI ingestion -> isolated server health & analyze provenance",
      run: async (ctx) => {
        const tmp = createTempWorkspace("tse-t3-04-");
        let server: ServerHandle | null = null;
        try {
          writeCricsheetFixtureWorkspace({
            projectRoot: ctx.projectRoot,
            targetDir: tmp.dir,
            matches: [{ filename: "cricsheet-01.json", content: createCricketRulesMatchJson() }],
          });
          const cli = await runIngestCli({
            args: [],
            dbPath: tmp.dbPath,
            cwd: tmp.dir,
            projectRoot: ctx.projectRoot,
          });
          assert.equal(cli.exitCode, 0, cli.stderr);

          server = await startNextServer({ projectRoot: ctx.projectRoot, dbPath: tmp.dbPath });
          const health = await getHealth(server.baseUrl);
          assert.equal(health.status, 200);
          assert.equal(health.body.datasetSource, "Cricsheet Match Data");
          assert.deepEqual(health.body.formats, ["T20"]);

          const analyze = await postAnalyze(server.baseUrl, {
            query: "Aarav Striker vs JJ Bumrah in T20",
          });
          assert.equal(analyze.status, 200);
          assert.equal(analyze.body.datasetSource, "Cricsheet Match Data");
          assert.equal(analyze.body.data?.summary.runs, 22);
        } finally {
          if (server) await server.stop();
          tmp.cleanup();
        }
      },
    },
    {
      id: "T3-05",
      tier: 3,
      feature: "CROSS",
      name: "F5+F6+F7: Fuzzy player name + ODI format + null battingAverage deterministic brief",
      run: async (ctx) => {
        const res = await postAnalyze(ctx.baseUrl, {
          query: "How does Babr Azam perform in ODI?",
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.status, "success");
        assert.equal(res.body.queryTrace.resolvedEntities.batter, "Babar Azam");
        assert.equal(res.body.queryTrace.matchFilter.format, "ODI");
        assert.equal(res.body.data?.summary.battingAverage, null);
        assert.match(res.body.brief, /not out/i);
      },
    },
    {
      id: "T3-06",
      tier: 3,
      feature: "CROSS",
      name: "F8+F6+F7: UI preset chip -> 4-step stepper -> Recharts SVG -> trace drawer JSON",
      run: async (ctx) => {
        const browser = await HeadlessBrowserSession.launch(ctx.browserPath);
        try {
          await browser.navigate(ctx.baseUrl);
          await browser.clickButtonContaining("Virat Kohli vs Mitchell Starc in T20s");
          await browser.waitFor(
            `document.body.innerText.includes("Small Sample Warning") && document.querySelectorAll("svg.recharts-surface").length > 0`
          );
          await browser.clickButtonContaining("Audit Query Trace");
          await browser.waitFor(`document.querySelectorAll("pre").length === 1`);

          const traceJson = JSON.parse(
            await browser.evaluate<string>(`document.querySelector("pre")?.innerText ?? "{}"`)
          ) as { toolName: string; matchFilter: Record<string, unknown> };

          assert.equal(traceJson.toolName, "get_matchup_stats");
          assert.deepEqual(traceJson.matchFilter, {
            batter: "Virat Kohli",
            bowler: "Mitchell Starc",
            format: "T20",
          });
          assert.deepEqual(browser.getAllErrors(), []);
        } finally {
          await browser.close();
        }
      },
    },
    {
      id: "T3-07",
      tier: 3,
      feature: "CROSS",
      name: "F8+F6+F5: UI custom unknown-player submission shows guardrail brief + trace & hides chart",
      run: async (ctx) => {
        const browser = await HeadlessBrowserSession.launch(ctx.browserPath);
        try {
          await browser.navigate(ctx.baseUrl);
          await browser.setControlledInput(
            'input[type="text"]',
            "How does Sachin Tendulkar perform against spin?"
          );
          await browser.clickButtonContaining("Run Query");
          await browser.waitFor(
            `document.body.innerText.includes("Sachin Tendulkar") && document.body.innerText.includes("Audit Query Trace")`
          );
          const hasChart = await browser.evaluate<boolean>(
            `document.querySelectorAll("svg.recharts-surface").length > 0`
          );
          assert.equal(hasChart, false);
          assert.deepEqual(browser.getAllErrors(), []);
        } finally {
          await browser.close();
        }
      },
    },
    {
      id: "T3-08",
      tier: 3,
      feature: "CROSS",
      name: "F8+F4+F3: UI bowler profile shows bowling KPIs, run-out exclusion text, and <30 warning",
      run: async (ctx) => {
        const browser = await HeadlessBrowserSession.launch(ctx.browserPath);
        try {
          await browser.navigate(ctx.baseUrl);
          await browser.clickButtonContaining("Jasprit Bumrah economy and wickets in the death overs");
          await browser.waitFor(
            `document.body.innerText.includes("Run-outs excluded") && document.body.innerText.includes("Small Sample Warning (24 balls < 30)")`
          );
          const text = await browser.getBodyText();
          assert.match(text, /4\.00/);
          assert.match(text, /4\.0 overs \(24 legal balls\)/);
          assert.deepEqual(browser.getAllErrors(), []);
        } finally {
          await browser.close();
        }
      },
    },
    {
      id: "T3-09",
      tier: 3,
      feature: "CROSS",
      name: "F2+F3+F4: Cricsheet ingestion + 6 non-bowler dismissals + non_boundary -> exact middle-over stats",
      run: async (ctx) => {
        const tmp = createTempWorkspace("tse-t3-09-");
        let server: ServerHandle | null = null;
        try {
          writeCricsheetFixtureWorkspace({
            projectRoot: ctx.projectRoot,
            targetDir: tmp.dir,
            matches: [{ filename: "cricsheet-02.json", content: createCricketRulesMatchJson() }],
          });
          const cli = await runIngestCli({
            args: [],
            dbPath: tmp.dbPath,
            cwd: tmp.dir,
            projectRoot: ctx.projectRoot,
          });
          assert.equal(cli.exitCode, 0, cli.stderr);

          server = await startNextServer({ projectRoot: ctx.projectRoot, dbPath: tmp.dbPath });
          const res = await postAnalyze(server.baseUrl, {
            query: "How does Aarav Striker perform in middle overs?",
          });
          assert.equal(res.status, 200);
          const s = res.body.data?.summary;
          assert.ok(s);
          assert.equal(s.runs, 1);
          assert.equal(s.ballsFaced, 6);
          assert.equal(s.dismissals, 6, "All 6 non-bowler dismissal kinds must count for batter");
          assert.equal(s.bowlerWickets, 0, "Zero bowler wickets in middle-over non-bowler dismissals");
        } finally {
          if (server) await server.stop();
          tmp.cleanup();
        }
      },
    },
    {
      id: "T3-10",
      tier: 3,
      feature: "CROSS",
      name: "F1+F7+F8: Uninitialized DB reflects Dataset: Uninitialized and 0 balls in live UI",
      run: async (ctx) => {
        const tmp = createTempWorkspace("tse-t3-10-");
        let server: ServerHandle | null = null;
        const browser = await HeadlessBrowserSession.launch(ctx.browserPath);
        try {
          server = await startNextServer({ projectRoot: ctx.projectRoot, dbPath: tmp.dbPath });
          await browser.navigate(server.baseUrl);
          await browser.waitFor(
            `document.body.innerText.includes("Dataset: Uninitialized") && document.body.innerText.includes("0 balls")`
          );
          const text = await browser.getBodyText();
          assert.match(text, /Dataset:\s*Uninitialized/);
          assert.match(text, /0 balls/);
          assert.deepEqual(browser.getAllErrors(), []);
        } finally {
          await browser.close();
          if (server) await server.stop();
          tmp.cleanup();
        }
      },
    },
  ];

  return {
    tests,
    cleanup: async () => undefined,
  };
}
