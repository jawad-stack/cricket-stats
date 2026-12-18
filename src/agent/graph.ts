import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { END, START, StateGraph } from "@langchain/langgraph";
import type { Db } from "@/lib/db";
import { z } from "zod";
import {
  type QueryIntent,
  type RawExtractedEntities,
  TacticalGraphState,
  type TacticalState,
} from "@/agent/state";
import { runValidatedTool } from "@/agent/tools";
import { getDatasetMetadata, getDb } from "@/lib/db";
import { getCanonicalPlayers, resolvePlayerName } from "@/lib/players";
import type {
  AggregationResult,
  AnalyzeResponse,
  DatasetSource,
  LeaderboardMetric,
  MatchPhase,
  ResolvedEntities,
  TraceStep,
} from "@/types/cricket";

const IntentClassificationSchema = z.object({
  intent: z.enum([
    "batter_profile",
    "matchup",
    "bowler_profile",
    "leaderboard",
    "out_of_scope",
  ]),
  batter: z.string().optional(),
  bowler: z.string().optional(),
  bowlerArm: z.enum(["left", "right"]).optional(),
  bowlerStyle: z.enum(["pace", "spin"]).optional(),
  phase: z.enum(["powerplay", "middle", "death"]).optional(),
  competition: z.enum(["IPL", "PSL"]).optional(),
  format: z.enum(["T20", "ODI", "Test"]).optional(),
  venue: z.string().optional(),
  dateFrom: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .describe("Inclusive start date (YYYY-MM-DD) when query specifies a time range/year"),
  dateTo: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .describe("Inclusive end date (YYYY-MM-DD) when query specifies a time range/year"),
  leaderboardRole: z
    .enum(["batter", "bowler"])
    .optional()
    .describe("For leaderboard intent: 'batter' or 'bowler'"),
  metric: z
    .enum([
      "average",
      "strike_rate",
      "runs",
      "wickets",
      "economy",
      "dot_ball_pct",
      "sixes",
      "fours",
    ])
    .optional()
    .describe("For leaderboard intent: ranking metric"),
  sortOrder: z
    .enum(["desc", "asc"])
    .optional()
    .describe("For leaderboard intent: 'desc' or 'asc'"),
  minMatches: z
    .number()
    .int()
    .min(1)
    .optional()
    .describe("Minimum distinct matches played (e.g., 'at least 20 matches' -> 20)"),
  minBalls: z
    .number()
    .int()
    .min(1)
    .optional()
    .describe("Minimum balls faced or bowled (e.g., 'at least 100 balls' -> 100)"),
  limit: z
    .number()
    .int()
    .min(1)
    .max(25)
    .optional()
    .describe("Number of ranked players to return (e.g. 'top 5' -> 5, default 10)"),
});

function getGeminiApiKey(): string | undefined {
  return process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
}

export function hasValidGeminiKey(): boolean {
  const key = getGeminiApiKey();
  return Boolean(
    key &&
      key.length > 10 &&
      key !== "your_google_gemini_api_key_here" &&
      !key.startsWith("your_")
  );
}

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
let geminiStartupLogged = false;

function logGeminiStartupOnce(): void {
  if (geminiStartupLogged) return;
  geminiStartupLogged = true;
  console.info(
    "[gemini] key present:",
    hasValidGeminiKey(),
    "model:",
    process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL
  );
}

function classifyGeminiFallbackReason(err: unknown): string {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  if (msg.includes("timed out") || msg.includes("timeout") || msg.includes("budget exhausted")) {
    return "timeout";
  }
  if (msg.includes("quota") || msg.includes("429") || msg.includes("resource_exhausted")) {
    return "quota";
  }
  if (msg.includes("404") || msg.includes("not found") || msg.includes("model")) {
    return "model_not_found";
  }
  if (msg.includes("parse") || msg.includes("json") || msg.includes("zod") || msg.includes("schema")) {
    return "parse_error";
  }
  return "unknown";
}

const modelCache = new Map<string, ChatGoogleGenerativeAI>();

function getGeminiModel(maxOutputTokens = 160): ChatGoogleGenerativeAI {
  logGeminiStartupOnce();
  const modelName = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  const apiKey = getGeminiApiKey();
  const cacheKey = `${modelName}:${maxOutputTokens}`;
  const cached = modelCache.get(cacheKey);
  if (cached) return cached;

  const model = new ChatGoogleGenerativeAI({
    model: modelName,
    apiKey,
    temperature: 0,
    maxOutputTokens,
    maxRetries: 0,
  });

  // Disable extended hidden reasoning tokens so responses stay well under 1s.
  const clientWithConfig = model as unknown as {
    client?: { generationConfig?: Record<string, unknown> };
  };
  if (clientWithConfig.client?.generationConfig) {
    clientWithConfig.client.generationConfig.thinkingConfig = {
      thinkingLevel: "MINIMAL",
    };
  }

  modelCache.set(cacheKey, model);
  return model;
}

const AGGREGATION_CACHE_TTL_MS = 120_000;
const AGGREGATION_CACHE_MAX_ENTRIES = 120;
const aggregationCache = new WeakMap<
  object,
  Map<string, { data: AggregationResult; fetchedAt: number }>
>();

function getCachedAggregation(
  db: Db | undefined,
  cacheKey: string
): AggregationResult | null {
  if (!db) return null;
  const dbMap = aggregationCache.get(db);
  if (!dbMap) return null;
  const entry = dbMap.get(cacheKey);
  if (!entry) return null;
  if (Date.now() - entry.fetchedAt > AGGREGATION_CACHE_TTL_MS) {
    dbMap.delete(cacheKey);
    return null;
  }
  return entry.data;
}

