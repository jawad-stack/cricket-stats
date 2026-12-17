import { attachDatabasePool } from "@neon/functions";
import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;
const pool = connectionString
  ? new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 15_000,
      connectionTimeoutMillis: 8_000,
    })
  : null;

if (pool) {
  attachDatabasePool(pool);
}

interface MetaRow {
  source: string;
  match_count: number;
  delivery_count: number;
  formats_json: string;
  ingested_at: string;
}

/**
 * Neon Function backed by Lakebase Postgres (`DATABASE_URL` injected automatically).
 * Serves a lightweight dataset & database health summary close to Postgres.
 */
export default async function hello(request: Request): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return Response.json(
      { ok: false, error: "Method not allowed" },
      { status: 405, headers: { Allow: "GET, HEAD" } }
    );
  }

  const branch = process.env.NEON_BRANCH ?? null;
  const branchId = process.env.NEON_BRANCH_ID ?? null;

  if (!pool) {
    return Response.json(
      {
        ok: false,
        service: "neon-functions",
        branch,
        branchId,
        dbConnected: false,
        error: "DATABASE_URL is not injected",
      },
      { status: 500 }
    );
  }

  const startedAt = Date.now();
  try {
    await pool.query("SELECT 1 AS ok");

    let dataset: {
      source: string;
      matchCount: number;
      deliveryCount: number;
      formats: string[];
      ingestedAt: string | null;
    } = {
      source: "Uninitialized",
      matchCount: 0,
      deliveryCount: 0,
      formats: [],
      ingestedAt: null,
    };

    try {
      const metaRes = await pool.query<MetaRow>(
        "SELECT source, match_count, delivery_count, formats_json, ingested_at FROM metadata WHERE key = 'dataset_info'"
      );
      const row = metaRes.rows[0];
      if (row) {
        let formats: string[] = [];
        try {
          formats = JSON.parse(row.formats_json) as string[];
        } catch {
          formats = [];
        }
        dataset = {
          source: row.source,
          matchCount: Number(row.match_count),
          deliveryCount: Number(row.delivery_count),
          formats,
          ingestedAt: row.ingested_at,
        };
      }
    } catch {
      // Schema not yet initialized on branch
    }

    return Response.json({
      ok: true,
      service: "neon-functions",
      branch,
      branchId,
      dbConnected: true,
      latencyMs: Date.now() - startedAt,
      dataset,
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        service: "neon-functions",
        branch,
        branchId,
        dbConnected: false,
        latencyMs: Date.now() - startedAt,
        error: err instanceof Error ? err.message : "Database query failed",
      },
      { status: 503 }
    );
  }
}
