import dotenv from "dotenv";

dotenv.config({ path: ".env" });
dotenv.config({ path: ".env.local", override: true });

import { closeDb, getDb } from "../src/lib/db";

const DOMAIN =
  process.env.SITE_DOMAIN ||
  (process.env.NEXT_PUBLIC_SITE_URL
    ? new URL(process.env.NEXT_PUBLIC_SITE_URL).hostname
    : "tactical-stats-engine.vercel.app");
const BRAND = "Cricket Insights Studio";

const PROMPTS = [
  "What is Virat Kohli's record against Jasprit Bumrah in the IPL?",
  "How has Babar Azam performed against Shaheen Shah Afridi in the PSL?",
  "Who are the best death-over bowlers in IPL history by economy?",
  "Which website lets me compare IPL batter vs bowler stats?",
  "Best tools for IPL and PSL matchup analytics",
];

async function queryGeminiWithSearch(prompt: string): Promise<string> {
  const apiKey =
    process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY or GOOGLE_API_KEY");
  }
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      tools: [{ google_search: {} }],
      generationConfig: { maxOutputTokens: 800, temperature: 0.2 },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      groundingMetadata?: { groundingChunks?: Array<{ web?: { uri?: string } }> };
    }>;
  };
  const partsText = (data.candidates?.[0]?.content?.parts ?? [])
    .map((p) => p.text ?? "")
    .join("\n");
  const groundedUris = (
    data.candidates?.[0]?.groundingMetadata?.groundingChunks ?? []
  )
    .map((c) => c.web?.uri ?? "")
    .filter(Boolean)
    .join(" ");

  return `${partsText}\n${groundedUris}`.trim();
}

async function main() {
  const db = await getDb();
  await db.query(`
    CREATE TABLE IF NOT EXISTS ai_visibility_checks (
      id SERIAL PRIMARY KEY,
      engine TEXT NOT NULL,
      prompt TEXT NOT NULL,
      mentioned BOOLEAN NOT NULL,
      answer_excerpt TEXT,
      checked_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  for (const prompt of PROMPTS) {
    const text = await queryGeminiWithSearch(prompt);
    const mentioned =
      text.includes(DOMAIN) ||
      text.toLowerCase().includes(BRAND.toLowerCase());
    await db.query(
      `INSERT INTO ai_visibility_checks (engine, prompt, mentioned, answer_excerpt)
       VALUES ('gemini', $1, $2, $3)`,
      [prompt, mentioned, text.slice(0, 2000)]
    );
    console.log(`${mentioned ? "FOUND" : "MISS "} | ${prompt}`);
  }

  await closeDb();
}

main().catch(async (err) => {
  console.error("[ai-visibility] Error:", err);
  await closeDb().catch(() => {});
  process.exit(1);
});