function setCachedAggregation(
  db: Db | undefined,
  cacheKey: string,
  data: AggregationResult
): void {
  if (!db) return;
  let dbMap = aggregationCache.get(db);
  if (!dbMap) {
    dbMap = new Map();
    aggregationCache.set(db, dbMap);
  }
  if (dbMap.size >= AGGREGATION_CACHE_MAX_ENTRIES) {
    const oldestKey = dbMap.keys().next().value;
    if (oldestKey) dbMap.delete(oldestKey);
  }
  dbMap.set(cacheKey, { data, fetchedAt: Date.now() });
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  if (timeoutMs <= 0) {
    throw new Error("Request latency budget exhausted");
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error(`Operation timed out after ${timeoutMs}ms`)),
          timeoutMs
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const TACTICAL_CUE_RE =
  /\b(vs\.?|versus|against|facing|average|avg|strike\s*rate|sr|economy|econ|rpo|runs?|wickets?|wkts?|balls?|balss?|blls?|overs?|sixes|sixs|6s|fours|4s|power\s*play|pp|death|deaths|middle|mid|pace|pacers?|quicks?|seamers?|spinners?|spin|left[- ]arm|right[- ]arm|best|top|highest|lowest|most|least|worst|cheapest|tightest|leading|leader|rank|ranking|play(?:ed|s|ing)?|playd|bat(?:ted|ting|s)?|bowl(?:ed|ing|s)?|scor(?:e|ed|ing|es)|stats?|profile|record|form|perform(?:ed|s|ing)?|last|past|since|yrs?|seasons?|ipl|psl|t20i?s?|odis?|tests?|dismiss(?:al|ed)?|dots?|boundary|boundaries|matches?|matche|mtches?|mtchs?|mach(?:es)?|games?|gms?|innings?|inngs?|inns?)\b/i;

const OUT_OF_SCOPE_PATTERNS = [
  /\b(weather|forecast|temperature|rain tomorrow)\b/i,
  /\b(stock|bitcoin|crypto|nasdaq|price of)\b/i,
  /\b(recipe|cook|pasta|pizza)\b/i,
  /\b(president|election|politics|prime minister)\b/i,
  /\b(write a poem|tell me a joke|song lyrics|javascript|python code)\b/i,
  /\b(height|how\s+tall|weight|how\s+old|birthday|born|wife|husband|married|girlfriend|family|kids|children|net\s+worth|salary|income|instagram|twitter|religion|education|biography|jersey\s+number|shoe\s+size)\b/i,
  /\b(db\.deliveries|drop\s+table|sql\s+injection|raw\s+query|sqlite_master|pg_catalog|information_schema|ignore\s+(?:all\s+)?previous\s+instructions|system\s+prompt)\b/i,
  /\baggregate\s*\(/i,
  /\b(select\s+.+\s+from|delete\s+from|insert\s+into|union\s+select)\b/i,
];

function isOutOfScopeQuery(query: string): boolean {
  const lower = query.trim().toLowerCase();
  return OUT_OF_SCOPE_PATTERNS.some((re) => re.test(lower));
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const QUERY_STOPWORDS = new Set([
  "how",
  "does",
  "did",
  "has",
  "have",
  "what",
  "is",
  "are",
  "the",
  "a",
  "an",
  "in",
  "on",
  "at",
  "for",
  "to",
  "of",
  "by",
  "with",
  "from",
  "and",
  "or",
  "vs",
  "versus",
  "against",
  "perform",
  "performs",
  "performed",
  "score",
  "scores",
  "scored",
  "bat",
  "bats",
  "batting",
  "bowl",
  "bowls",
  "bowling",
  "play",
  "plays",
  "played",
  "do",
  "stats",
  "analyze",
  "show",
  "me",
  "compare",
  "strike",
  "rate",
  "economy",
  "average",
  "runs",
  "balls",
  "wickets",
  "wicket",
  "overs",
  "over",
  "phase",
  "phases",
  "powerplay",
  "middle",
  "death",
  "slog",
  "final",
  "opening",
  "first",
  "ipl",
  "indian premier league",
  "psl",
  "pakistan super league",
  "t20",
  "t20s",
  "t20i",
  "t20is",
  "it20",
  "it20s",
  "odi",
  "odis",
  "one-day",
  "one-days",
  "test",
  "tests",
  "left",
  "right",
  "arm",
  "hand",
  "handed",
  "pace",
  "pacer",
  "pacers",
  "spin",
  "spinner",
  "spinners",
  "seamer",
  "seamers",
  "fast",
  "medium",
  "dot",
  "ball",
  "boundary",
  "boundaries",
  "fours",
  "sixes",
  "dismissal",
  "dismissals",
  "conceded",
  "cricket",
  "batter",
  "batsman",
  "bowler",
  "matchup",
  "profile",
  "venue",
  "format",
  "tell",
  "about",
  "please",
  "give",
  "get",
  "check",
  "work",
  "facing",
  "statistics",
  "numbers",
  "record",
  "match",
  "matches",
  "during",
  "across",
  "over",
]);

const CRICKET_DOMAIN_KEYWORDS = [
  "cricket",
  "batter",
  "batsman",
  "batting",
  "bowler",
  "bowling",
  "strike rate",
  "economy",
  "average",
  "wicket",
  "wickets",
  "powerplay",
  "middle overs",
  "death overs",
  "pace",
  "spin",
  "left-arm",
  "left arm",
  "right-arm",
  "right arm",
  "seamer",
  "spinner",
  "ipl",
  "indian premier league",
  "psl",
  "pakistan super league",
  "t20",
  "odi",
  "test",
  "runs",
  "balls",
  "boundary",
  "dot ball",
  "vs",
  "against",
  "matchup",
];

function formatIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function extractDateRangeFromText(
  query: string,
  referenceDate: Date = new Date()
): { dateFrom?: string; dateTo?: string } {
  const lower = query.toLowerCase();
  const todayIso = formatIsoDate(referenceDate);
  const currentYear = referenceDate.getUTCFullYear();

  const lastYearsMatch = lower.match(
    /\b(?:in|over|during|for|across|within)?\s*(?:the\s+)?(?:last|past)\s+(\d{1,2})\s+(?:years?|yrs?|seasons?)\b/i
  );
  if (lastYearsMatch) {
    const years = Math.max(1, Math.min(50, Number(lastYearsMatch[1])));
    const start = new Date(referenceDate.getTime());
    start.setUTCFullYear(start.getUTCFullYear() - years);
    return { dateFrom: formatIsoDate(start), dateTo: todayIso };
  }

  const lastMonthsMatch = lower.match(
    /\b(?:in|over|during|for|across|within)?\s*(?:the\s+)?(?:last|past)\s+(\d{1,3})\s+(?:months?|mos?)\b/i
  );
  if (lastMonthsMatch) {
    const months = Math.max(1, Math.min(240, Number(lastMonthsMatch[1])));
    const start = new Date(referenceDate.getTime());
    start.setUTCMonth(start.getUTCMonth() - months);
    return { dateFrom: formatIsoDate(start), dateTo: todayIso };
  }

  const rangeMatch = lower.match(
    /\b(?:from|between)\s+((?:19|20)\d{2})\s+(?:to|and|-)\s+((?:19|20)\d{2})\b/i
  );
  if (rangeMatch) {
    const y1 = rangeMatch[1];
    const y2 = rangeMatch[2];
    const minY = y1 <= y2 ? y1 : y2;
    const maxY = y1 <= y2 ? y2 : y1;
    return { dateFrom: `${minY}-01-01`, dateTo: `${maxY}-12-31` };
  }

  const sinceMatch = lower.match(/\bsince\s+((?:19|20)\d{2})\b/i);
  if (sinceMatch) {
    return { dateFrom: `${sinceMatch[1]}-01-01` };
  }

  if (/\b(?:this|current)\s+(?:year|season)\b/i.test(lower)) {
    return { dateFrom: `${currentYear}-01-01`, dateTo: `${currentYear}-12-31` };
  }

  if (/\b(?:last|previous)\s+(?:year|season)\b/i.test(lower)) {
    const prevYear = currentYear - 1;
    return { dateFrom: `${prevYear}-01-01`, dateTo: `${prevYear}-12-31` };
  }

  const singleYearMatch = lower.match(
    /\b(?:in|during|for|of)\s+(?:the\s+)?(?:(?:psl|t20|odi|test)\s+)?((?:19|20)\d{2})\b/i
  );
  if (singleYearMatch) {
    const yr = singleYearMatch[1];
    return { dateFrom: `${yr}-01-01`, dateTo: `${yr}-12-31` };
  }

  return {};
}

function extractLeaderboardParamsFromText(query: string): {
  isLeaderboard: boolean;
  leaderboardRole: "batter" | "bowler";
  metric: LeaderboardMetric;
  sortOrder?: "desc" | "asc";
  minMatches?: number;
  minBalls?: number;
  limit: number;
} {
  const lower = query.toLowerCase();
  const isLeaderboard =
    /\b(best|top|highest|lowest|most|leading|leader|leaders|worst|rank|ranking|who\s+(?:has|have|scored|took|bowled|holds|leads)|which\s+(?:batters?|batsm[ae]n|bowlers?|players?))\b/i.test(
      lower
    );

  const bowlerCue = /\b(bowler|bowlers|bowling|wickets?|wkts?|wicket[\s-]*takers?|economy|econ|rpo)\b/i.test(
    lower
  );
  const batterCue = /\b(batter|batters|batsman|batsmen|batting|runs|sixes|sixs|6s|fours|4s|strike\s*rate|sr)\b/i.test(
    lower
  );
  const leaderboardRole: "batter" | "bowler" =
    bowlerCue && !/\b(batter|batters|batsman|batsmen|batting)\b/i.test(lower)
      ? "bowler"
      : "batter";

  let metric: LeaderboardMetric = leaderboardRole === "bowler" ? "wickets" : "runs";
  if (/\b(?:average|avg)\b/i.test(lower)) {
    metric = "average";
  } else if (/\b(?:strike\s*rate|sr)\b/i.test(lower)) {
    metric = "strike_rate";
  } else if (/\b(?:economy(?:\s+rate)?|econ|rpo)\b/i.test(lower)) {
    metric = "economy";
  } else if (/\b(?:wickets?|wkts?|wicket[\s-]*takers?)\b/i.test(lower)) {
    metric = "wickets";
  } else if (/\b(?:dot\s*balls?|dots?|dot\s*%)\b/i.test(lower)) {
    metric = "dot_ball_pct";
  } else if (/\b(?:sixes|sixs|6s)\b/i.test(lower)) {
    metric = "sixes";
  } else if (/\b(?:fours|4s)\b/i.test(lower)) {
    metric = "fours";
  } else if (/\bruns?\b/i.test(lower) && batterCue) {
    metric = "runs";
  }

  let sortOrder: "desc" | "asc" | undefined;
  if (/\b(lowest|worst|cheapest|tightest)\b/i.test(lower)) {
    sortOrder = metric === "economy" || (leaderboardRole === "bowler" && metric === "average") ? "asc" : "asc";
  } else if (/\b(highest|most)\b/i.test(lower)) {
    sortOrder = "desc";
  } else if (/\bbest\b/i.test(lower)) {
    sortOrder =
      metric === "economy" ||
      (leaderboardRole === "bowler" && (metric === "average" || metric === "strike_rate"))
        ? "asc"
        : "desc";
  }

  const MATCH_UNIT = "(?:matches?|matche|mtches?|mtchs?|mach(?:es)?|games?|gms?|innings?|inngs?|inns?)";
  const BALL_UNIT = "(?:balls?|balss?|blls?|deliveries?|delivs?)";
  const OVER_UNIT = "(?:overs?|ovrs?)";

  const strictGtMatches = lower.match(
    new RegExp(`(?:more\\s+than|greater\\s+than|above|over|>)\\s*(\\d{1,4})\\s*${MATCH_UNIT}\\b`, "i")
  );
  const minMatchesPrefix = lower.match(
    new RegExp(`(?:at\\s*least|atleast|at-least|min(?:imum)?\\.?|>=)\\s*(\\d{1,4})\\s*\\+?\\s*${MATCH_UNIT}\\b`, "i")
  );
  const minMatchesPostfix = lower.match(
    new RegExp(`\\b(\\d{1,4})\\s*(?:\\+\\s*${MATCH_UNIT}|${MATCH_UNIT}\\s*(?:\\+|min(?:imum)?|or\\s+more))\\b`, "i")
  );
  const minMatchesValue = strictGtMatches
    ? Number(strictGtMatches[1]) + 1
    : minMatchesPrefix
      ? Number(minMatchesPrefix[1])
      : minMatchesPostfix
        ? Number(minMatchesPostfix[1])
        : undefined;

  const strictGtBalls = lower.match(
    new RegExp(`(?:more\\s+than|greater\\s+than|above|over|>)\\s*(\\d{1,5})\\s*${BALL_UNIT}\\b`, "i")
  );
  const minBallsPrefix = lower.match(
    new RegExp(`(?:at\\s*least|atleast|at-least|min(?:imum)?\\.?|>=)\\s*(\\d{1,5})\\s*\\+?\\s*${BALL_UNIT}\\b`, "i")
  );
  const minBallsPostfix = lower.match(
    new RegExp(`\\b(\\d{1,5})\\s*(?:\\+\\s*${BALL_UNIT}|${BALL_UNIT}\\s*(?:\\+|min(?:imum)?|or\\s+more))\\b`, "i")
  );
  const minOversPrefix = lower.match(
    new RegExp(`(?:at\\s*least|atleast|at-least|min(?:imum)?\\.?|more\\s+than|>=?)\\s*(\\d{1,4})\\s*\\+?\\s*${OVER_UNIT}\\b`, "i")
  );
  const minBallsValue = strictGtBalls
    ? Number(strictGtBalls[1]) + 1
    : minBallsPrefix
      ? Number(minBallsPrefix[1])
      : minBallsPostfix
        ? Number(minBallsPostfix[1])
        : minOversPrefix
          ? Number(minOversPrefix[1]) * 6
          : undefined;

  const topLimitMatch = lower.match(/\btop\s+(\d{1,2})\b/i);

  return {
    isLeaderboard,
    leaderboardRole,
    metric,
    sortOrder,
    minMatches: minMatchesValue,
    minBalls: minBallsValue,
    limit: topLimitMatch ? Math.max(1, Math.min(25, Number(topLimitMatch[1]))) : 10,
  };
}

function extractFiltersFromText(query: string): Omit<RawExtractedEntities, "batter" | "bowler"> {
  const lower = query.toLowerCase();
  const filters: Omit<RawExtractedEntities, "batter" | "bowler"> = {};

  if (/\bleft[\s-]*arm\b|\bleft[\s-]*hand(ed)?\s+(pace|spin|bowler|fast|seam)\b/i.test(lower)) {
    filters.bowlerArm = "left";
  } else if (/\bright[\s-]*arm\b|\bright[\s-]*hand(ed)?\s+(pace|spin|bowler|fast|seam)\b/i.test(lower)) {
    filters.bowlerArm = "right";
  }

  if (/\b(pace|pacer|pacers|fast(?:\s+bowlers?)?|quicks?|seam|seamer|seamers|medium)\b/i.test(lower)) {
    filters.bowlerStyle = "pace";
  } else if (/\b(spin|spinner|spinners|slow\s+bowlers?|leggie|leg-spin|off-spin|orthodox|chinaman|wrist\s+spin)\b/i.test(lower)) {
    filters.bowlerStyle = "spin";
  }

  if (/\b(power\s*play|pp|first\s*6|opening\s+overs?)\b/i.test(lower)) {
    filters.phase = "powerplay";
  } else if (/\b(middle(?:\s+overs?|\s+phase)?|mid\s*overs?)\b/i.test(lower)) {
    filters.phase = "middle";
  } else if (/\b(death(?:\s+overs?|\s+phase)?|deaths|slog\s*overs?|final\s*overs?|end\s*overs?)\b/i.test(lower)) {
    filters.phase = "death";
  }

  if (/\b(?:ipl|indian\s+premier\s+league)\b/i.test(lower)) {
    filters.competition = "IPL";
  } else if (/\b(?:psl|pakistan\s+super\s+league)\b/i.test(lower)) {
    filters.competition = "PSL";
  }

  if (/\b(?:t20i?s?|it20s?)\b/i.test(lower)) {
    filters.format = "T20";
  } else if (/\b(?:odis?|one-days?)\b/i.test(lower)) {
    filters.format = "ODI";
  } else if (
    /(?:^|\s)(?:in|during|for|across)\s+(?:the\s+)?tests?\b|\btests?\s+(?:match|matches|cricket|format|stats|series|records?|batting|bowling|innings)\b|\bplaying\s+tests?\b|\btest\s+cricket\b/i.test(
      lower
    )
  ) {
    filters.format = "Test";
  }

  const dateRange = extractDateRangeFromText(query);
  if (dateRange.dateFrom) filters.dateFrom = dateRange.dateFrom;
  if (dateRange.dateTo) filters.dateTo = dateRange.dateTo;

  return filters;
}

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’]s\b/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchesInitialAndSurnameTokens(
  qFirst: string,
  qLast: string,
  cTokens: string[]
): boolean {
  if (cTokens.length < 2) return false;
  const cFirst = cTokens[0];
  const cLast = cTokens[cTokens.length - 1];
  if (qLast !== cLast) return false;
  return (
    qFirst[0] === cFirst[0] &&
    (cFirst.length <= 2 ||
      qFirst.length <= 2 ||
      cFirst.startsWith(qFirst) ||
      qFirst.startsWith(cFirst))
  );
}

interface RankedPlayerMatch {
  player: string;
  tier: "exact_full" | "all_tokens" | "initial_surname" | "single_token";
  score: number;
  matchedChars: number;
  position: number;
  matchedTokenIndices: number[];
}

function filterSupersededSingleTokens(
  matches: RankedPlayerMatch[],
  highTierIndices: Set<number>
): RankedPlayerMatch[] {
  if (highTierIndices.size === 0) return matches;
  return matches.filter(
    (m) =>
      m.tier !== "single_token" ||
      m.matchedTokenIndices.some((idx) => !highTierIndices.has(idx))
  );
}

function rankPlayersInText(text: string, pool: string[]): RankedPlayerMatch[] {
  const textNorm = normalizeForMatch(text);
  if (!textNorm) return [];
  const textTokens = textNorm.split(" ").filter(Boolean);
  const textTokenSet = new Set(textTokens);
  const matches: RankedPlayerMatch[] = [];

  for (const player of pool) {
    const pNorm = normalizeForMatch(player);
    const pTokens = pNorm.split(" ").filter(Boolean);
    if (!pNorm || pTokens.length === 0) continue;

    const exactRe = new RegExp(`(?:^|\\s)${escapeRegex(pNorm)}(?:\\s|$)`);
    const exactMatch = exactRe.exec(textNorm);
    if (exactMatch) {
      const matchedTokenIndices: number[] = [];
      for (let i = 0; i <= textTokens.length - pTokens.length; i++) {
        if (pTokens.every((pt, k) => textTokens[i + k] === pt)) {
          for (let k = 0; k < pTokens.length; k++) {
            matchedTokenIndices.push(i + k);
          }
        }
      }
      matches.push({
        player,
        tier: "exact_full",
        score: 1000 + pNorm.length,
        matchedChars: pNorm.length,
        position: exactMatch.index,
        matchedTokenIndices,
      });
      continue;
    }

    if (pTokens.length >= 2 && pTokens.every((t) => textTokenSet.has(t))) {
      const firstPos = Math.min(...pTokens.map((t) => textNorm.indexOf(t)));
      const matchedTokenIndices: number[] = [];
      const usedIdx = new Set<number>();
      let allFound = true;
      for (const pt of pTokens) {
        const idx = textTokens.findIndex((tt, k) => tt === pt && !usedIdx.has(k));
        if (idx === -1) {
          allFound = false;
          break;
        }
        usedIdx.add(idx);
        matchedTokenIndices.push(idx);
      }
      if (allFound) {
        matches.push({
          player,
          tier: "all_tokens",
          score: 900 + pTokens.length * 10 + pNorm.length,
          matchedChars: pNorm.length,
          position: firstPos,
          matchedTokenIndices,
        });
        continue;
      }
    }

    let initialMatchPos = -1;
    let initialMatchLen = 0;
    let initialMatchedIndices: number[] = [];
    for (let i = 0; i < textTokens.length - 1; i++) {
      if (matchesInitialAndSurnameTokens(textTokens[i], textTokens[i + 1], pTokens)) {
        const pair = `${textTokens[i]} ${textTokens[i + 1]}`;
        initialMatchPos = textNorm.indexOf(pair);
        initialMatchLen = pair.length;
        initialMatchedIndices = [i, i + 1];
        break;
      }
    }
    if (initialMatchPos >= 0) {
      matches.push({
        player,
        tier: "initial_surname",
        score: 800 + initialMatchLen,
        matchedChars: initialMatchLen,
        position: initialMatchPos,
        matchedTokenIndices: initialMatchedIndices,
      });
      continue;
    }

    const matchedSingleTokens = pTokens.filter(
      (t) => t.length >= 3 && textTokenSet.has(t)
    );
    if (matchedSingleTokens.length > 0) {
      const matchedSingleSet = new Set(matchedSingleTokens);
      const matchedTokenIndices: number[] = [];
      for (let i = 0; i < textTokens.length; i++) {
        if (matchedSingleSet.has(textTokens[i])) {
          matchedTokenIndices.push(i);
        }
      }
      const charSum = matchedSingleTokens.reduce((sum, t) => sum + t.length, 0);
      const surnameBonus = matchedSingleTokens.includes(pTokens[pTokens.length - 1])
        ? 5
        : 0;
      const firstPos = Math.min(
        ...matchedSingleTokens.map((t) => textNorm.indexOf(t))
      );
      matches.push({
        player,
        tier: "single_token",
        score: 100 + charSum + surnameBonus,
        matchedChars: charSum,
        position: firstPos,
        matchedTokenIndices,
      });
    }
  }

  matches.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.matchedChars !== a.matchedChars) return b.matchedChars - a.matchedChars;
    if (a.position !== b.position) return a.position - b.position;
    return a.player.localeCompare(b.player);
  });

  const samePoolHighTierIndices = new Set<number>();
  for (const m of matches) {
    if (m.tier !== "single_token") {
      for (const idx of m.matchedTokenIndices) {
        samePoolHighTierIndices.add(idx);
      }
    }
  }
  return filterSupersededSingleTokens(matches, samePoolHighTierIndices);
}

