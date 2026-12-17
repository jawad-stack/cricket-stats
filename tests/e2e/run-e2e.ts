import fs from "node:fs";
import path from "node:path";
import {
  findBrowserBinary,
  getProjectRoot,
  hasNextBuild,
  registerInProcessTarget,
  setTransportMode,
  SkippedTestError,
  startNextServer,
  type ServerHandle,
} from "./helpers/env";
import { getHealth } from "./helpers/http";
import { buildTier1Suite } from "./suites/tier1-features";
import { buildTier2Suite } from "./suites/tier2-boundary";
import { buildTier3Suite } from "./suites/tier3-pairwise";
import { buildTier4Suite } from "./suites/tier4-scenarios";
import type {
  E2ETestCase,
  TestContext,
  TestResultRecord,
  TierNumber,
  TransportMode,
} from "./types";

interface CliArgs {
  tier: "1" | "2" | "3" | "4" | "all";
  baseUrl?: string;
  filter?: string;
  jsonReport?: string;
  transport: TransportMode;
}

function parseArgs(argv: string[]): CliArgs {
  const parsed: CliArgs = { tier: "all", transport: "http" };
  for (const arg of argv) {
    if (arg.startsWith("--tier=")) {
      const val = arg.slice("--tier=".length);
      if (val === "1" || val === "2" || val === "3" || val === "4" || val === "all") {
        parsed.tier = val;
      } else {
        throw new Error(`Invalid --tier value "${val}". Expected 1|2|3|4|all.`);
      }
    } else if (arg.startsWith("--transport=")) {
      const val = arg.slice("--transport=".length);
      if (val === "http" || val === "in-process") {
        parsed.transport = val;
      } else {
        throw new Error(`Invalid --transport value "${val}". Expected http|in-process.`);
      }
    } else if (arg.startsWith("--base-url=")) {
      parsed.baseUrl = arg.slice("--base-url=".length).replace(/\/+$/, "");
    } else if (arg.startsWith("--filter=")) {
      parsed.filter = arg.slice("--filter=".length).toLowerCase();
    } else if (arg.startsWith("--json-report=")) {
      parsed.jsonReport = arg.slice("--json-report=".length);
    } else if (arg === "--help" || arg === "-h") {
      console.log(
        [
          "Usage: tsx tests/e2e/run-e2e.ts [options]",
          "  --tier=1|2|3|4|all           Select test tier (default: all)",
          "  --transport=http|in-process  Transport mode (default: http)",
          "  --base-url=<url>             Target running Next.js server (auto-starts next start if omitted)",
          "  --filter=<text>              Run only tests whose ID or name matches substring",
          "  --json-report=<path>         Write machine-readable JSON summary",
        ].join("\n")
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return parsed;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const projectRoot = getProjectRoot();
  const canLaunchServer = hasNextBuild(projectRoot);
  const browserPath = findBrowserBinary();
  setTransportMode(args.transport);

  let ownedServer: ServerHandle | null = null;
  const cleanups: Array<() => Promise<void>> = [];

  try {
    let baseUrl = args.baseUrl;
    if (args.transport === "in-process") {
      const primaryDbPath =
        process.env.SQLITE_DB_PATH?.trim() ||
        path.join(projectRoot, "data", "tactical-stats.db");
      baseUrl = "in-process://primary";
      registerInProcessTarget(baseUrl, { dbPath: primaryDbPath });
      console.log(
        `[e2e] Using in-process transport against primary DB: ${primaryDbPath} (CDP browser tests will be skipped)`
      );
    } else if (!baseUrl) {
      if (!canLaunchServer) {
        throw new Error(
          `Neither --base-url was provided nor .next/BUILD_ID exists in ${projectRoot}. Run "npm.cmd run build" first.`
        );
      }
      console.log("[e2e] No --base-url specified; auto-launching `next start` on ephemeral port...");
      ownedServer = await startNextServer({ projectRoot });
      baseUrl = ownedServer.baseUrl;
      console.log(`[e2e] Ephemeral Next.js server listening at ${baseUrl}`);
    } else {
      console.log(`[e2e] Targeting existing server at ${baseUrl}`);
    }

    const preflight = await getHealth(baseUrl);
    if (preflight.status !== 200 || preflight.body.status !== "connected") {
      throw new Error(
        `Preflight GET ${baseUrl}/api/health failed (status=${preflight.status}): ${preflight.rawText}`
      );
    }
    console.log(
      `[e2e] Preflight OK: source="${preflight.body.datasetSource}", deliveries=${preflight.body.deliveryCount}, matches=${preflight.body.matchCount}, transport=${args.transport}, browser=${browserPath ?? "NOT FOUND"}`
    );

    const ctx: TestContext = {
      baseUrl,
      projectRoot,
      canLaunchServer,
      browserPath,
      transport: args.transport,
    };

    const selectedTiers = new Set<TierNumber>(
      args.tier === "all" ? [1, 2, 3, 4] : [Number(args.tier) as TierNumber]
    );

    const allCases: E2ETestCase[] = [];
    if (selectedTiers.has(1)) {
      const s1 = buildTier1Suite();
      cleanups.push(s1.cleanup);
      allCases.push(...s1.tests);
    }
    if (selectedTiers.has(2)) {
      const s2 = buildTier2Suite();
      cleanups.push(s2.cleanup);
      allCases.push(...s2.tests);
    }
    if (selectedTiers.has(3)) {
      const s3 = buildTier3Suite();
      cleanups.push(s3.cleanup);
      allCases.push(...s3.tests);
    }
    if (selectedTiers.has(4)) {
      const s4 = buildTier4Suite();
      cleanups.push(s4.cleanup);
      allCases.push(...s4.tests);
    }

    const casesToRun = args.filter
      ? allCases.filter(
          (tc) =>
            tc.id.toLowerCase().includes(args.filter!) ||
            tc.name.toLowerCase().includes(args.filter!)
        )
      : allCases;

    console.log(`[e2e] Running ${casesToRun.length} opaque-box E2E tests (tier=${args.tier}, transport=${args.transport})...\n`);

    const results: TestResultRecord[] = [];
    for (const tc of casesToRun) {
      const t0 = performance.now();
      try {
        await tc.run(ctx);
        const durationMs = Math.round(performance.now() - t0);
        results.push({
          id: tc.id,
          tier: tc.tier,
          feature: tc.feature,
          name: tc.name,
          passed: true,
          durationMs,
        });
        console.log(`  PASS  [${tc.id}] (${tc.feature}) ${tc.name} (${durationMs}ms)`);
      } catch (err) {
        const durationMs = Math.round(performance.now() - t0);
        if (err instanceof SkippedTestError) {
          results.push({
            id: tc.id,
            tier: tc.tier,
            feature: tc.feature,
            name: tc.name,
            passed: false,
            skipped: true,
            skipReason: err.message,
            durationMs,
          });
          console.log(`  SKIP  [${tc.id}] (${tc.feature}) ${tc.name} [SKIPPED: ${err.message}]`);
        } else {
          const message = err instanceof Error ? err.stack ?? err.message : String(err);
          results.push({
            id: tc.id,
            tier: tc.tier,
            feature: tc.feature,
            name: tc.name,
            passed: false,
            durationMs,
            error: message,
          });
          console.error(`  FAIL  [${tc.id}] (${tc.feature}) ${tc.name} (${durationMs}ms)\n    ${message}\n`);
        }
      }
    }

    const passedCount = results.filter((r) => r.passed).length;
    const skippedCount = results.filter((r) => r.skipped).length;
    const failedCount = results.length - passedCount - skippedCount;

    console.log("\n=== E2E Summary by Tier ===");
    for (const tierNum of [1, 2, 3, 4] as const) {
      const tierRows = results.filter((r) => r.tier === tierNum);
      if (tierRows.length === 0) continue;
      const tierPass = tierRows.filter((r) => r.passed).length;
      const tierSkip = tierRows.filter((r) => r.skipped).length;
      const tierFail = tierRows.length - tierPass - tierSkip;
      const skipText = tierSkip > 0 ? `, ${tierSkip} skipped` : "";
      const failText = tierFail > 0 ? `, ${tierFail} failed` : "";
      console.log(`  Tier ${tierNum}: ${tierPass}/${tierRows.length} passed${skipText}${failText}`);
    }

    console.log(
      `\nTotal: ${passedCount}/${results.length} passed, ${skippedCount} skipped, ${failedCount} failed.`
    );

    if (args.jsonReport) {
      const reportPath = path.resolve(args.jsonReport);
      fs.mkdirSync(path.dirname(reportPath), { recursive: true });
      fs.writeFileSync(
        reportPath,
        JSON.stringify(
          {
            timestamp: new Date().toISOString(),
            tier: args.tier,
            transport: args.transport,
            baseUrl,
            total: results.length,
            passed: passedCount,
            skipped: skippedCount,
            failed: failedCount,
            results,
          },
          null,
          2
        ),
        "utf-8"
      );
      console.log(`[e2e] Wrote JSON report to ${reportPath}`);
    }

    if (failedCount > 0) {
      process.exitCode = 1;
    }
  } finally {
    for (const fn of cleanups) {
      await fn().catch(() => undefined);
    }
    if (ownedServer) {
      await ownedServer.stop();
    }
    if (args.transport === "in-process") {
      const { closeDb } = await import("../../src/lib/db");
      await closeDb().catch(() => undefined);
    }
  }
}

main().catch((err) => {
  console.error("[e2e] Runner fatal error:", err);
  process.exit(1);
});
