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

export function buildTier4Suite(): {
  tests: E2ETestCase[];
  cleanup: () => Promise<void>;
} {
  const tests: E2ETestCase[] = [
    {
      id: "T4-01",
      tier: 4,
      feature: "CROSS",
      name: "Analyst scouting workflow: Babar Azam vs left-arm pace drilldown & spin comparison",
      run: async (ctx) => {
        const health = await getHealth(ctx.baseUrl);
        assert.equal(health.status, 200);
        assert.equal(health.body.datasetSource, "Sample Seed Dataset");

        const overallLeftPace = await postAnalyze(ctx.baseUrl, {
          query: "How does Babar Azam perform against left-arm pace?",
        });
        assert.equal(overallLeftPace.status, 200);
        assert.equal(overallLeftPace.body.data?.summary.runs, 78);
        assert.equal(overallLeftPace.body.data?.summary.ballsFaced, 49);
        assert.equal(overallLeftPace.body.data?.isSmallSample, false);
        assert.equal(overallLeftPace.body.data?.phaseBreakdown.length, 3);

        const powerplayLeftPace = await postAnalyze(ctx.baseUrl, {
          query: "How does Babar Azam perform against left-arm pace in powerplay?",
        });
        assert.equal(powerplayLeftPace.status, 200);
        assert.equal(powerplayLeftPace.body.data?.summary.runs, 37);
        assert.equal(powerplayLeftPace.body.data?.summary.ballsFaced, 31);

        const vsRightSpin = await postAnalyze(ctx.baseUrl, {
          query: "How does Babar Azam perform against right-arm spin?",
        });
        assert.equal(vsRightSpin.status, 200);
        assert.equal(vsRightSpin.body.data?.summary.runs, 11);
        assert.equal(vsRightSpin.body.data?.summary.dismissals, 1);
        assert.equal(vsRightSpin.body.data?.summary.bowlerWickets, 0);
      },
    },
    {
      id: "T4-02",
      tier: 4,
      feature: "CROSS",
      name: "Matchup scouting workflow: Virat Kohli vs Mitchell Starc & Shaheen Shah Afridi in T20s",
      run: async (ctx) => {
        const vsStarc = await postAnalyze(ctx.baseUrl, {
          query: "Virat Kohli vs Mitchell Starc in T20s",
        });
        assert.equal(vsStarc.status, 200);
        assert.equal(vsStarc.body.data?.summary.runs, 40);
        assert.equal(vsStarc.body.data?.summary.ballsFaced, 18);
        assert.equal(vsStarc.body.data?.summary.battingStrikeRate, 222.22);
        assert.equal(vsStarc.body.data?.isSmallSample, true);
        assertValidFourSteps(vsStarc.body);

        const vsShaheen = await postAnalyze(ctx.baseUrl, {
          query: "Virat Kohli vs Shaheen Shah Afridi in T20s",
        });
        assert.equal(vsShaheen.status, 200);
        assert.equal(vsShaheen.body.data?.summary.runs, 29);
        assert.equal(vsShaheen.body.data?.summary.ballsFaced, 12);
        assert.equal(vsShaheen.body.data?.summary.dismissals, 0);
        assert.equal(vsShaheen.body.data?.summary.battingAverage, null);
        assert.match(vsShaheen.body.brief, /29/);
      },
    },
    {
      id: "T4-03",
      tier: 4,
      feature: "CROSS",
      name: "Bowling evaluation workflow: Jasprit Bumrah overall (>=30 balls) vs death overs (<30 balls)",
      run: async (ctx) => {
        const overall = await postAnalyze(ctx.baseUrl, {
          query: "Jasprit Bumrah bowling economy and wickets",
        });
        assert.equal(overall.status, 200);
        assert.equal(overall.body.data?.mode, "bowler_profile");
        assert.equal(overall.body.data?.summary.legalBowlerBalls, 30);
        assert.equal(overall.body.data?.summary.overs, "5.0");
        assert.equal(overall.body.data?.summary.runs, 17);
        assert.equal(overall.body.data?.summary.bowlerWickets, 4);
        assert.equal(overall.body.data?.isSmallSample, false);

        const death = await postAnalyze(ctx.baseUrl, {
          query: "Jasprit Bumrah economy and wickets in the death overs",
        });
        assert.equal(death.status, 200);
        assert.equal(death.body.data?.summary.legalBowlerBalls, 24);
        assert.equal(death.body.data?.summary.overs, "4.0");
        assert.equal(death.body.data?.summary.runs, 16);
        assert.equal(death.body.data?.summary.bowlerWickets, 3);
        assert.equal(death.body.data?.summary.bowlingEconomy, 4);
        assert.equal(death.body.data?.summary.dotBallPct, 58.33);
        assert.equal(death.body.data?.isSmallSample, true);
      },
    },
    {
      id: "T4-04",
      tier: 4,
      feature: "CROSS",
      name: "Phase-specific tactical evaluation: Rohit Sharma vs spin overall vs powerplay",
      run: async (ctx) => {
        const overallSpin = await postAnalyze(ctx.baseUrl, {
          query: "How does Rohit Sharma score against spin?",
        });
        assert.equal(overallSpin.status, 200);
        assert.equal(overallSpin.body.data?.summary.runs, 68);
        assert.equal(overallSpin.body.data?.summary.ballsFaced, 24);
        assert.equal(overallSpin.body.data?.summary.dismissals, 2);

        const ppSpin = await postAnalyze(ctx.baseUrl, {
          query: "How does Rohit Sharma score against spin in the powerplay?",
        });
        assert.equal(ppSpin.status, 200);
        assert.equal(ppSpin.body.data?.summary.runs, 44);
        assert.equal(ppSpin.body.data?.summary.ballsFaced, 12);
        assert.equal(ppSpin.body.data?.summary.dismissals, 0);
        assert.equal(ppSpin.body.data?.summary.battingAverage, null);
        assert.equal(ppSpin.body.data?.summary.battingStrikeRate, 366.67);
      },
    },
    {
      id: "T4-05",
      tier: 4,
      feature: "CROSS",
      name: "End-to-end interactive browser session: preset -> custom alias -> guardrail -> bowler trace",
      run: async (ctx) => {
        const browser = await HeadlessBrowserSession.launch(ctx.browserPath);
        try {
          await browser.navigate(ctx.baseUrl);
          await browser.waitFor(`document.body.innerText.includes("175 balls")`);

          // Step 1: Preset batter query
          await browser.clickButtonContaining("How does Babar Azam perform against left-arm pace?");
          await browser.waitFor(`document.body.innerText.includes("51 deliveries matched")`);

          // Step 2: Custom lowercase alias query
          await browser.setControlledInput(
            'input[type="text"]',
            "how does sky perform in middle overs?"
          );
          await browser.clickButtonContaining("Run Query");
          await browser.waitFor(
            `document.body.innerText.includes("Suryakumar Yadav") && document.body.innerText.includes("12 deliveries matched")`
          );

          // Step 3: Out-of-scope guardrail submission hides dashboard
          await browser.setControlledInput(
            'input[type="text"]',
            "What is the weather forecast tomorrow?"
          );
          await browser.clickButtonContaining("Run Query");
          await browser.waitFor(`document.body.innerText.includes("only answers cricket tactical")`);
          const chartVisibleAfterGuardrail = await browser.evaluate<boolean>(
            `document.body.innerText.includes("Phase Breakdown")`
          );
          assert.equal(chartVisibleAfterGuardrail, false);

          // Step 4: Bowler preset + trace drawer inspection
          await browser.clickButtonContaining("Jasprit Bumrah economy and wickets in the death overs");
          await browser.waitFor(
            `document.body.innerText.includes("Economy Rate") && document.querySelectorAll("svg.recharts-surface").length > 0`
          );
          await browser.clickButtonContaining("Audit Query Trace");
          await browser.waitFor(`document.querySelectorAll("pre").length === 1`);
          const traceContent = await browser.evaluate<string>(
            `document.querySelector("pre")?.innerText ?? ""`
          );
          assert.match(traceContent, /get_bowler_tactical_profile/);
          assert.match(traceContent, /"Jasprit Bumrah"/);

          assert.deepEqual(browser.getAllErrors(), []);
        } finally {
          await browser.close();
        }
      },
    },
    {
      id: "T4-06",
      tier: 4,
      feature: "CROSS",
      name: "End-to-end Cricsheet ingestion to live UI verification with Cricsheet Match Data badge",
      run: async (ctx) => {
        const tmp = createTempWorkspace("tse-t4-06-");
        let server: ServerHandle | null = null;
        const browser = await HeadlessBrowserSession.launch(ctx.browserPath);
        try {
          writeCricsheetFixtureWorkspace({
            projectRoot: ctx.projectRoot,
            targetDir: tmp.dir,
            matches: [{ filename: "cricsheet-live.json", content: createCricketRulesMatchJson() }],
          });
          const cli = await runIngestCli({
            args: [],
            dbPath: tmp.dbPath,
            cwd: tmp.dir,
            projectRoot: ctx.projectRoot,
          });
          assert.equal(cli.exitCode, 0, cli.stderr);

          server = await startNextServer({ projectRoot: ctx.projectRoot, dbPath: tmp.dbPath });
          await browser.navigate(server.baseUrl);
          await browser.waitFor(
            `document.body.innerText.includes("Dataset: Cricsheet Match Data") && document.body.innerText.includes("15 balls")`
          );

          await browser.setControlledInput(
            'input[type="text"]',
            "How does Aarav Striker perform against right-arm pace?"
          );
          await browser.clickButtonContaining("Run Query");
          await browser.waitFor(
            `document.body.innerText.includes("15 deliveries matched") && document.querySelectorAll("svg.recharts-surface").length > 0`
          );
          const bodyText = await browser.getBodyText();
          assert.match(bodyText, /22/);
          assert.match(bodyText, /7 dismissals/);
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