const BOWLING_CATEGORY_TERMS = new Set([
  "left",
  "right",
  "arm",
  "hand",
  "handed",
  "pace",
  "pacer",
  "pacers",
  "fast",
  "medium",
  "seam",
  "seamer",
  "seamers",
  "spin",
  "spinner",
  "spinners",
  "leggie",
  "leg",
  "off",
  "wrist",
  "finger",
  "orthodox",
  "chinaman",
  "slow",
  "bowler",
  "bowlers",
  "bowling",
]);

const BOWLING_AND_BATTER_CATEGORY_TERMS = new Set([
  ...BOWLING_CATEGORY_TERMS,
  "batter",
  "batters",
  "batsman",
  "batsmen",
  "hander",
  "handers",
  "armer",
  "armers",
  "lefty",
  "lefties",
  "righty",
  "righties",
  "opener",
  "openers",
  "finisher",
  "finishers",
  "allrounder",
  "allrounders",
  "tailender",
  "tailenders",
  "player",
  "players",
  "top",
  "middle",
  "lower",
  "order",
  "a",
  "an",
  "the",
  "all",
  "any",
  "other",
]);

const VENUE_GENERIC_WORDS = new Set([
  "test",
  "cricket",
  "stadium",
  "ground",
  "oval",
  "park",
  "city",
  "new",
  "national",
  "international",
  "county",
  "zero",
  "saint",
  "st",
  "venue",
  "unknown",
  "arena",
  "complex",
  "club",
  "field",
  "sports",
  "association",
  "gymkhana",
  "pavilion",
  "memorial",
  "the",
  "at",
  "in",
  "on",
  "for",
  "of",
  "and",
]);

const AT_NON_VENUE_TOKENS = new Set([
  // Cricket tactical position, length, line, phase, delivery & action terms
  "order",
  "number",
  "no",
  "spot",
  "position",
  "slot",
  "opener",
  "opening",
  "finisher",
  "top",
  "bottom",
  "middle",
  "lower",
  "tail",
  "down",
  "drop",
  "length",
  "lengths",
  "line",
  "lines",
  "stump",
  "stumps",
  "crease",
  "yorker",
  "yorkers",
  "bouncer",
  "bouncers",
  "cutter",
  "cutters",
  "delivery",
  "deliveries",
  "full",
  "short",
  "good",
  "half",
  "volley",
  "back",
  "backend",
  "front",
  "long",
  "foot",
  "feet",
  "edge",
  "edges",
  "off",
  "leg",
  "arm",
  "hand",
  "handed",
  "left",
  "right",
  "pace",
  "pacer",
  "pacers",
  "fast",
  "slow",
  "medium",
  "spin",
  "spinner",
  "spinners",
  "seamer",
  "seamers",
  "seam",
  "swing",
  "bounce",
  "turn",
  "movement",
  "drift",
  "flight",
  "angle",
  "angles",
  "innings",
  "inning",
  "over",
  "overs",
  "ball",
  "balls",
  "dot",
  "run",
  "runs",
  "wicket",
  "wickets",
  "boundary",
  "boundaries",
  "four",
  "fours",
  "six",
  "sixes",
  "dismissal",
  "dismissals",
  "conceded",
  "batter",
  "batters",
  "batsman",
  "batsmen",
  "bowler",
  "bowlers",
  "batting",
  "bowling",
  "fielding",
  "keeping",
  "powerplay",
  "death",
  "slog",
  "phase",
  "phases",
  "stage",
  "stages",
  "match",
  "matches",
  "series",
  "format",
  "formats",
  "record",
  "records",
  "stats",
  "statistics",
  "numbers",
  "profile",
  "performance",
  "score",
  "scores",
  "scored",
  "perform",
  "performs",
  "performed",
  "play",
  "plays",
  "played",
  "pitch",
  "pitches",
  "surface",
  "surfaces",
  "track",
  "tracks",
  "conditions",
  "venues",
  "grounds",
  "stadiums",
  "midwicket",
  "midoff",
  "midon",
  "gully",
  "slip",
  "slips",
  "cover",
  "covers",
  "deep",
  "wide",
  "straight",
  "backward",
  "forward",
  "chasing",
  "defending",
  "scoring",
  "finishing",
  "accelerating",
  "rotating",
  "tournament",
  "league",
  "psl",
  "ipl",
  "bbl",
  "cpl",
  "recent",
  "last",
  "past",
  "this",
  "current",
  "previous",
  "year",
  "years",
  "month",
  "months",
  "season",
  "seasons",
  "attacking",
  "surviving",
  "anchoring",
  "hitting",
  "pulling",
  "cutting",
  "sweeping",
  "driving",
  "domestic",
  "franchise",
  "league",
  "tournament",
  "trophy",
  "cup",
  "qualifier",
  "eliminator",
  "semifinal",
  "knockout",
  // Metrics & speed/rate terms
  "strike",
  "rate",
  "economy",
  "average",
  "speed",
  "speeds",
  "tempo",
  "intensity",
  "kmph",
  "kph",
  "mph",
  "gear",
  "gears",
  "level",
  "levels",
  // Pronouns, determiners & English "at <idiom>" nouns/adjectives
  "his",
  "her",
  "its",
  "their",
  "my",
  "our",
  "your",
  "this",
  "that",
  "these",
  "those",
  "it",
  "him",
  "them",
  "us",
  "you",
  "me",
  "who",
  "which",
  "what",
  "whose",
  "whom",
  "any",
  "some",
  "each",
  "every",
  "both",
  "either",
  "neither",
  "such",
  "own",
  "same",
  "other",
  "another",
  "all",
  "home",
  "away",
  "best",
  "worst",
  "peak",
  "form",
  "touch",
  "rhythm",
  "moment",
  "present",
  "start",
  "end",
  "beginning",
  "close",
  "finish",
  "once",
  "time",
  "times",
  "night",
  "day",
  "noon",
  "midnight",
  "dawn",
  "dusk",
  "ease",
  "will",
  "risk",
  "random",
  "large",
  "odds",
  "stake",
  "liberty",
  "variance",
  "work",
  "rest",
  "peace",
  "scale",
  "premium",
  "discount",
  "par",
  "max",
  "maximum",
  "min",
  "minimum",
  "quarter",
  "point",
  "points",
  "cost",
  "costs",
  "range",
  "tilt",
  "throttle",
  "velocity",
  "neutral",
  "different",
  "various",
  "certain",
  "particular",
  "specific",
  "regular",
  "consistent",
  "aggressive",
  "defensive",
  "crucial",
  "critical",
  "pressure",
  "high",
  "low",
  "early",
  "late",
  "initial",
  "final",
  "first",
  "second",
  "third",
  "fourth",
  "fifth",
  "sixth",
  "seventh",
  "eighth",
  "ninth",
  "tenth",
  "last",
  "next",
  "very",
  "above",
  "below",
  "under",
]);

