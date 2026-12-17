import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";

const ContactSchema = z.object({
  name: z.string().trim().min(2, "Name is too short.").max(80),
  email: z.string().trim().email("Please provide a valid email address.").max(120),
  message: z.string().trim().min(10, "Please write at least 10 characters.").max(2000),
});

const contactHits = new Map<string, number[]>();

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown";

  const now = Date.now();
  const windowStart = now - 600_000;
  const recent = (contactHits.get(ip) ?? []).filter((t) => t > windowStart);
  if (recent.length >= 5) {
    return NextResponse.json(
      { ok: false, message: "Too many messages recently. Please try again in 10 minutes." },
      { status: 429, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  }
  recent.push(now);
  contactHits.set(ip, recent);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON payload." },
      { status: 400, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  }

  const parsed = ContactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        message: parsed.error.issues[0]?.message || "Please fill out all fields cleanly.",
      },
      { status: 400, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  }

  try {
    const db = await getDb();
    await db.query(`
      CREATE TABLE IF NOT EXISTS contact_submissions (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        message TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await db.query(
      "INSERT INTO contact_submissions (name, email, message) VALUES ($1, $2, $3)",
      [parsed.data.name, parsed.data.email, parsed.data.message]
    );
    return NextResponse.json(
      { ok: true, message: "Thank you — your message has been received." },
      { status: 201, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  } catch {
    return NextResponse.json(
      { ok: false, message: "Unable to save message right now. Please try GitHub issues instead." },
      { status: 500, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  }
}
