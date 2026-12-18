import { NextResponse } from "next/server";
import { z } from "zod";
import {
  hasValidGeminiKey,
  runTacticalQuery,
  synthesizeBriefFromStats,
} from "@/agent/graph";
import { getDatasetMetadata } from "@/lib/db";
import { resolveCanonicalPath } from "@/lib/public-stats";
import type { AggregationResult } from "@/types/cricket";

export const maxDuration = 30;
export const preferredRegion = "sin1";

const AnalyzeRequestSchema = z.object({
  query: z
    .string()
    .trim()
    .min(3, "Please type a cricket question between 3 and 300 characters.")
    .max(300, "Please type a cricket question between 3 and 300 characters."),
});

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 30;
const ipHits = new Map<string, number[]>();

function checkRateLimit(ip: string): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const recent = (ipHits.get(ip) ?? []).filter((ts) => ts > windowStart);

  if (ipHits.size > 1000) {
    for (const [key, list] of ipHits.entries()) {
      if (list.every((ts) => ts <= windowStart)) ipHits.delete(key);
    }
  }

  if (recent.length >= RATE_LIMIT_MAX) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
    ipHits.set(ip, recent);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  recent.push(now);
  ipHits.set(ip, recent);
  return { allowed: true, remaining: Math.max(0, RATE_LIMIT_MAX - recent.length), retryAfterSec: 0 };
}

function getClientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function withNoIndexHeaders(headers?: Record<string, string>): Record<string, string> {
  return {
    "X-Robots-Tag": "noindex, nofollow",
    ...headers,
  };
}

export async function POST(request: Request) {
  const start = performance.now();
  const ip = getClientIp(request);
  const rl = checkRateLimit(ip);

  if (!rl.allowed) {
    return NextResponse.json(
      {
        ok: false,
        status: "error",
        query: "",
        error: "rate_limited",
        message: "Too many questions too quickly. Please wait a moment and try again.",
        brief: "Too many questions too quickly. Please wait a moment and try again.",
        datasetSource: "Uninitialized",
        data: null,
        queryTrace: {
          resolvedEntities: {},
          toolName: "none",
          matchFilter: {},
          latencyMs: Math.round(performance.now() - start),
          rawMetrics: null,
          steps: [],
          llmMode: "deterministic-fallback",
          fallbackReason: "rate_limited",
        },
      },
      {
        status: 429,
        headers: withNoIndexHeaders({
          "Retry-After": String(rl.retryAfterSec),
          "X-RateLimit-Limit": String(RATE_LIMIT_MAX),
          "X-RateLimit-Remaining": "0",
        }),
      }
    );
  }

  const rateHeaders = {
    "X-RateLimit-Limit": String(RATE_LIMIT_MAX),
    "X-RateLimit-Remaining": String(rl.remaining),
  };

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          ok: false,
          status: "error",
          query: "",
          error: "invalid_json",
          message: "Please send a valid cricket question as JSON.",
          brief: "Please send a valid cricket question as JSON.",
          datasetSource: "Uninitialized",
          data: null,
          queryTrace: {
            resolvedEntities: {},
            toolName: "none",
            matchFilter: {},
            latencyMs: Math.round(performance.now() - start),
            rawMetrics: null,
            steps: [],
            llmMode: "deterministic-fallback",
          },
        },
        { status: 400, headers: withNoIndexHeaders(rateHeaders) }
      );
    }

    const phase = new URL(request.url).searchParams.get("phase");

    if (phase === "summary") {
      const objSummary =
        typeof body === "object" && body !== null
          ? (body as Record<string, unknown>)
          : {};
      const qStr = typeof objSummary.query === "string" ? objSummary.query.trim() : "";
      const rawData = objSummary.data as AggregationResult | undefined;
      if (!qStr || !rawData || !rawData.summary) {
        return NextResponse.json(
          { ok: false, error: "invalid_summary_payload", message: "Missing query or stats payload." },
          { status: 400, headers: withNoIndexHeaders(rateHeaders) }
        );
      }
      const synthesized = await synthesizeBriefFromStats(qStr, rawData);
      return NextResponse.json(
        { ok: true, ...synthesized },
        { status: 200, headers: withNoIndexHeaders(rateHeaders) }
      );
    }

    const obj = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
    const rawCandidate = obj.query ?? obj.question ?? obj.q;
    const rawQuery = typeof rawCandidate === "string" ? rawCandidate : "";
    const parsed = AnalyzeRequestSchema.safeParse({ query: rawCandidate });

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          status: "error",
          query: rawQuery,
          error: "invalid_query",
          message: "Please type a cricket question between 3 and 300 characters.",
          brief: "Please type a cricket question between 3 and 300 characters.",
          datasetSource: "Uninitialized",
          data: null,
          queryTrace: {
            resolvedEntities: {},
            toolName: "none",
            matchFilter: {},
            latencyMs: Math.round(performance.now() - start),
            rawMetrics: null,
            steps: [],
            llmMode: "deterministic-fallback",
          },
        },
        { status: 400, headers: withNoIndexHeaders(rateHeaders) }
      );
    }

    const result = await runTacticalQuery(parsed.data.query, undefined, {
      skipBriefSynthesis: phase === "stats",
    });
    if (result.ok) {
      const canonicalPath = await resolveCanonicalPath(
        result.queryTrace.resolvedEntities,
        result.data
      );
      if (canonicalPath) {
        result.canonicalPath = canonicalPath;
      }
    }
    return NextResponse.json(result, {
      status: 200,
      headers: withNoIndexHeaders(rateHeaders),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected server error";
    let datasetSource: "Sample Seed Dataset" | "Cricsheet Match Data" | "Uninitialized" =
      "Uninitialized";
    try {
      const meta = await getDatasetMetadata();
      datasetSource = meta.source;
    } catch {
      // DB unavailable
    }

    return NextResponse.json(
      {
        ok: false,
        status: "error",
        query: "",
        message:
          "Unable to complete this cricket analysis right now. Please try rephrasing your question or try again shortly.",
        brief:
          "Unable to complete this cricket analysis right now. Please try rephrasing your question or try again shortly.",
        datasetSource,
        data: null,
        queryTrace: {
          resolvedEntities: {},
          toolName: "none",
          matchFilter: {},
          latencyMs: Math.round(performance.now() - start),
          rawMetrics: null,
          steps: [],
          llmMode: "deterministic-fallback",
          fallbackReason: hasValidGeminiKey() ? "server_error" : "missing_key",
        },
        error: message,
      },
      { status: 500, headers: withNoIndexHeaders(rateHeaders) }
    );
  }
}