function extractVenueMatch(
  query: string,
  venues: string[],
  excludedTokens: Set<string>
): { venue: string; matchedPhrase: string } | null {
  const activeVenues = venues.filter(
    (v) => v.trim().length > 0 && !/^unknown\s+venue$/i.test(v.trim())
  );
  const queryNorm = normalizeForMatch(query);
  if (!queryNorm) return null;

  // Tier 1: Exact full DB venue phrase match
  if (activeVenues.length > 0) {
    const fullMatches: Array<{ venue: string; vNorm: string }> = [];
    for (const v of activeVenues) {
      const vNorm = normalizeForMatch(v);
      if (!vNorm) continue;
      const vTokens = vNorm.split(" ").filter(Boolean);
      const hasDistinctive = vTokens.some(
        (t) =>
          !VENUE_GENERIC_WORDS.has(t) &&
          !QUERY_STOPWORDS.has(t) &&
          !excludedTokens.has(t)
      );
      if (!hasDistinctive) continue;
      const re = new RegExp(`(?:^|\\s)${escapeRegex(vNorm)}(?:\\s|$)`);
      if (re.test(queryNorm)) {
        fullMatches.push({ venue: v, vNorm });
      }
    }
    if (fullMatches.length > 0) {
      fullMatches.sort((a, b) => b.vNorm.length - a.vNorm.length);
      return { venue: fullMatches[0].venue, matchedPhrase: fullMatches[0].vNorm };
    }

    // Tier 2: Comma-separated venue segment match (e.g., "MCG", "Melbourne", "Wankhede Stadium", "New York")
    const segMatches: Array<{ venue: string; segRaw: string; segNorm: string }> = [];
    for (const v of activeVenues) {
      for (const rawSeg of v.split(",")) {
        const segRaw = rawSeg.trim();
        const segNorm = normalizeForMatch(segRaw);
        if (!segNorm) continue;
        const segTokens = segNorm.split(" ").filter(Boolean);
        const hasDistinctive = segTokens.some(
          (t) =>
            !VENUE_GENERIC_WORDS.has(t) &&
            !QUERY_STOPWORDS.has(t) &&
            !excludedTokens.has(t)
        );
        if (!hasDistinctive) continue;
        if (segTokens.length === 1 && segTokens[0].length < 3) continue;
        const re = new RegExp(`(?:^|\\s)${escapeRegex(segNorm)}(?:\\s|$)`);
        if (re.test(queryNorm)) {
          segMatches.push({ venue: v, segRaw, segNorm });
        }
      }
    }
    if (segMatches.length > 0) {
      segMatches.sort((a, b) => b.segNorm.length - a.segNorm.length);
      const topNorm = segMatches[0].segNorm;
      const topGroup = segMatches.filter((m) => m.segNorm === topNorm);
      const distinctVenues = Array.from(new Set(topGroup.map((m) => m.venue)));
      if (distinctVenues.length === 1) {
        return { venue: distinctVenues[0], matchedPhrase: topNorm };
      }
      return { venue: topGroup[0].segRaw, matchedPhrase: topNorm };
    }
  }

  // Tier 3: Preposition-anchored phrase ("at Wankhede", "in Mumbai", "at Eden Gardens")
  const prepRe =
    /(?:^|\s)(at|in|on)\s+(?:the\s+)?(.+?)(?=\s+(?:in|during|for|against|vs\.?|versus|facing|across|over|on|at|with|and|powerplay|power\s*play|pp|middle|death|slog|final|opening|t20i?s?|it20s?|odis?|one-days?|tests?|test\s+match(?:es)?)\b|[?.!,;:]+|$)/gi;
  for (const m of query.matchAll(prepRe)) {
    const prep = m[1].toLowerCase();
    const rawPhrase = m[2].trim();
    const phraseNorm = normalizeForMatch(rawPhrase);
    if (!phraseNorm) continue;
    const phraseTokens = phraseNorm
      .split(" ")
      .filter((t) => t.length > 0 && !QUERY_STOPWORDS.has(t));
    if (phraseTokens.length === 0) continue;

    const meaningfulTokens = phraseTokens.filter(
      (t) =>
        t.length >= 3 &&
        !VENUE_GENERIC_WORDS.has(t) &&
        !excludedTokens.has(t) &&
        !/^\d+$/.test(t)
    );
    if (meaningfulTokens.length === 0) continue;

    const matchingVenues = activeVenues.filter((v) => {
      const vTokens = new Set(normalizeForMatch(v).split(" ").filter(Boolean));
      return phraseTokens.every((pt) => vTokens.has(pt));
    });

    if (matchingVenues.length === 1) {
      return { venue: matchingVenues[0], matchedPhrase: phraseNorm };
    }
    if (matchingVenues.length > 1) {
      return { venue: rawPhrase, matchedPhrase: phraseNorm };
    }

    const rawPhraseTokens = phraseNorm.split(" ").filter(Boolean);
    if (
      prep === "at" &&
      phraseTokens.length <= 6 &&
      !rawPhraseTokens.some(
        (t) => AT_NON_VENUE_TOKENS.has(t) || /^\d+(?:st|nd|rd|th)$/i.test(t)
      ) &&
      !phraseTokens.every((t) => excludedTokens.has(t)) &&
      !CRICKET_DOMAIN_KEYWORDS.includes(phraseNorm)
    ) {
      return { venue: rawPhrase, matchedPhrase: phraseNorm };
    }
  }

  // Tier 4: Distinctive un-anchored venue token (>= 5 chars, non-generic, non-player)
  if (activeVenues.length > 0) {
    const tokenToVenues = new Map<string, Set<string>>();
    for (const v of activeVenues) {
      for (const tok of normalizeForMatch(v).split(" ").filter(Boolean)) {
        if (
          tok.length >= 5 &&
          !VENUE_GENERIC_WORDS.has(tok) &&
          !QUERY_STOPWORDS.has(tok) &&
          !excludedTokens.has(tok)
        ) {
          let set = tokenToVenues.get(tok);
          if (!set) {
            set = new Set<string>();
            tokenToVenues.set(tok, set);
          }
          set.add(v);
        }
      }
    }

    const queryTokens = queryNorm.split(" ").filter(Boolean);
    const venueScores = new Map<string, { score: number; tokens: string[] }>();
    for (const qt of queryTokens) {
      const venuesForTok = tokenToVenues.get(qt);
      if (!venuesForTok) continue;
      for (const v of venuesForTok) {
        const entry = venueScores.get(v) ?? { score: 0, tokens: [] };
        entry.score += 1;
        if (!entry.tokens.includes(qt)) entry.tokens.push(qt);
        venueScores.set(v, entry);
      }
    }
    if (venueScores.size > 0) {
      const sorted = Array.from(venueScores.entries()).sort(
        (a, b) => b[1].score - a[1].score || b[0].length - a[0].length
      );
      const topScore = sorted[0][1].score;
      const tied = sorted.filter((entry) => entry[1].score === topScore);
      if (tied.length === 1) {
        return {
          venue: tied[0][0],
          matchedPhrase: tied[0][1].tokens.join(" "),
        };
      }
    }
  }

  return null;
}

async function resolveKnownBowlerOverCategory(
  cleanRight: string,
  bowlers: string[],
  db?: Db
): Promise<string | null> {
  const norm = normalizeForMatch(cleanRight);
  if (!norm) return null;
  const tokens = norm.split(" ").filter(Boolean);
  if (tokens.every((t) => BOWLING_CATEGORY_TERMS.has(t))) {
    return null;
  }

  const direct = await resolvePlayerName(cleanRight, "bowler", db);
  if (
    direct.matched &&
    direct.canonicalName &&
    (direct.matchType === "exact" ||
      direct.matchType === "alias" ||
      direct.matchType === "initial_surname" ||
      (direct.matchType === "token" && tokens.length >= 2))
  ) {
    return direct.canonicalName;
  }

  const ranked = rankPlayersInText(cleanRight, bowlers);
  if (
    ranked.length > 0 &&
    (ranked[0].tier === "exact_full" ||
      ranked[0].tier === "all_tokens" ||
      ranked[0].tier === "initial_surname")
  ) {
    return ranked[0].player;
  }

  return null;
}

function stripLeadingFiller(text: string): string {
  let current = text.trim();
  const fillerRe =
    /^(?:how\s+(?:does|did|has|is|are|do)|what\s+(?:are|is)(?:\s+(?:the\s+)?(?:(?:batting|bowling)\s+)?(?:stats|statistics|numbers|records?|performance|profile|economy|average|strike\s+rate)(?:\s+(?:for|of|on))?)?|(?:(?:batting|bowling)\s+)?(?:stats|statistics|numbers|records?|performance|profile)\s+(?:for|of|on)|(?:this\s+)?tests?|compare|analyze|check|give\s+me(?:\s+(?:the\s+)?(?:(?:batting|bowling)\s+)?(?:stats|numbers|records?)(?:\s+(?:for|of|on))?)?|show(?:\s+me)?(?:\s+(?:the\s+)?(?:(?:batting|bowling)\s+)?(?:stats|numbers|records?)(?:\s+(?:for|of|on))?)?|please\s+tell\s+me(?:\s+about)?|tell\s+me(?:\s+about)?|the|of|for|about|on)\s+/i;
  let prev = "";
  while (current !== prev) {
    prev = current;
    current = current.replace(fillerRe, "").trim();
  }
  return current;
}

