import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hasValidGeminiKey } from "@/agent/graph";
import { verifyGeneratedNumbersInTable } from "@/lib/insights";
import { aggregateLeaderboard } from "@/lib/aggregations";
import { getDb } from "@/lib/db";
import { site } from "@/lib/site";

const DraftBody = z.object({
  topic: z.string().trim().min(5).max(200),
  competition: z.enum(["IPL", "PSL"]).default("IPL"),
  role: z.enum(["batter", "bowler"]).default("batter"),
  metric: z
    .enum(["runs", "strike_rate", "average", "wickets", "economy", "dot_ball_pct"])
    .default("strike_rate"),
});

export async function POST(request: Request) {
  const adminSecret = process.env.ADMIN_SECRET?.trim();
  const provided = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!adminSecret || provided !== adminSecret) {
    return NextResponse.json(
      { ok: false, error: "unauthorized" },
      { status: 401, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = DraftBody.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "invalid_request", issues: parsed.error.issues },
      { status: 400, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  }

  const db = await getDb();
  const stats = await aggregateLeaderboard(
    {
      role: parsed.data.role,
      metric: parsed.data.metric,
      sortOrder: parsed.data.metric === "economy" ? "asc" : "desc",
      competition: parsed.data.competition,
      minMatches: 15,
      minBalls: 120,
      limit: 10,
    },
    db
  );
  const table = stats.leaderboard ?? [];
  if (!hasValidGeminiKey()) {
    return NextResponse.json(
      { ok: false, error: "missing_gemini_key", table },
      { status: 503, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  }

  const prompt = `You are writing a short data story for ${site.name}, an IPL & PSL ball-by-ball stats site.
Topic: ${parsed.data.topic}
Use ONLY the numbers in the JSON table below. Do not add, round differently, or invent any number, player, or fact.
Structure: a 2-sentence direct answer to the headline question; then 3 short sections with H2s phrased as questions, each starting with a one-sentence answer; then a 3-question FAQ as JSON [{"q":"","a":""}].
Tone: clear, neutral, no hype. Mention that data is up to ${site.dataThrough} and comes from Cricsheet.
TABLE: ${JSON.stringify(table)}`;

  const model = new ChatGoogleGenerativeAI({
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    apiKey: process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim(),
    temperature: 0.2,
    maxOutputTokens: 700,
    maxRetries: 0,
  });

  const resp = await model.invoke(prompt);
  const draft = typeof resp.content === "string" ? resp.content : "";
  const passedNumberCheck = verifyGeneratedNumbersInTable(draft, table);

  if (!passedNumberCheck || !draft.trim()) {
    return NextResponse.json(
      {
        ok: false,
        error: "number_check_failed",
        message: "Draft rejected because unverified numbers were detected.",
        table,
      },
      { status: 422, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  }

  return NextResponse.json(
    { ok: true, status: "draft_verified", topic: parsed.data.topic, draft, table },
    { status: 200, headers: { "X-Robots-Tag": "noindex, nofollow" } }
  );
}
