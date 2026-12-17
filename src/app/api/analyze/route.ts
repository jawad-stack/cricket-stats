import { NextResponse } from "next/server";
import { z } from "zod";
import { runTacticalQuery } from "@/agent/graph";
import { getDatasetMetadata } from "@/lib/db";

export const maxDuration = 30;
export const preferredRegion = "sin1";

const AnalyzeRequestSchema = z.object({
  query: z
    .string()
    .trim()
    .min(2, "Query must be at least 2 characters.")
    .max(500, "Query must be at most 500 characters."),
});

export async function POST(request: Request) {
  const start = performance.now();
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
          brief: "Invalid JSON request payload.",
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
          error: "Invalid JSON request body",
        },
        { status: 400 }
      );
    }
    const parsed = AnalyzeRequestSchema.safeParse(body);

    if (!parsed.success) {
      const rawQuery =
        typeof body === "object" &&
        body !== null &&
        "query" in body &&
        typeof (body as Record<string, unknown>).query === "string"
          ? ((body as Record<string, unknown>).query as string)
          : "";
      return NextResponse.json(
        {
          ok: false,
          status: "error",
          query: rawQuery,
          brief: "Invalid request payload.",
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
          error: parsed.error.issues[0]?.message ?? "Invalid request body",
        },
        { status: 400 }
      );
    }

    const result = await runTacticalQuery(parsed.data.query);
    return NextResponse.json(result, { status: 200 });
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
        brief:
          "Failed to process tactical query. Verify the embedded SQLite database is accessible and seeded (run `npm run ingest:seed`).",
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
        },
        error: message,
      },
      { status: 500 }
    );
  }
}