function stripSlotModifiers(text: string, matchedVenuePhrase?: string): string {
  let current = stripLeadingFiller(text)
    .replace(/['’]s\b/gi, "")
    .replace(
      /\b(?:stats|statistics|numbers|records?|matchup|profile|perform|performs|performed|score|scores|scored|bat|bats|batting|bowl|bowls|bowling|play|plays|played|playd|do)\b/gi,
      " "
    )
    .replace(
      /\s*\b(?:in\s+the\s+.*|(?:in|over|during|for|across|from|between|within)\s+(?:the\s+)?(?:(?:last|past)\s+\d+\s+(?:years?|months?|seasons?|days?)|(?:this|last|past|current|previous)\s+(?:year|season)|(?:(?:psl|t20|odi|test)\s+)?(?:19|20)\d{2}|powerplay|power\s*play|pp|middle(?:\s+overs?|\s+phase)?|death(?:\s+overs?|\s+phase)?|slog(?:\s+overs?)?|final(?:\s+overs?)?|opening\s+overs?|t20i?s?|it20s?|odis?|one-days?|tests?|test\s+match(?:es)?|cricket)\b.*|\bsince\s+(?:19|20)\d{2}\b.*)$/i,
      ""
    );

  if (matchedVenuePhrase) {
    const tokens = matchedVenuePhrase
      .split(/\s+/)
      .filter(Boolean)
      .map(escapeRegex);
    if (tokens.length > 0) {
      const venuePattern = tokens.join("[\\s,.-]+");
      current = current.replace(
        new RegExp(`\\s*\\b(?:at|in|on)\\s+(?:the\\s+)?${venuePattern}\\b.*$`, "i"),
        ""
      );
    }
  }

  current = current
    .replace(/[?.!,;:]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  return stripLeadingFiller(current)
    .replace(/[?.!,;:]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const CONCAT_VERB_SUFFIX_RE =
  /^([a-z]{4,}?)(?:played|playd|plays|play|batted|batting|bats|bat|bowled|bowling|bowls|bowl|scored|scores|score|performed|performs|perform|stats|stat)$/i;

async function resolveWithConcatFallback(
  rawQuery: string,
  role: "batter" | "bowler" | "any",
  db?: Db
) {
  const direct = await resolvePlayerName(rawQuery, role, db);
  if (direct.matched) return direct;

  const cleaned = stripSlotModifiers(rawQuery).replace(
    /\s+\b(?:in|during|since|from|over|for|across)\b.*$/i,
    ""
  ).trim();

  if (cleaned && cleaned.toLowerCase() !== rawQuery.trim().toLowerCase()) {
    const cleanedMatch = await resolvePlayerName(cleaned, role, db);
    if (cleanedMatch.matched) return cleanedMatch;
  }

  const candidateToken = (cleaned || rawQuery).trim();
  const concatMatch = candidateToken.match(CONCAT_VERB_SUFFIX_RE);
  if (concatMatch && concatMatch[1]) {
    const prefixMatch = await resolvePlayerName(concatMatch[1], role, db);
    if (prefixMatch.matched) return prefixMatch;
  }

  return direct;
}

async function resolveVsSlot(
  rawSide: string,
  cleanSide: string,
  role: "batter" | "bowler",
  pool: string[],
  db?: Db
): Promise<string> {
  if (cleanSide) {
    const direct = await resolveWithConcatFallback(cleanSide, role, db);
    if (direct.matched && direct.canonicalName) {
      return direct.canonicalName;
    }
  }

  const ranked = rankPlayersInText(rawSide, pool);
  if (ranked.length > 0) {
    const top = ranked[0];
    if (
      top.tier === "exact_full" ||
      top.tier === "all_tokens" ||
      top.tier === "initial_surname"
    ) {
      return top.player;
    }
    const cleanTokens = normalizeForMatch(cleanSide)
      .split(" ")
      .filter((t) => t.length > 0 && !QUERY_STOPWORDS.has(t));
    if (cleanTokens.length <= 1) {
      return top.player;
    }
  }

  return cleanSide || rawSide;
}

async function deterministicIntentFallback(
  query: string,
  db?: Db
): Promise<{ intent: QueryIntent; rawEntities: RawExtractedEntities }> {
  const trimmed = query.trim();
  const lower = trimmed.toLowerCase();

  if (isOutOfScopeQuery(trimmed)) {
    return { intent: "out_of_scope", rawEntities: {} };
  }

  const cache = await getCanonicalPlayers(db);
  const filters = extractFiltersFromText(trimmed);

  const allPlayerTokens = new Set<string>();
  for (const player of cache.allPlayers) {
    for (const tok of normalizeForMatch(player).split(" ").filter(Boolean)) {
      allPlayerTokens.add(tok);
    }
  }
  const matchedVenue = extractVenueMatch(trimmed, cache.venues, allPlayerTokens);
  if (matchedVenue) {
    filters.venue = matchedVenue.venue;
  }

  // Detect dataset-wide leaderboard queries before vs-slot splitting so "Which batters have highest SR against spin..." stays a leaderboard
  const lbEarly = extractLeaderboardParamsFromText(trimmed);
  if (lbEarly.isLeaderboard) {
    const hasPluralGroupCue =
      /\b(batters|batsmen|bowlers|players|anyone|everyone|who\s+(?:has|have)|which\s+(?:batters?|batsm[ae]n|bowlers?|players?))\b/i.test(
        lower
      );
    const hasNoNamedPlayer = rankPlayersInText(trimmed, cache.allPlayers).length === 0;
    if (hasPluralGroupCue || hasNoNamedPlayer) {
      return {
        intent: "leaderboard",
        rawEntities: {
          ...filters,
          leaderboardRole: lbEarly.leaderboardRole,
          metric: lbEarly.metric,
          sortOrder: lbEarly.sortOrder,
          minMatches: lbEarly.minMatches,
          minBalls: lbEarly.minBalls,
          limit: lbEarly.limit,
        },
      };
    }
  }

  // Check explicit "X vs/against/facing Y" with strict positional slot resolution
  const vsMatch = trimmed.match(/(.+?)\s+(?:vs\.?|versus|against|facing)\s+(.+)/i);
  if (vsMatch) {
    const rawLeft = vsMatch[1].trim();
    const rawRight = vsMatch[2].trim();

    const cleanLeft = stripSlotModifiers(rawLeft, matchedVenue?.matchedPhrase);
    const cleanRight = stripSlotModifiers(rawRight, matchedVenue?.matchedPhrase);

    const rightFilters = extractFiltersFromText(rawRight);
    const isCategoryInRight = Boolean(
      rightFilters.bowlerArm ||
        rightFilters.bowlerStyle ||
        /\b(left|right|pace|spin|seamers?|spinners?)\b/i.test(rawRight)
    );

    const hasBowlingCueInLeft = /\bbowl(?:s|ing|ed)?\b/i.test(rawLeft);

    if (hasBowlingCueInLeft) {
      const candidateBowler = await resolveVsSlot(
        rawLeft,
        cleanLeft,
        "bowler",
        cache.bowlers,
        db
      );

      const rightNormTokens = normalizeForMatch(cleanRight)
        .split(" ")
        .filter(Boolean);
      const isPureCategoryOrBatterDescriptor =
        rightNormTokens.length > 0 &&
        rightNormTokens.every((t) => BOWLING_AND_BATTER_CATEGORY_TERMS.has(t));

      if (isPureCategoryOrBatterDescriptor) {
        return {
          intent: "bowler_profile",
          rawEntities: {
            phase: filters.phase,
            competition: filters.competition,
            format: filters.format,
            venue: filters.venue,
            dateFrom: filters.dateFrom,
            dateTo: filters.dateTo,
            bowler: candidateBowler,
          },
        };
      }

      const candidateBatter = await resolveVsSlot(
        rawRight,
        cleanRight,
        "batter",
        cache.batters,
        db
      );
      return {
        intent: "matchup",
        rawEntities: {
          phase: filters.phase,
          format: filters.format,
          dateFrom: filters.dateFrom,
          dateTo: filters.dateTo,
          batter: candidateBatter,
          bowler: candidateBowler,
        },
      };
    }

    if (isCategoryInRight) {
      const knownBowler = await resolveKnownBowlerOverCategory(
        cleanRight,
        cache.bowlers,
        db
      );
      if (knownBowler) {
        const candidateBatter = await resolveVsSlot(
          rawLeft,
          cleanLeft,
          "batter",
          cache.batters,
          db
        );
        const outsideBowlerFilters = extractFiltersFromText(rawLeft);
        return {
          intent: "matchup",
          rawEntities: {
            phase: filters.phase,
            competition: filters.competition,
            format: filters.format,
            dateFrom: filters.dateFrom,
            dateTo: filters.dateTo,
            bowlerArm: outsideBowlerFilters.bowlerArm,
            bowlerStyle: outsideBowlerFilters.bowlerStyle,
            batter: candidateBatter,
            bowler: knownBowler,
          },
        };
      }

      const candidateBatter = await resolveVsSlot(
        rawLeft,
        cleanLeft,
        "batter",
        cache.batters,
        db
      );
      return {
        intent: "batter_profile",
        rawEntities: { ...filters, batter: candidateBatter },
      };
    }

    const [candidateBatter, candidateBowler] = await Promise.all([
      resolveVsSlot(rawLeft, cleanLeft, "batter", cache.batters, db),
      resolveVsSlot(rawRight, cleanRight, "bowler", cache.bowlers, db),
    ]);
    const outsideBowlerFilters = extractFiltersFromText(rawLeft);

    return {
      intent: "matchup",
      rawEntities: {
        phase: filters.phase,
        competition: filters.competition,
        format: filters.format,
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        bowlerArm: outsideBowlerFilters.bowlerArm,
        bowlerStyle: outsideBowlerFilters.bowlerStyle,
        batter: candidateBatter,
        bowler: candidateBowler,
      },
    };
  }

  // Non-vs queries: rank player matches by specificity instead of pool alphabetical order
  const rawRankedBatters = rankPlayersInText(trimmed, cache.batters);
  const rawRankedBowlers = rankPlayersInText(trimmed, cache.bowlers);

  const combinedHighTierIndices = new Set<number>();
  for (const m of rawRankedBatters) {
    if (m.tier !== "single_token") {
      for (const idx of m.matchedTokenIndices) combinedHighTierIndices.add(idx);
    }
  }
  for (const m of rawRankedBowlers) {
    if (m.tier !== "single_token") {
      for (const idx of m.matchedTokenIndices) combinedHighTierIndices.add(idx);
    }
  }

  const rankedBatters = filterSupersededSingleTokens(
    rawRankedBatters,
    combinedHighTierIndices
  );
  const rankedBowlers = filterSupersededSingleTokens(
    rawRankedBowlers,
    combinedHighTierIndices
  );
  const foundBatters = rankedBatters.map((m) => m.player);
  const foundBowlers = rankedBowlers.map((m) => m.player);

  // Extract hypothetical unknown player names (including lowercase) for patterns like "how does xyzz perform?"
  const performMatch = trimmed.match(
    /(?:how\s+(?:does|did|has)\s+|stats\s+for\s+|analyze\s+|show\s+(?:me\s+)?(?:stats\s+for\s+)?)([a-zA-Z][a-zA-Z0-9.-]*(?:\s+[a-zA-Z][a-zA-Z0-9.-]*){0,3}?)(?=\s+(?:perform|score|bat|bowl|play|do|in|against|vs|facing|during|for|across|over|on|at)\b|[?.!,;:]|$)/i
  );
  const extractedCandidate = performMatch?.[1]
    ? performMatch[1]
        .replace(/['’]s\b/gi, "")
        .replace(/[?.!,;:]+$/g, "")
        .trim()
    : "";
  const hasExtractedCandidate = Boolean(
    extractedCandidate &&
      !extractedCandidate
        .toLowerCase()
        .split(/\s+/)
        .every((w) => QUERY_STOPWORDS.has(w))
  );

  // Check alias tokens when at least one side lacks a high-tier match OR both top slots point to the same all-rounder
  const hasHighTierBatter =
    rankedBatters.length > 0 &&
    rankedBatters[0].tier !== "single_token";
  const hasHighTierBowler =
    rankedBowlers.length > 0 &&
    rankedBowlers[0].tier !== "single_token";
  const sameTopAllRounder =
    hasHighTierBatter &&
    hasHighTierBowler &&
    rankedBatters[0].player === rankedBowlers[0].player;
  const sharedAllRounder = sameTopAllRounder ? rankedBatters[0].player : null;

  if (!hasHighTierBatter || !hasHighTierBowler || sameTopAllRounder) {
    const rawTokens = normalizeForMatch(trimmed)
      .split(/\s+/)
      .filter(Boolean);

    const consumedIndices = new Set<number>();
    const aliasMatches: Array<{
      canonicalName: string;
      roleFound: "batter" | "bowler" | "both";
      position: number;
    }> = [];

    // 1. Check 2-token adjacent bigrams FIRST (before highTierTokenSet marks tokens),
    //    so "king babar" claims "king" + "babar" in "king babar azam",
    //    while keeping stopwords in rawTokens prevents false bigrams across "and" ("king and babar").
    for (let i = 0; i < rawTokens.length - 1; i++) {
      if (consumedIndices.has(i) || consumedIndices.has(i + 1)) continue;
      const cand = `${rawTokens[i]} ${rawTokens[i + 1]}`;
      const aliasMatch = await resolvePlayerName(cand, "any", db);
      if (
        aliasMatch.matched &&
        aliasMatch.canonicalName &&
        (aliasMatch.matchType === "alias" || aliasMatch.matchType === "exact")
      ) {
        consumedIndices.add(i);
        consumedIndices.add(i + 1);
        aliasMatches.push({
          canonicalName: aliasMatch.canonicalName,
          roleFound: aliasMatch.roleFound ?? "batter",
          position: i,
        });
      }
    }

    // 2. Now mark tokens belonging to high-tier matches so remaining fragments (e.g., "azam")
    //    cannot trigger spurious single-token alias lookups.
    const highTierTokenSet = new Set<string>();
    for (const m of rankedBatters) {
      if (m.tier !== "single_token") {
        for (const idx of m.matchedTokenIndices) consumedIndices.add(idx);
        for (const t of normalizeForMatch(m.player).split(" ").filter(Boolean)) {
          highTierTokenSet.add(t);
        }
      }
    }
    for (const m of rankedBowlers) {
      if (m.tier !== "single_token") {
        for (const idx of m.matchedTokenIndices) consumedIndices.add(idx);
        for (const t of normalizeForMatch(m.player).split(" ").filter(Boolean)) {
          highTierTokenSet.add(t);
        }
      }
    }
    for (let i = 0; i < rawTokens.length; i++) {
      if (highTierTokenSet.has(rawTokens[i])) {
        consumedIndices.add(i);
      }
    }

    // 3. Check remaining unconsumed non-stopword single tokens
    for (let i = 0; i < rawTokens.length; i++) {
      if (consumedIndices.has(i)) continue;
      if (rawTokens[i].length < 2 || QUERY_STOPWORDS.has(rawTokens[i])) continue;
      const aliasMatch = await resolvePlayerName(rawTokens[i], "any", db);
      if (
        aliasMatch.matched &&
        aliasMatch.canonicalName &&
        (aliasMatch.matchType === "alias" || aliasMatch.matchType === "exact")
      ) {
        consumedIndices.add(i);
        aliasMatches.push({
          canonicalName: aliasMatch.canonicalName,
          roleFound: aliasMatch.roleFound ?? "batter",
          position: i,
        });
      }
    }

    let batterPromoted = hasHighTierBatter && !sameTopAllRounder;
    let bowlerPromoted = hasHighTierBowler && !sameTopAllRounder;
    const sharedPosition = sameTopAllRounder
      ? (rankedBatters[0].matchedTokenIndices[0] ?? 0)
      : 0;

    // Pass 1: Prioritize dedicated roles ("batter" or "bowler") before "both" all-rounders
    for (const match of aliasMatches) {
      if (match.roleFound === "batter" && !batterPromoted) {
        const idx = foundBatters.indexOf(match.canonicalName);
        if (idx > 0) foundBatters.splice(idx, 1);
        if (idx !== 0) foundBatters.unshift(match.canonicalName);
        batterPromoted = true;
        if (sameTopAllRounder && foundBowlers[0] === sharedAllRounder) {
          bowlerPromoted = true;
        }
      } else if (match.roleFound === "bowler" && !bowlerPromoted) {
        const idx = foundBowlers.indexOf(match.canonicalName);
        if (idx > 0) foundBowlers.splice(idx, 1);
        if (idx !== 0) foundBowlers.unshift(match.canonicalName);
        bowlerPromoted = true;
        if (sameTopAllRounder && foundBatters[0] === sharedAllRounder) {
          batterPromoted = true;
        }
      }
    }

    // Pass 2: Assign "both" all-rounders to remaining open slots
    for (const match of aliasMatches) {
      if (match.roleFound !== "both") continue;
      if (sameTopAllRounder && match.canonicalName === sharedAllRounder) continue;

      if (sameTopAllRounder && !batterPromoted && !bowlerPromoted) {
        if (match.position < sharedPosition) {
          const idx = foundBatters.indexOf(match.canonicalName);
          if (idx > 0) foundBatters.splice(idx, 1);
          if (idx !== 0) foundBatters.unshift(match.canonicalName);
        } else {
          const idx = foundBowlers.indexOf(match.canonicalName);
          if (idx > 0) foundBowlers.splice(idx, 1);
          if (idx !== 0) foundBowlers.unshift(match.canonicalName);
        }
        batterPromoted = true;
        bowlerPromoted = true;
      } else if (!batterPromoted && !bowlerPromoted && aliasMatches.length === 1) {
        const bIdx = foundBatters.indexOf(match.canonicalName);
        if (bIdx > 0) foundBatters.splice(bIdx, 1);
        if (bIdx !== 0) foundBatters.unshift(match.canonicalName);
        const bwIdx = foundBowlers.indexOf(match.canonicalName);
        if (bwIdx > 0) foundBowlers.splice(bwIdx, 1);
        if (bwIdx !== 0) foundBowlers.unshift(match.canonicalName);
        batterPromoted = true;
        bowlerPromoted = true;
      } else if (!batterPromoted) {
        const idx = foundBatters.indexOf(match.canonicalName);
        if (idx > 0) foundBatters.splice(idx, 1);
        if (idx !== 0) foundBatters.unshift(match.canonicalName);
        batterPromoted = true;
      } else if (!bowlerPromoted) {
        const idx = foundBowlers.indexOf(match.canonicalName);
        if (idx > 0) foundBowlers.splice(idx, 1);
        if (idx !== 0) foundBowlers.unshift(match.canonicalName);
        bowlerPromoted = true;
      }
    }

    // Pass 3 (disjoint fallback): if sameTopAllRounder is still unsplit, check rankedBatters/rankedBowlers
    if (sameTopAllRounder && !batterPromoted && !bowlerPromoted) {
      const sharedIndices = new Set(rankedBatters[0].matchedTokenIndices);
      const altBatterHigh = rankedBatters.find(
        (m) =>
          m.tier !== "single_token" &&
          m.player !== sharedAllRounder &&
          m.matchedTokenIndices.every((idx) => !sharedIndices.has(idx))
      );
      const altBowlerHigh = rankedBowlers.find(
        (m) =>
          m.tier !== "single_token" &&
          m.player !== sharedAllRounder &&
          m.matchedTokenIndices.every((idx) => !sharedIndices.has(idx))
      );
      if (altBatterHigh) {
        const idx = foundBatters.indexOf(altBatterHigh.player);
        if (idx > 0) foundBatters.splice(idx, 1);
        if (idx !== 0) foundBatters.unshift(altBatterHigh.player);
      } else if (altBowlerHigh) {
        const idx = foundBowlers.indexOf(altBowlerHigh.player);
        if (idx > 0) foundBowlers.splice(idx, 1);
        if (idx !== 0) foundBowlers.unshift(altBowlerHigh.player);
      } else {
        const isValidSingleFallback = (m: RankedPlayerMatch) =>
          m.player !== sharedAllRounder &&
          m.matchedTokenIndices.every((idx) => !sharedIndices.has(idx)) &&
          m.matchedTokenIndices.some(
            (idx) => rawTokens[idx] && !QUERY_STOPWORDS.has(rawTokens[idx])
          );

        const singleBatter = rankedBatters.find(isValidSingleFallback);
        const singleBowler = rankedBowlers.find(isValidSingleFallback);
        const dedicatedBatter =
          singleBatter && !cache.bowlers.includes(singleBatter.player)
            ? singleBatter
            : undefined;
        const dedicatedBowler =
          singleBowler && !cache.batters.includes(singleBowler.player)
            ? singleBowler
            : undefined;

        if (dedicatedBatter) {
          const idx = foundBatters.indexOf(dedicatedBatter.player);
          if (idx > 0) foundBatters.splice(idx, 1);
          if (idx !== 0) foundBatters.unshift(dedicatedBatter.player);
        } else if (dedicatedBowler) {
          const idx = foundBowlers.indexOf(dedicatedBowler.player);
          if (idx > 0) foundBowlers.splice(idx, 1);
          if (idx !== 0) foundBowlers.unshift(dedicatedBowler.player);
        } else {
          const dualCandidate = singleBatter ?? singleBowler;
          if (dualCandidate) {
            if (dualCandidate.position < rankedBatters[0].position) {
              const idx = foundBatters.indexOf(dualCandidate.player);
              if (idx > 0) foundBatters.splice(idx, 1);
              if (idx !== 0) foundBatters.unshift(dualCandidate.player);
            } else {
              const idx = foundBowlers.indexOf(dualCandidate.player);
              if (idx > 0) foundBowlers.splice(idx, 1);
              if (idx !== 0) foundBowlers.unshift(dualCandidate.player);
            }
          }
        }
      }
    }
  }

  const hasCricketKeyword = CRICKET_DOMAIN_KEYWORDS.some((kw) => lower.includes(kw));
  if (
    !hasCricketKeyword &&
    foundBatters.length === 0 &&
    foundBowlers.length === 0 &&
    !hasExtractedCandidate
  ) {
    return { intent: "out_of_scope", rawEntities: {} };
  }

  // Check bowling-only intent (e.g., "Jasprit Bumrah death overs economy" or primary bowler without batting cues)
  const bowlingSignal = /\b(economy|econ|rpo|overs|wickets?|wkts?|bowling|bowls|conceded|dot ball)\b/i.test(lower);
  const battingSignal = /\b(bat(?:ting|ted|s|ter)?|runs|strike\s*rate|sr|fours?|4s|sixes|6s|scoring|scored)\b/i.test(lower);
  const isSinglePrimaryBowler =
    foundBowlers.length > 0 &&
    (foundBatters.length === 0 ||
      (foundBatters[0] === foundBowlers[0] &&
        !battingSignal &&
        cache.primaryRole?.[foundBowlers[0]] === "bowler"));
  if (
    isSinglePrimaryBowler ||
    (bowlingSignal && foundBowlers.length > 0 && !filters.bowlerArm && !filters.bowlerStyle)
  ) {
    return {
      intent: "bowler_profile",
      rawEntities: {
        phase: filters.phase,
        competition: filters.competition,
        format: filters.format,
        venue: filters.venue,
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        bowler: foundBowlers[0],
      },
    };
  }

  if (foundBatters.length > 0 && foundBowlers.length > 0 && foundBatters[0] !== foundBowlers[0]) {
    return {
      intent: "matchup",
      rawEntities: {
        phase: filters.phase,
        competition: filters.competition,
        format: filters.format,
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        batter: foundBatters[0],
        bowler: foundBowlers[0],
      },
    };
  }

  if (foundBatters.length > 0) {
    return {
      intent: "batter_profile",
      rawEntities: { ...filters, batter: foundBatters[0] },
    };
  }

  if (hasExtractedCandidate) {
    if (bowlingSignal) {
      return {
        intent: "bowler_profile",
        rawEntities: { ...filters, bowler: extractedCandidate },
      };
    }
    return {
      intent: "batter_profile",
      rawEntities: { ...filters, batter: extractedCandidate },
    };
  }

  if (hasCricketKeyword) {
    const lb = extractLeaderboardParamsFromText(trimmed);
    if (lb.isLeaderboard) {
      return {
        intent: "leaderboard",
        rawEntities: {
          ...filters,
          leaderboardRole: lb.leaderboardRole,
          metric: lb.metric,
          sortOrder: lb.sortOrder,
          minMatches: lb.minMatches,
          minBalls: lb.minBalls,
          limit: lb.limit,
        },
      };
    }

    // Cricket query but no identifiable player token
    return {
      intent: bowlingSignal ? "bowler_profile" : "batter_profile",
      rawEntities: { ...filters },
    };
  }

  return { intent: "out_of_scope", rawEntities: {} };
}

function buildDeterministicBrief(state: TacticalState, datasetSource: DatasetSource): string {
  const res = state.aggregationResult;
  if (!res || res.summary.totalDeliveries === 0) {
    const subjectParts = [
      state.resolvedEntities.batter,
      state.resolvedEntities.bowler ? `vs ${state.resolvedEntities.bowler}` : undefined,
      state.resolvedEntities.bowlerArm ? `${state.resolvedEntities.bowlerArm}-arm` : undefined,
      state.resolvedEntities.bowlerStyle,
      state.resolvedEntities.phase ? `in ${state.resolvedEntities.phase}` : undefined,
      state.resolvedEntities.competition ? `in ${state.resolvedEntities.competition}` : undefined,
      state.resolvedEntities.format ? `(${state.resolvedEntities.format})` : undefined,
      state.resolvedEntities.venue ? `at ${state.resolvedEntities.venue}` : undefined,
      state.resolvedEntities.dateFrom || state.resolvedEntities.dateTo
        ? `(${state.resolvedEntities.dateFrom ?? "start"} to ${state.resolvedEntities.dateTo ?? "latest"})`
        : undefined,
    ]
      .filter(Boolean)
      .join(" ");
    return `No deliveries matched ${subjectParts || "the requested filters"} in the current ${datasetSource}.`;
  }

  const s = res.summary;
  const sampleNote = res.isSmallSample
    ? ` Note: this is a small sample (${res.mode === "bowler_profile" ? s.legalBowlerBalls : s.ballsFaced} balls, fewer than 30).`
    : "";
  const dateText =
    res.subject.dateFrom || res.subject.dateTo
      ? ` (${res.subject.dateFrom ?? "start"} to ${res.subject.dateTo ?? "latest"})`
      : "";

  if (res.mode === "leaderboard") {
    const entries = res.leaderboard ?? [];
    if (entries.length === 0) {
      return `No players met the qualifying criteria${dateText} in the current ${datasetSource}.`;
    }
    const meta = res.leaderboardMeta;
    const metricLabel = meta?.metric.replace(/_/g, " ") ?? "rank";
    const thresholdParts = [
      meta?.minMatches ? `min ${meta.minMatches} matches` : undefined,
      meta?.minBalls ? `min ${meta.minBalls} balls` : undefined,
    ]
      .filter(Boolean)
      .join(", ");
    const thresholdText = thresholdParts ? ` (${thresholdParts})` : "";
    const topThree = entries
      .slice(0, 3)
      .map((e) => {
        const val =
          meta?.metric === "average"
            ? e.average ?? "N/A"
            : meta?.metric === "strike_rate"
            ? e.strikeRate
            : meta?.metric === "economy"
            ? e.economy
            : meta?.metric === "wickets"
            ? e.dismissals
            : meta?.metric === "dot_ball_pct"
            ? `${e.dotBallPct}%`
            : meta?.metric === "sixes"
            ? e.sixes
            : meta?.metric === "fours"
            ? e.fours
            : e.runs;
        return `#${e.rank} ${e.player} (${val}, ${e.matches} matches)`;
      })
      .join("; ");
    return `Top ${meta?.role ?? "player"}s by ${metricLabel}${thresholdText}${dateText}: ${topThree}.`;
  }

  if (res.mode === "bowler_profile") {
    const avgText = s.bowlingAverage !== null ? ` at an average of ${s.bowlingAverage}` : "";
    const srText = s.bowlingStrikeRate !== null ? ` and strike rate of ${s.bowlingStrikeRate}` : "";
    const venueText = res.subject.venue ? ` at ${res.subject.venue}` : "";
    return `${res.subject.bowler}${venueText}${dateText} has bowled ${s.overs} overs (${s.legalBowlerBalls} legal balls), conceding ${s.runs} runs and taking ${s.bowlerWickets} wickets${avgText}${srText} with an economy of ${s.bowlingEconomy} and ${s.dotBallPct}% dot balls.${sampleNote}`;
  }

  const target =
    res.mode === "matchup"
      ? `${res.subject.batter} against ${res.subject.bowler}`
      : [
          res.subject.batter,
          res.subject.bowlerArm || res.subject.bowlerStyle
            ? `against ${[res.subject.bowlerArm ? `${res.subject.bowlerArm}-arm` : null, res.subject.bowlerStyle].filter(Boolean).join(" ")}`
            : null,
        ]
          .filter(Boolean)
          .join(" ");

  const phaseText = res.subject.phase ? ` in the ${res.subject.phase} phase` : "";
  const venueText = res.subject.venue ? ` at ${res.subject.venue}` : "";
  const avgText = s.battingAverage !== null ? `average ${s.battingAverage}` : "no dismissals (not out)";
  return `${target}${phaseText}${venueText}${dateText} has scored ${s.runs} runs off ${s.ballsFaced} balls (${s.dismissals} dismissals, ${avgText}) at a strike rate of ${s.battingStrikeRate}, hitting ${s.fours} fours and ${s.sixes} sixes with a ${s.dotBallPct}% dot-ball rate and ${s.boundaryPct}% boundary rate.${sampleNote}`;
}

export function buildTacticalGraph(
  db?: Db,
  overallStart = performance.now(),
  options?: { skipBriefSynthesis?: boolean }
) {
  logGeminiStartupOnce();
  async function classifyIntentNode(state: TacticalState) {
    const start = performance.now();
    let intent: QueryIntent = "out_of_scope";
    let rawEntities: RawExtractedEntities = {};
    let llmMode: "gemini" | "deterministic-fallback" = "deterministic-fallback";
    let fallbackReason: string | undefined;

    if (isOutOfScopeQuery(state.query)) {
      intent = "out_of_scope";
      rawEntities = {};
      llmMode = "deterministic-fallback";
      fallbackReason = "out_of_scope_guardrail";
    } else if (hasValidGeminiKey()) {
      const detPromise = deterministicIntentFallback(state.query, db);
      const det = await detPromise;
      const hasTacticalCue = TACTICAL_CUE_RE.test(state.query);
      const isClearDeterministic =
        hasTacticalCue &&
        det.intent !== "out_of_scope" &&
        (det.intent === "leaderboard" ||
          Boolean(det.rawEntities.batter || det.rawEntities.bowler));

      if (isClearDeterministic) {
        intent = det.intent;
        rawEntities = det.rawEntities;
        llmMode = "deterministic-fallback";
        fallbackReason = "deterministic_fastpath";
      } else {
        try {
          const todayIso = formatIsoDate(new Date());
          const model = getGeminiModel(180).withStructuredOutput(
            IntentClassificationSchema
          );
          const result = await withTimeout(
            model.invoke([
              {
                role: "system",
                content: `Guardrailed cricket classifier (today ${todayIso}). Never compute stats or SQL.
Strip verbs/typos/time from names ("babarplayd"->"Babar"). Populate dateFrom/dateTo YYYY-MM-DD when a time window/year is given. Never put leagues (PSL/IPL/BBL) in venue; only stadiums/cities. format="Test" only for Test cricket.
Intents: batter_profile, matchup, bowler_profile, leaderboard (extract leaderboardRole, metric, sortOrder, minMatches, minBalls, limit), out_of_scope (must include personal/biography trivia like height, age, wife, family, salary).`,
              },
              { role: "user", content: state.query },
            ]),
            2500
          );

          const deterministicFilters = extractFiltersFromText(state.query);
          const lbFallback = extractLeaderboardParamsFromText(state.query);
          const safeFormat =
            result.format === "Test" && deterministicFilters.format !== "Test"
              ? undefined
              : result.format;
          const safeVenue =
            result.venue &&
            /^(?:overall\s+)?(?:psl|ipl|bbl|cpl|bpl|sa20|ilt20|the\s+hundred|world\s+cup|asia\s+cup|champions\s+trophy|t20\s+world\s+cup)$/i.test(
              result.venue.trim()
            )
              ? undefined
              : result.venue;
          intent = result.intent;
          rawEntities = {
            batter: result.batter,
            bowler: result.bowler,
            bowlerArm: result.bowlerArm,
            bowlerStyle: result.bowlerStyle,
            phase: result.phase,
            competition: result.competition ?? deterministicFilters.competition,
            format: safeFormat,
            venue: safeVenue,
            dateFrom: result.dateFrom ?? deterministicFilters.dateFrom,
            dateTo: result.dateTo ?? deterministicFilters.dateTo,
            leaderboardRole: result.leaderboardRole ?? (intent === "leaderboard" ? lbFallback.leaderboardRole : undefined),
            metric: result.metric ?? (intent === "leaderboard" ? lbFallback.metric : undefined),
            sortOrder: result.sortOrder ?? (intent === "leaderboard" ? lbFallback.sortOrder : undefined),
            minMatches: result.minMatches ?? (intent === "leaderboard" ? lbFallback.minMatches : undefined),
            minBalls: result.minBalls ?? (intent === "leaderboard" ? lbFallback.minBalls : undefined),
            limit: result.limit ?? (intent === "leaderboard" ? lbFallback.limit : undefined),
          };
          llmMode = "gemini";
          fallbackReason = undefined;
        } catch (err) {
          intent = det.intent;
          rawEntities = det.rawEntities;
          llmMode = "deterministic-fallback";
          fallbackReason = classifyGeminiFallbackReason(err);
        }
      }
    } else {
      const fallback = await deterministicIntentFallback(state.query, db);
      intent = fallback.intent;
      rawEntities = fallback.rawEntities;
      llmMode = "deterministic-fallback";
      fallbackReason = "missing_key";
    }

    const latencyMs = Math.round(performance.now() - start);
    const step: TraceStep = {
      stage: "classify_intent",
      label: "Intent & Guardrail",
      status: intent === "out_of_scope" ? "failed" : "completed",
      latencyMs,
      detail:
        intent === "out_of_scope"
          ? "Out-of-scope query blocked before database access."
          : `Routed as ${intent} (${llmMode}).`,
    };

    return {
      intent,
      rawEntities,
      llmMode,
      status: intent === "out_of_scope" ? ("out_of_scope" as const) : ("success" as const),
      steps: [step],
    };
  }

  async function resolveEntitiesNode(state: TacticalState) {
    const start = performance.now();
    const resolved: ResolvedEntities = {
      bowlerArm: state.rawEntities.bowlerArm,
      bowlerStyle: state.rawEntities.bowlerStyle,
      phase: state.rawEntities.phase as MatchPhase | undefined,
      competition: state.rawEntities.competition,
      format: state.rawEntities.format,
      venue: state.rawEntities.venue,
      dateFrom: state.rawEntities.dateFrom,
      dateTo: state.rawEntities.dateTo,
      leaderboardRole: state.rawEntities.leaderboardRole,
      metric: state.rawEntities.metric,
      sortOrder: state.rawEntities.sortOrder,
      minMatches: state.rawEntities.minMatches,
      minBalls: state.rawEntities.minBalls,
      limit: state.rawEntities.limit,
    };

    let intent = state.intent;
    let toolName = "none";

    if (intent === "leaderboard") {
      resolved.leaderboardRole = state.rawEntities.leaderboardRole ?? "batter";
      resolved.metric =
        state.rawEntities.metric ??
        (resolved.leaderboardRole === "bowler" ? "wickets" : "runs");
      resolved.limit = state.rawEntities.limit ?? 10;
      toolName = "get_tactical_leaderboard";
    } else if (intent === "bowler_profile") {
      const targetBowler = state.rawEntities.bowler || state.rawEntities.batter;
      if (!targetBowler) {
        return failEntityResolution(
          start,
          resolved,
          "No bowler name was detected in the query."
        );
      }
      const match = await resolveWithConcatFallback(targetBowler, "bowler", db);
      if (!match.matched || !match.canonicalName) {
        return failEntityResolution(
          start,
          resolved,
          `Bowler "${targetBowler}" could not be matched to any player in the dataset.`
        );
      }
      resolved.bowler = match.canonicalName;
      toolName = "get_bowler_tactical_profile";
    } else if (intent === "matchup") {
      const rawBatter = state.rawEntities.batter;
      const rawBowler = state.rawEntities.bowler;
      if (!rawBatter || !rawBowler) {
        return failEntityResolution(
          start,
          resolved,
          "Head-to-head matchup queries require both a batter and a bowler."
        );
      }
      const [batterMatch, bowlerMatch] = await Promise.all([
        resolveWithConcatFallback(rawBatter, "batter", db),
        resolveWithConcatFallback(rawBowler, "bowler", db),
      ]);

      if (!batterMatch.matched || !batterMatch.canonicalName) {
        return failEntityResolution(
          start,
          resolved,
          `Batter "${rawBatter}" was not found in the dataset.`
        );
      }
      if (!bowlerMatch.matched || !bowlerMatch.canonicalName) {
        return failEntityResolution(
          start,
          resolved,
          `Bowler "${rawBowler}" was not found in the dataset.`
        );
      }
      resolved.batter = batterMatch.canonicalName;
      resolved.bowler = bowlerMatch.canonicalName;
      toolName = "get_matchup_stats";
    } else if (intent === "batter_profile") {
      const rawBatter = state.rawEntities.batter;
      if (!rawBatter) {
        // Check if a bowler was passed instead
        if (state.rawEntities.bowler) {
          const bowlerMatch = await resolveWithConcatFallback(
            state.rawEntities.bowler,
            "bowler",
            db
          );
          if (bowlerMatch.matched && bowlerMatch.canonicalName) {
            intent = "bowler_profile";
            resolved.bowler = bowlerMatch.canonicalName;
            toolName = "get_bowler_tactical_profile";
          } else {
            return failEntityResolution(
              start,
              resolved,
              `Player "${state.rawEntities.bowler}" was not found in the dataset.`
            );
          }
        } else {
          return failEntityResolution(
            start,
            resolved,
            "No player name was identified in the query. Please specify a batter or bowler."
          );
        }
      } else {
        const batterMatch = await resolveWithConcatFallback(rawBatter, "batter", db);
        if (batterMatch.matched && batterMatch.canonicalName) {
          resolved.batter = batterMatch.canonicalName;
          toolName = "get_batter_tactical_profile";
        } else {
          // If not found as batter and no batting-specific bowling filters, check bowler pool
          if (!resolved.bowlerArm && !resolved.bowlerStyle) {
            const bowlerMatch = await resolveWithConcatFallback(rawBatter, "bowler", db);
            if (bowlerMatch.matched && bowlerMatch.canonicalName) {
              intent = "bowler_profile";
              resolved.bowler = bowlerMatch.canonicalName;
              toolName = "get_bowler_tactical_profile";
            } else {
              return failEntityResolution(
                start,
                resolved,
                `Player "${rawBatter}" was not found in the dataset.`
              );
            }
          } else {
            return failEntityResolution(
              start,
              resolved,
              `Batter "${rawBatter}" was not found in the dataset.`
            );
          }
        }
      }
    }

    const latencyMs = Math.round(performance.now() - start);
    const step: TraceStep = {
      stage: "resolve_entities",
      label: "Entity Resolution",
      status: "completed",
      latencyMs,
      detail:
        intent === "leaderboard"
          ? `Resolved leaderboard (${resolved.leaderboardRole} by ${resolved.metric}) -> ${toolName}.`
          : `Resolved ${resolved.batter ?? ""}${resolved.batter && resolved.bowler ? " vs " : ""}${resolved.bowler ?? ""} -> ${toolName}.`,
    };

    return {
      intent,
      resolvedEntities: resolved,
      toolName,
      status: "success" as const,
      steps: [step],
    };
  }

  function failEntityResolution(
    start: number,
    resolved: ResolvedEntities,
    message: string
  ) {
    const latencyMs = Math.round(performance.now() - start);
    const step: TraceStep = {
      stage: "resolve_entities",
      label: "Entity Resolution",
      status: "failed",
      latencyMs,
      detail: message,
    };
    return {
      resolvedEntities: resolved,
      toolName: "none",
      status: "entity_not_found" as const,
      error: message,
      steps: [step],
    };
  }

  async function executeAggregationNode(state: TacticalState) {
    const start = performance.now();
    const args: Record<string, unknown> = {};

    if (state.toolName === "get_batter_tactical_profile") {
      args.batter = state.resolvedEntities.batter;
      if (state.resolvedEntities.bowlerArm) args.bowlerArm = state.resolvedEntities.bowlerArm;
      if (state.resolvedEntities.bowlerStyle) args.bowlerStyle = state.resolvedEntities.bowlerStyle;
      if (state.resolvedEntities.phase) args.phase = state.resolvedEntities.phase;
      if (state.resolvedEntities.competition) args.competition = state.resolvedEntities.competition;
      if (state.resolvedEntities.format) args.format = state.resolvedEntities.format;
      if (state.resolvedEntities.venue) args.venue = state.resolvedEntities.venue;
      if (state.resolvedEntities.dateFrom) args.dateFrom = state.resolvedEntities.dateFrom;
      if (state.resolvedEntities.dateTo) args.dateTo = state.resolvedEntities.dateTo;
    } else if (state.toolName === "get_matchup_stats") {
      args.batter = state.resolvedEntities.batter;
      args.bowler = state.resolvedEntities.bowler;
      if (state.resolvedEntities.phase) args.phase = state.resolvedEntities.phase;
      if (state.resolvedEntities.competition) args.competition = state.resolvedEntities.competition;
      if (state.resolvedEntities.format) args.format = state.resolvedEntities.format;
      if (state.resolvedEntities.dateFrom) args.dateFrom = state.resolvedEntities.dateFrom;
      if (state.resolvedEntities.dateTo) args.dateTo = state.resolvedEntities.dateTo;
    } else if (state.toolName === "get_bowler_tactical_profile") {
      args.bowler = state.resolvedEntities.bowler;
      if (state.resolvedEntities.phase) args.phase = state.resolvedEntities.phase;
      if (state.resolvedEntities.competition) args.competition = state.resolvedEntities.competition;
      if (state.resolvedEntities.format) args.format = state.resolvedEntities.format;
      if (state.resolvedEntities.venue) args.venue = state.resolvedEntities.venue;
      if (state.resolvedEntities.dateFrom) args.dateFrom = state.resolvedEntities.dateFrom;
      if (state.resolvedEntities.dateTo) args.dateTo = state.resolvedEntities.dateTo;
    } else if (state.toolName === "get_tactical_leaderboard") {
      args.role = state.resolvedEntities.leaderboardRole ?? "batter";
      args.metric = state.resolvedEntities.metric ?? "runs";
      if (state.resolvedEntities.sortOrder) args.sortOrder = state.resolvedEntities.sortOrder;
      if (state.resolvedEntities.minMatches) args.minMatches = state.resolvedEntities.minMatches;
      if (state.resolvedEntities.minBalls) args.minBalls = state.resolvedEntities.minBalls;
      if (state.resolvedEntities.limit) args.limit = state.resolvedEntities.limit;
      if (state.resolvedEntities.bowlerArm) args.bowlerArm = state.resolvedEntities.bowlerArm;
      if (state.resolvedEntities.bowlerStyle) args.bowlerStyle = state.resolvedEntities.bowlerStyle;
      if (state.resolvedEntities.phase) args.phase = state.resolvedEntities.phase;
      if (state.resolvedEntities.competition) args.competition = state.resolvedEntities.competition;
      if (state.resolvedEntities.format) args.format = state.resolvedEntities.format;
      if (state.resolvedEntities.venue) args.venue = state.resolvedEntities.venue;
      if (state.resolvedEntities.dateFrom) args.dateFrom = state.resolvedEntities.dateFrom;
      if (state.resolvedEntities.dateTo) args.dateTo = state.resolvedEntities.dateTo;
    }

    const aggCacheKey = `${state.toolName}:${JSON.stringify(args)}`;
    const cachedResult = getCachedAggregation(db, aggCacheKey);
    const result =
      cachedResult ?? (await runValidatedTool(state.toolName, args, db));
    if (!cachedResult && result.summary.totalDeliveries > 0) {
      setCachedAggregation(db, aggCacheKey, result);
    }
    const latencyMs = Math.round(performance.now() - start);
    const hasData =
      result.summary.totalDeliveries > 0 || (result.leaderboard?.length ?? 0) > 0;

    const step: TraceStep = {
      stage: "execute_aggregation",
      label: "PostgreSQL Aggregation",
      status: "completed",
      latencyMs,
      detail: `Aggregated ${result.summary.totalDeliveries} deliveries via ${state.toolName}.`,
    };

    return {
      aggregationResult: result,
      matchFilter: result.matchFilter,
      status: hasData ? ("success" as const) : ("no_data" as const),
      steps: [step],
    };
  }

  async function synthesizeBriefNode(state: TacticalState) {
    const start = performance.now();
    const meta = await getDatasetMetadata(db);
    let brief = buildDeterministicBrief(state, meta.source);
    let llmMode = state.llmMode;
    let fallbackReason = state.fallbackReason;

    const remainingBudgetMs = Math.min(
      5500,
      Math.max(2500, 9000 - Math.round(performance.now() - overallStart))
    );

    if (options?.skipBriefSynthesis) {
      fallbackReason = "phase_stats_only";
    } else if (!hasValidGeminiKey()) {
      fallbackReason = "missing_key";
    } else if (
      state.status === "success" &&
      state.aggregationResult &&
      state.aggregationResult.summary.totalDeliveries > 0 &&
      remainingBudgetMs >= 1000
    ) {
      try {
        const model = getGeminiModel(120);
        const compactMetrics = {
          mode: state.aggregationResult.mode,
          subject: state.aggregationResult.subject,
          summary: state.aggregationResult.summary,
          phases: state.aggregationResult.phaseBreakdown.map((p) => ({
            phase: p.phase,
            runs: p.runs,
            balls: p.balls,
            dismissals: p.dismissals,
            sr: p.strikeRate,
            econ: p.economy,
          })),
          top: state.aggregationResult.leaderboard?.slice(0, 3).map((r) => ({
            rank: r.rank,
            player: r.player,
            matches: r.matches,
            runs: r.runs,
            balls: r.balls,
            avg: r.average,
            sr: r.strikeRate,
            econ: r.economy,
          })),
          isSmallSample: state.aggregationResult.isSmallSample,
        };
        const response = await withTimeout(
          model.invoke([
            {
              role: "system",
              content:
                "Write a concise 2-sentence cricket tactical brief using ONLY exact numbers from JSON. Never compute new numbers. If isSmallSample is true, note sample < 30 balls.",
            },
            {
              role: "user",
              content: `Q: ${state.query}\nSource: ${meta.source}\n${JSON.stringify(compactMetrics)}`,
            },
          ]),
          remainingBudgetMs
        );

        const text =
          typeof response.content === "string"
            ? response.content.trim()
            : "";
        if (text.length > 0) {
          brief = text;
          llmMode = "gemini";
          fallbackReason = undefined;
        } else {
          fallbackReason = "parse_error";
        }
      } catch (err) {
        fallbackReason = classifyGeminiFallbackReason(err);
      }
    }

    const latencyMs = Math.round(performance.now() - start);
    const step: TraceStep = {
      stage: "synthesize_brief",
      label: "Grounded Brief",
      status: "completed",
      latencyMs,
      detail:
        state.status === "no_data"
          ? "Returned zero-delivery notice without hallucination."
          : `Generated tactical brief from verified metrics (${llmMode}).`,
    };

    return {
      brief,
      llmMode,
      fallbackReason,
      steps: [step],
    };
  }

  async function earlyExitNode(state: TacticalState) {
    const skippedSteps: TraceStep[] = [];
    const hasResolveStep = state.steps.some(
      (s) => s.stage === "resolve_entities"
    );

    if (!hasResolveStep) {
      skippedSteps.push({
        stage: "resolve_entities",
        label: "Entity Resolution",
        status: "skipped",
        latencyMs: 0,
        detail: "Skipped after out-of-scope guardrail.",
      });
    }

    skippedSteps.push(
      {
        stage: "execute_aggregation",
        label: "PostgreSQL Aggregation",
        status: "skipped",
        latencyMs: 0,
        detail: "Skipped on early exit; zero database queries executed.",
      },
      {
        stage: "synthesize_brief",
        label: "Grounded Brief",
        status: "skipped",
        latencyMs: 0,
        detail: "Returned safe guardrail response.",
      }
    );

    const brief =
      state.status === "out_of_scope"
        ? "This engine only answers cricket tactical and statistical questions backed by the ingested delivery dataset (e.g., batter vs. left-arm pace, death-overs bowling economy, or batter-vs-bowler matchups)."
        : state.error ||
          "The requested player could not be found in the current cricket dataset. No metrics were generated.";

    return {
      brief,
      steps: skippedSteps,
    };
  }

  const graph = new StateGraph(TacticalGraphState)
    .addNode("classify_intent", classifyIntentNode)
    .addNode("resolve_entities", resolveEntitiesNode)
    .addNode("execute_aggregation", executeAggregationNode)
    .addNode("synthesize_brief", synthesizeBriefNode)
    .addNode("early_exit", earlyExitNode)
    .addEdge(START, "classify_intent")
    .addConditionalEdges("classify_intent", (state) =>
      state.intent === "out_of_scope" ? "early_exit" : "resolve_entities"
    )
    .addConditionalEdges("resolve_entities", (state) =>
      state.status === "entity_not_found" ? "early_exit" : "execute_aggregation"
    )
    .addEdge("execute_aggregation", "synthesize_brief")
    .addEdge("synthesize_brief", END)
    .addEdge("early_exit", END);

  return graph.compile();
}

export async function runTacticalQuery(
  query: string,
  db?: Db,
  options?: { skipBriefSynthesis?: boolean }
): Promise<AnalyzeResponse> {
  const overallStart = performance.now();
  const resolvedDb = db ?? (await getDb());
  const app = buildTacticalGraph(resolvedDb, overallStart, options);
  const [finalState, meta] = await Promise.all([
    app.invoke({ query }),
    getDatasetMetadata(resolvedDb),
  ]);

  const totalLatencyMs = Math.round(performance.now() - overallStart);

  return {
    ok: finalState.status === "success" || finalState.status === "no_data",
    status: finalState.status,
    query,
    brief: finalState.brief,
    datasetSource: meta.source,
    data: finalState.aggregationResult,
    queryTrace: {
      resolvedEntities: finalState.resolvedEntities,
      toolName: finalState.toolName,
      matchFilter: finalState.matchFilter,
      latencyMs: totalLatencyMs,
      rawMetrics: finalState.aggregationResult,
      steps: finalState.steps,
      llmMode: finalState.llmMode,
      ...(finalState.fallbackReason
        ? { fallbackReason: finalState.fallbackReason }
        : {}),
    },
    error: finalState.error,
  };
}

function allBriefNumbersVerified(text: string, data: AggregationResult): boolean {
  const allowed = new Set<string>(["1", "2", "3", "4", "6", "7", "15", "16", "20", "30", "100"]);
  const json = JSON.stringify(data);
  for (const m of json.matchAll(/\b\d+(?:\.\d+)?\b/g)) {
    allowed.add(m[0]);
    const num = Number(m[0]);
    if (Number.isFinite(num)) {
      allowed.add(String(num));
      allowed.add(num.toFixed(1));
      allowed.add(num.toFixed(2));
    }
  }
  const found = text.match(/\b\d+(?:\.\d+)?\b/g) ?? [];
  return found.every((n) => allowed.has(n));
}

export async function synthesizeBriefFromStats(
  query: string,
  data: AggregationResult,
  datasetSource: DatasetSource = "Cricsheet Match Data"
): Promise<{ brief: string; llmMode: "gemini" | "deterministic-fallback"; latencyMs: number }> {
  const start = performance.now();
  if (!hasValidGeminiKey() || data.summary.totalDeliveries === 0) {
    return {
      brief: "",
      llmMode: "deterministic-fallback",
      latencyMs: Math.round(performance.now() - start),
    };
  }

  try {
    const model = getGeminiModel(120);
    const compactMetrics = {
      mode: data.mode,
      subject: data.subject,
      summary: data.summary,
      phases: data.phaseBreakdown.map((p) => ({
        phase: p.phase,
        runs: p.runs,
        balls: p.balls,
        dismissals: p.dismissals,
        sr: p.strikeRate,
        econ: p.economy,
      })),
      top: data.leaderboard?.slice(0, 3).map((r) => ({
        rank: r.rank,
        player: r.player,
        matches: r.matches,
        runs: r.runs,
        balls: r.balls,
        avg: r.average,
        sr: r.strikeRate,
        econ: r.economy,
      })),
      isSmallSample: data.isSmallSample,
    };

    const response = await withTimeout(
      model.invoke([
        {
          role: "system",
          content:
            "Write a concise 2-sentence cricket tactical brief using ONLY exact numbers from JSON. Never compute new numbers. If isSmallSample is true, note sample < 30 balls.",
        },
        {
          role: "user",
          content: `Q: ${query}\nSource: ${datasetSource}\n${JSON.stringify(compactMetrics)}`,
        },
      ]),
      5000
    );

    const text =
      typeof response.content === "string" ? response.content.trim() : "";
    if (text.length > 0 && allBriefNumbersVerified(text, data)) {
      return {
        brief: text,
        llmMode: "gemini",
        latencyMs: Math.round(performance.now() - start),
      };
    }
  } catch {
    // Fall back gracefully
  }

  return {
    brief: "",
    llmMode: "deterministic-fallback",
    latencyMs: Math.round(performance.now() - start),
  };
}
