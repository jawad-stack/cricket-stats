import { attachDatabasePool } from "@vercel/functions";
import { Client, Pool, type PoolClient, type QueryResultRow } from "pg";
import type { DatasetMetadata, DatasetSource } from "@/types/cricket";

export type Db = Pool | PoolClient;

declare global {
  // eslint-disable-next-line no-var
  var __pgPools: Map<string, Pool> | undefined;
  // eslint-disable-next-line no-var
  var __pgSchemaReady: Set<string> | undefined;
  // eslint-disable-next-line no-var
  var __pgMetadataCache:
    | WeakMap<object, { data: DatasetMetadata; fetchedAt: number }>
    | undefined;
}

const DEFAULT_DATABASE_URL =
  "postgresql://postgres:postgres@127.0.0.1:5432/cricket_tactical_engine";

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS deliveries (
  id SERIAL PRIMARY KEY,
  match_id TEXT NOT NULL,
  competition TEXT,
  format TEXT NOT NULL,
  raw_format TEXT,
  date TEXT NOT NULL,
  venue TEXT NOT NULL,
  team_batting TEXT NOT NULL,
  team_bowling TEXT NOT NULL,
  innings INTEGER NOT NULL,
  over INTEGER NOT NULL,
  ball INTEGER NOT NULL,
  phase TEXT NOT NULL,
  batter TEXT NOT NULL,
  bowler TEXT NOT NULL,
  non_striker TEXT NOT NULL,
  bowler_arm TEXT NOT NULL,
  bowler_style TEXT NOT NULL,
  runs_batter INTEGER NOT NULL,
  runs_extras INTEGER NOT NULL,
  runs_total INTEGER NOT NULL,
  runs_bowler INTEGER NOT NULL,
  extras_type TEXT,
  wides INTEGER NOT NULL,
  noballs INTEGER NOT NULL,
  byes INTEGER NOT NULL,
  legbyes INTEGER NOT NULL,
  is_batter_ball INTEGER NOT NULL,
  is_bowler_ball INTEGER NOT NULL,
  is_wicket INTEGER NOT NULL,
  player_dismissed TEXT,
  wicket_kind TEXT,
  is_bowler_wicket INTEGER NOT NULL,
  is_four INTEGER NOT NULL,
  is_six INTEGER NOT NULL
);

ALTER TABLE deliveries ADD COLUMN IF NOT EXISTS competition TEXT;

CREATE TABLE IF NOT EXISTS metadata (
  key TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  match_count INTEGER NOT NULL,
  delivery_count INTEGER NOT NULL,
  formats_json TEXT NOT NULL,
  ingested_at TEXT NOT NULL
);
`;

const INDEXES_SQL = `
CREATE INDEX IF NOT EXISTS idx_deliveries_batter_arm_style_phase_format
  ON deliveries (batter, bowler_arm, bowler_style, phase, format);
CREATE INDEX IF NOT EXISTS idx_deliveries_bowler_phase_format
  ON deliveries (bowler, phase, format);
CREATE INDEX IF NOT EXISTS idx_deliveries_batter_bowler
  ON deliveries (batter, bowler);
