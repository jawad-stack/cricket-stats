import { NextResponse } from "next/server";
import { hasValidGeminiKey } from "@/agent/graph";
import { getDatasetMetadata, getDb, getDbConfig } from "@/lib/db";
import type { HealthResponse } from "@/types/cricket";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

const HEALTH_TIMEOUT_MS = 2000;

async function quickPing(db: Awaited<ReturnType<typeof getDb>>): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      db.query("SELECT 1"),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error("DB health ping timeout")), HEALTH_TIMEOUT_MS);
      }),
    ]);
    return true;
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function GET() {
  const { dbName } = getDbConfig();
  const headers = {
    "Cache-Control": "public, max-age=30, s-maxage=30",
    "X-Robots-Tag": "noindex, nofollow",
  };

  try {
    const db = await getDb();
    const alive = await quickPing(db);
    if (!alive) {
      throw new Error("PostgreSQL health check failed or timed out");
    }
    const meta = await getDatasetMetadata(db, false);

    const payload: HealthResponse = {
      ok: true,
      status: "connected",
      dbName,
      deliveryCount: meta.deliveryCount,
      matchCount: meta.matchCount,
      datasetSource: meta.source,
      formats: meta.formats,
      ingestedAt: meta.ingestedAt,
      gemini: hasValidGeminiKey(),
    };

    return NextResponse.json(payload, { status: 200, headers });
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
      gemini: hasValidGeminiKey(),
      error: message,
    };

    return NextResponse.json(payload, { status: 503, headers });
  }
}
