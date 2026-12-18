import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";

const ReportSchema = z.object({
  page: z.string().trim().startsWith("/").max(300),
  issue: z.string().trim().min(10, "Please describe the issue (at least 10 characters).").max(2000),
  expected: z.string().trim().max(500).optional(),
  source: z
    .string()
    .trim()
    .max(500)
    .optional()
    .refine(
      (v) => !v || /^https?:\/\/.+/i.test(v),
      "Source URL must start with http:// or https://"
    ),
  email: z
    .string()
    .trim()
    .max(200)
    .optional()
    .refine(
      (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      "Please enter a valid email address"
    ),
});

const reportHits = new Map<string, number[]>();

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown";

  const now = Date.now();
  const windowStart = now - 3_600_000;
  const recent = (reportHits.get(ip) ?? []).filter((t) => t > windowStart);
  if (recent.length >= 5) {
    return NextResponse.json(
      { ok: false, message: "Too many error reports submitted recently. Please try again later." },
      { status: 429, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  }
  recent.push(now);
  reportHits.set(ip, recent);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON payload." },
      { status: 400, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  }

  const parsed = ReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        message: parsed.error.issues[0]?.message || "Please describe the issue (10+ characters).",
      },
      { status: 400, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  }

  try {
    const db = await getDb();
    await db.query(`
      CREATE TABLE IF NOT EXISTS data_reports (
        id SERIAL PRIMARY KEY,
        page TEXT NOT NULL,
        issue TEXT NOT NULL,
        expected TEXT,
        source TEXT,
        email TEXT,
        status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','confirmed','rejected','fixed')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        resolved_at TIMESTAMPTZ
      )
    `);
    await db.query(
      `INSERT INTO data_reports (page, issue, expected, source, email)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        parsed.data.page,
        parsed.data.issue,
        parsed.data.expected || null,
        parsed.data.source || null,
        parsed.data.email || null,
      ]
    );

    return NextResponse.json(
      { ok: true, message: "Thank you. Your data correction report has been logged for review." },
      { status: 201, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  } catch {
    return NextResponse.json(
      { ok: false, message: "Could not submit report right now. Please try again shortly." },
      { status: 500, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  }
}
