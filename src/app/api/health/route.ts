import { functionBaseUrl } from "@neon/env";
import { NextResponse } from "next/server";
import { getDatasetMetadata, getDb, getDbConfig, pingDb } from "@/lib/db";
import type { HealthResponse, NeonFunctionStatus } from "@/types/cricket";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

async function checkNeonFunction(): Promise<NeonFunctionStatus | undefined> {
  if (!process.env.NEON_BRANCH_ID || !process.env.NEON_FUNCTION_HOST_SUFFIX) {
    return undefined;
  }

  let url = "";
  const startedAt = Date.now();
  try {
    url = functionBaseUrl("hello");
    const res = await fetch(url, {
      method: "GET",
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
    const body = (await res.json().catch(() => null)) as {
      ok?: boolean;
      branch?: string | null;
      dataset?: { deliveryCount?: number };
      error?: string;
    } | null;

    const ok = res.ok && Boolean(body?.ok);
    return {
      ok,
      status: ok ? "connected" : "unavailable",
      url,
      branch: body?.branch ?? process.env.NEON_BRANCH ?? null,
      latencyMs: Date.now() - startedAt,
      deliveryCount: body?.dataset?.deliveryCount,
      ...(ok ? {} : { error: body?.error ?? `HTTP ${res.status}` }),
    };
  } catch (err) {
    return {
      ok: false,
      status: "unavailable",
      url,
      branch: process.env.NEON_BRANCH ?? null,
      latencyMs: Date.now() - startedAt,
      error: err instanceof Error ? err.message : "Failed to reach Neon Function",
    };
  }
}

export async function GET() {
  const { dbName } = getDbConfig();
  try {
    const db = await getDb();
    const alive = await pingDb(db);
    if (!alive) {
      throw new Error("PostgreSQL database ping failed");
    }
    const [meta, neonFunction] = await Promise.all([
      getDatasetMetadata(db, true),
      checkNeonFunction(),
    ]);

    const payload: HealthResponse = {
      ok: true,
      status: "connected",
      dbName,
      deliveryCount: meta.deliveryCount,
      matchCount: meta.matchCount,
      datasetSource: meta.source,
      formats: meta.formats,
      ingestedAt: meta.ingestedAt,
      ...(neonFunction ? { neonFunction } : {}),
    };

    return NextResponse.json(payload, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Database connection failed";
    const payload: HealthResponse = {
      ok: false,
      status: "disconnected",
      dbName,
      deliveryCount: 0,
      matchCount: 0,
      datasetSource: "Uninitialized",
      formats: [],
      ingestedAt: null,
      error: message,
    };

    return NextResponse.json(payload, { status: 503 });
  }
}