CREATE INDEX IF NOT EXISTS idx_deliveries_match_id
  ON deliveries (match_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_player_dismissed
  ON deliveries (player_dismissed);
CREATE INDEX IF NOT EXISTS idx_deliveries_date
  ON deliveries (date);
CREATE INDEX IF NOT EXISTS idx_deliveries_batter_match
  ON deliveries (batter, match_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_bowler_match
  ON deliveries (bowler, match_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_competition
  ON deliveries (competition);
`;

function resolveDatabaseUrl(customUrl?: string): string {
  const raw =
    customUrl?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim();
  return raw || DEFAULT_DATABASE_URL;
}

export function getDbConfig(customUrl?: string): {
  connectionString: string;
  dbName: string;
} {
  const connectionString = resolveDatabaseUrl(customUrl);
  try {
    const parsed = new URL(connectionString);
    const dbName = parsed.pathname.replace(/^\//, "") || "cricket_tactical_engine";
    return { connectionString, dbName };
  } catch {
    return { connectionString, dbName: "cricket_tactical_engine" };
  }
}

function getPoolCache(): Map<string, Pool> {
  if (!globalThis.__pgPools) {
    globalThis.__pgPools = new Map<string, Pool>();
  }
  return globalThis.__pgPools;
}

function getSchemaCache(): Set<string> {
  if (!globalThis.__pgSchemaReady) {
    globalThis.__pgSchemaReady = new Set<string>();
  }
  return globalThis.__pgSchemaReady;
}

function getMetadataCache(): WeakMap<object, { data: DatasetMetadata; fetchedAt: number }> {
  if (!globalThis.__pgMetadataCache) {
    globalThis.__pgMetadataCache = new WeakMap();
  }
  return globalThis.__pgMetadataCache;
}

export function invalidateMetadataCache(): void {
  globalThis.__pgMetadataCache = new WeakMap();
}

export async function ensureSchema(db: Db): Promise<void> {
  const schemaCheck = await db
    .query<{ cur: string | null }>("SELECT current_schema() AS cur")
    .catch(() => ({ rows: [{ cur: "public" }] }));
  if (!schemaCheck.rows[0]?.cur) {
    await db.query("SET search_path TO public");
  }
  const existing = await db
    .query<{ tbl: string | null }>(
      "SELECT to_regclass('deliveries') AS tbl, to_regclass('metadata') AS meta"
    )
    .catch(() => ({ rows: [{ tbl: null }] }));
  const row = existing.rows[0] as { tbl: string | null; meta?: string | null } | undefined;
  if (row?.tbl && row?.meta) {
    return;
  }
  await db.query(`${SCHEMA_SQL}\n${INDEXES_SQL}`);
}

export async function ensureIndexes(db?: Db): Promise<void> {
  const database = db ?? (await getDb());
  await database.query(INDEXES_SQL);
}

async function createDatabaseIfMissing(connectionString: string): Promise<void> {
  const targetUrl = new URL(connectionString);
  const dbName = targetUrl.pathname.replace(/^\//, "");
  if (!dbName || !/^[a-zA-Z0-9_-]+$/.test(dbName)) {
    throw new Error(`Invalid PostgreSQL database name: "${dbName}"`);
  }

  const adminUrl = new URL(connectionString);
  adminUrl.pathname = "/postgres";

  const adminClient = new Client({
    connectionString: adminUrl.toString(),
    connectionTimeoutMillis: 5000,
  });

  await adminClient.connect();
  try {
    const existsRes = await adminClient.query<{ exists: number }>(
      "SELECT 1 AS exists FROM pg_database WHERE datname = $1",
      [dbName]
    );
    if (existsRes.rows.length === 0) {
      const safeIdent = dbName.replace(/"/g, '""');
      await adminClient.query(`CREATE DATABASE "${safeIdent}"`);
    }
  } finally {
    await adminClient.end();
  }
}

function resolveSslConfig(
  connectionString: string
): { rejectUnauthorized: boolean } | undefined {
  try {
    const parsed = new URL(connectionString);
    const sslMode = parsed.searchParams.get("sslmode")?.toLowerCase();
    if (sslMode === "disable") return undefined;

    const host = parsed.hostname.toLowerCase();
    const isLocal =
      host === "127.0.0.1" || host === "localhost" || host === "::1";
    if (!isLocal || (sslMode && sslMode !== "disable")) {
      return { rejectUnauthorized: false };
    }
  } catch {
    // Default unencrypted for malformed/local fallback
  }
  return undefined;
}

export async function getDb(customUrl?: string): Promise<Pool> {
  const { connectionString } = getDbConfig(customUrl);
  const poolCache = getPoolCache();
  const schemaCache = getSchemaCache();

  let pool = poolCache.get(connectionString);
  if (!pool) {
    const ssl = resolveSslConfig(connectionString);
    pool = new Pool({
      connectionString,
      ...(ssl ? { ssl } : {}),
      max: process.env.VERCEL ? 10 : 12,
      idleTimeoutMillis: process.env.VERCEL ? 10_000 : 20_000,
      connectionTimeoutMillis: 60_000,
    });
    pool.on("error", (err) => {
      console.warn("[db pool error]", err.message);
    });
    attachDatabasePool(pool);
    poolCache.set(connectionString, pool);
  }

  if (!schemaCache.has(connectionString)) {
    try {
      await ensureSchema(pool);
      schemaCache.add(connectionString);
    } catch (err) {
      const pgErr = err as { code?: string };
      if (pgErr?.code === "3D000") {
        await createDatabaseIfMissing(connectionString);
        await ensureSchema(pool);
        schemaCache.add(connectionString);
      } else {
        await pool.end().catch(() => {});
        poolCache.delete(connectionString);
        throw err;
      }
    }
  }

  return pool;
}

export async function pingDb(db?: Db): Promise<boolean> {
  const database = db ?? (await getDb());
  const res = await database.query<{ ok: number }>("SELECT 1 AS ok");
  return Number(res.rows[0]?.ok) === 1;
}

export async function closeDb(): Promise<void> {
  const poolCache = globalThis.__pgPools;
  const schemaCache = globalThis.__pgSchemaReady;
  if (schemaCache) schemaCache.clear();
  if (!poolCache) return;

  for (const pool of poolCache.values()) {
    await pool.end().catch(() => {});
  }
  poolCache.clear();
}

interface RawMetaRow extends QueryResultRow {
  key: string;
  source: DatasetSource;
  match_count: number;
  delivery_count: number;
  formats_json: string;
  ingested_at: string;
}

const METADATA_CACHE_TTL_MS = 60_000;

export async function getDatasetMetadata(
  db?: Db,
  forceRefresh = false
): Promise<DatasetMetadata> {
  const database = db ?? (await getDb());
  const cache = getMetadataCache();
  const cached = cache.get(database);
  const now = Date.now();
  if (!forceRefresh && cached && now - cached.fetchedAt < METADATA_CACHE_TTL_MS) {
    return cached.data;
  }

  const metaRes = await database.query<RawMetaRow>(
    "SELECT key, source, match_count, delivery_count, formats_json, ingested_at FROM metadata WHERE key = 'dataset_info'"
  );
  const metaRow = metaRes.rows[0];

  let liveCount = metaRow ? Number(metaRow.delivery_count) : 0;
  if (forceRefresh || !metaRow || liveCount <= 0) {
    const countRes = await database.query<{ cnt: string | number }>(
      "SELECT COUNT(*) AS cnt FROM deliveries"
    );
    liveCount = Number(countRes.rows[0]?.cnt ?? 0);
  }

  if (!metaRow) {
    const empty: DatasetMetadata = {
      key: "dataset_info",
      source: liveCount > 0 ? "Sample Seed Dataset" : "Uninitialized",
      matchCount: 0,
      deliveryCount: liveCount,
      formats: [],
      ingestedAt: "",
    };
    cache.set(database, { data: empty, fetchedAt: now });
    return empty;
  }

  let formats: string[] = [];
  try {
    const parsed = JSON.parse(metaRow.formats_json);
    if (Array.isArray(parsed)) {
      formats = parsed.filter((f): f is string => typeof f === "string");
    }
  } catch {
    formats = [];
  }

  const metadata: DatasetMetadata = {
    key: "dataset_info",
    source: metaRow.source,
    matchCount: Number(metaRow.match_count),
    deliveryCount: liveCount,
    formats,
    ingestedAt: metaRow.ingested_at || "",
  };
  cache.set(database, { data: metadata, fetchedAt: now });
  return metadata;
}
