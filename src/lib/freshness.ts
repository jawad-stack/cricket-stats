import { getDb } from "@/lib/db";
import { site } from "@/lib/site";

export interface DataFreshnessSummary {
  dataThrough: string;
  lastImportedAt: string | null;
  recentImports: Array<{
    id: number;
    importedAt: string;
    source: string;
    matchesAdded: number;
    lastMatchDate: string;
    notes: string | null;
  }>;
  fixedCorrections: Array<{
    id: number;
    page: string;
    issue: string;
    resolvedAt: string;
  }>;
}

const FRESHNESS_TTL_MS = 5 * 60 * 1000;
let cachedFreshness: { value: DataFreshnessSummary; at: number } | null = null;

export async function getDataFreshness(): Promise<DataFreshnessSummary> {
  if (
    cachedFreshness &&
    Date.now() - cachedFreshness.at < FRESHNESS_TTL_MS
  ) {
    return cachedFreshness.value;
  }
  try {
    const db = await getDb();
    const [impRes, maxRes, fixRes] = await Promise.all([
      db.query<{
        id: number;
        imported_at: string;
        source: string;
        matches_added: number;
        last_match_date: string;
        notes: string | null;
      }>(
        `SELECT id, imported_at::TEXT, source, matches_added, last_match_date::TEXT, notes
           FROM data_imports
          ORDER BY imported_at DESC
          LIMIT 5`
      ),
      db.query<{ max_d: string | null }>(
        "SELECT MAX(last_match_date)::TEXT AS max_d FROM data_imports"
      ),
      db.query<{
        id: number;
        page: string;
        issue: string;
        resolved_at: string;
      }>(
        `SELECT id, page, issue, COALESCE(resolved_at, created_at)::TEXT AS resolved_at
           FROM data_reports
          WHERE status = 'fixed'
          ORDER BY COALESCE(resolved_at, created_at) DESC
          LIMIT 10`
      ),
    ]);

    const summary: DataFreshnessSummary = {
      dataThrough: maxRes.rows[0]?.max_d || site.dataThrough,
      lastImportedAt: impRes.rows[0]?.imported_at ?? null,
      recentImports: impRes.rows.map((r) => ({
        id: Number(r.id),
        importedAt: r.imported_at.slice(0, 10),
        source: r.source,
        matchesAdded: Number(r.matches_added),
        lastMatchDate: r.last_match_date.slice(0, 10),
        notes: r.notes,
      })),
      fixedCorrections: fixRes.rows.map((r) => ({
        id: Number(r.id),
        page: r.page,
        issue: r.issue,
        resolvedAt: r.resolved_at.slice(0, 10),
      })),
    };
    cachedFreshness = { value: summary, at: Date.now() };
    return summary;
  } catch {
    return {
      dataThrough: site.dataThrough,
      lastImportedAt: null,
      recentImports: [],
      fixedCorrections: [],
    };
  }
}
