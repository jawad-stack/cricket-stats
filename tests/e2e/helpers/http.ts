import assert from "node:assert/strict";
import type { AnalyzeResponse, HealthResponse } from "../types";
import { getInProcessTarget, SkippedTestError } from "./env";

export interface HttpJsonResult<T> {
  status: number;
  headers: Headers;
  body: T;
  rawText: string;
}

let activeEnvSignature: string | null = null;
let envSwitchQueue: Promise<void> = Promise.resolve();

async function withInProcessEnv<T>(
  baseUrl: string,
  fn: () => Promise<T>
): Promise<T> {
  const target = getInProcessTarget(baseUrl);
  const desiredSig = `${target?.dbPath ?? ""}||${target?.googleApiKey ?? ""}`;

  if (activeEnvSignature !== desiredSig) {
    const prev = envSwitchQueue;
    let release!: () => void;
    envSwitchQueue = new Promise<void>((res) => {
      release = res;
    });
    await prev;
    try {
      if (activeEnvSignature !== desiredSig) {
        if (target?.dbPath !== undefined) {
          process.env.SQLITE_DB_PATH = target.dbPath;
        } else {
          delete process.env.SQLITE_DB_PATH;
        }
        if (target?.googleApiKey !== undefined) {
          process.env.GOOGLE_API_KEY = target.googleApiKey;
        } else {
          delete process.env.GOOGLE_API_KEY;
        }
        const { closeDb } = await import("../../../src/lib/db");
        const { invalidatePlayerCache } = await import("../../../src/lib/players");
        await closeDb();
        invalidatePlayerCache();
        activeEnvSignature = desiredSig;
      }
    } finally {
      release();
    }
  }

  return fn();
}

export async function getHealth(baseUrl: string): Promise<HttpJsonResult<HealthResponse>> {
  if (baseUrl.startsWith("in-process://")) {
    return withInProcessEnv(baseUrl, async () => {
      const { GET } = await import("../../../src/app/api/health/route");
      const res = await GET();
      const rawText = await res.text();
      const body = JSON.parse(rawText) as HealthResponse;
      return { status: res.status, headers: res.headers, body, rawText };
    });
  }

  const res = await fetch(`${baseUrl}/api/health`, {
    method: "GET",
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
  });
  const rawText = await res.text();
  const body = JSON.parse(rawText) as HealthResponse;
  return { status: res.status, headers: res.headers, body, rawText };
}

export async function postAnalyze(
  baseUrl: string,
  payload: unknown
): Promise<HttpJsonResult<AnalyzeResponse>> {
  if (baseUrl.startsWith("in-process://")) {
    return withInProcessEnv(baseUrl, async () => {
      const { POST } = await import("../../../src/app/api/analyze/route");
      const req = new Request("http://in-process/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });
      const res = await POST(req);
      const rawText = await res.text();
      const body = JSON.parse(rawText) as AnalyzeResponse;
      return { status: res.status, headers: res.headers, body, rawText };
    });
  }

  const res = await fetch(`${baseUrl}/api/analyze`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30_000),
  });
  const rawText = await res.text();
  const body = JSON.parse(rawText) as AnalyzeResponse;
  return { status: res.status, headers: res.headers, body, rawText };
}

export async function postAnalyzeRaw(
  baseUrl: string,
  rawBody: string,
  contentType = "application/json"
): Promise<{ status: number; rawText: string; json: AnalyzeResponse | null }> {
  if (baseUrl.startsWith("in-process://")) {
    return withInProcessEnv(baseUrl, async () => {
      const { POST } = await import("../../../src/app/api/analyze/route");
      const req = new Request("http://in-process/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": contentType,
          Accept: "application/json",
        },
        body: rawBody,
      });
      const res = await POST(req);
      const rawText = await res.text();
      let json: AnalyzeResponse | null = null;
      try {
        json = JSON.parse(rawText) as AnalyzeResponse;
      } catch {
        json = null;
      }
      return { status: res.status, rawText, json };
    });
  }

  const res = await fetch(`${baseUrl}/api/analyze`, {
    method: "POST",
    headers: {
      "Content-Type": contentType,
      Accept: "application/json",
    },
    body: rawBody,
    signal: AbortSignal.timeout(15_000),
  });
  const rawText = await res.text();
  let json: AnalyzeResponse | null = null;
  try {
    json = JSON.parse(rawText) as AnalyzeResponse;
  } catch {
    json = null;
  }
  return { status: res.status, rawText, json };
}

export async function fetchHtmlPage(
  baseUrl: string,
  pathname = "/"
): Promise<{ status: number; html: string; contentType: string | null }> {
  if (baseUrl.startsWith("in-process://")) {
    throw new SkippedTestError("sandbox blocks TCP loopback for CDP");
  }

  const res = await fetch(`${baseUrl}${pathname}`, {
    method: "GET",
    signal: AbortSignal.timeout(15_000),
  });
  const html = await res.text();
  return {
    status: res.status,
    html,
    contentType: res.headers.get("content-type"),
  };
}

export function assertValidFourSteps(res: AnalyzeResponse): void {
  const steps = res.queryTrace.steps;
  assert.equal(steps.length, 4, `Expected 4 trace steps, got ${steps.length}`);
  assert.deepEqual(
    steps.map((s) => s.stage),
    ["classify_intent", "resolve_entities", "execute_aggregation", "synthesize_brief"],
    "Trace steps must appear in canonical pipeline stage order"
  );
  for (const step of steps) {
    assert.ok(step.label.length > 0, `Step ${step.stage} label must be non-empty`);
    assert.ok(
      step.status === "completed" || step.status === "skipped" || step.status === "failed",
      `Unexpected step status ${step.status}`
    );
    assert.ok(
      typeof step.latencyMs === "number" && step.latencyMs >= 0,
      `Step ${step.stage} latencyMs must be >= 0`
    );
    assert.ok(step.detail.length > 0, `Step ${step.stage} detail must be non-empty`);
  }
}
