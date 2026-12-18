import { type Db, getDatasetMetadata, getDb } from "@/lib/db";

export type PlayerRole = "batter" | "bowler" | "any";

export interface PlayerResolution {
  matched: boolean;
  query: string;
  canonicalName?: string;
  matchType?: "exact" | "alias" | "token" | "initial_surname" | "fuzzy";
  confidence: number;
  roleFound?: "batter" | "bowler" | "both";
}

export interface PlayerPool {
  batters: string[];
  bowlers: string[];
  allPlayers: string[];
  venues: string[];
  primaryRole?: Record<string, "batter" | "bowler">;
  deliveryCounts?: Record<string, number>;
  fetchedAt: number;
}

const CACHE_TTL_MS = 300_000;
let dbPlayerCache = new WeakMap<object, { snapshot: PlayerPool; signature: string }>();

const COMMON_ALIASES: Record<string, string[]> = {
  babar: ["Babar Azam"],
  "king babar": ["Babar Azam"],
  rizwan: ["Mohammad Rizwan"],
  fakhar: ["Fakhar Zaman"],
  shaheen: ["Shaheen Shah Afridi", "Shaheen Afridi"],
  "shaheen afridi": ["Shaheen Shah Afridi"],
  virat: ["Virat Kohli", "V Kohli"],
  kohli: ["Virat Kohli", "V Kohli"],
  king: ["Virat Kohli", "V Kohli", "Babar Azam"],
  rohit: ["Rohit Sharma", "RG Sharma"],
  hitman: ["Rohit Sharma", "RG Sharma"],
  sky: ["Suryakumar Yadav", "SA Yadav"],
  suryakumar: ["Suryakumar Yadav", "SA Yadav"],
  bumrah: ["Jasprit Bumrah", "JJ Bumrah"],
  boom: ["Jasprit Bumrah", "JJ Bumrah"],
  jadeja: ["Ravindra Jadeja", "RA Jadeja"],
  jaddu: ["Ravindra Jadeja", "RA Jadeja"],
  ashwin: ["Ravichandran Ashwin", "R Ashwin"],
  starc: ["Mitchell Starc", "MA Starc"],
  cummins: ["Pat Cummins", "PJ Cummins"],
  maxwell: ["Glenn Maxwell", "GJ Maxwell"],
  maxi: ["Glenn Maxwell", "GJ Maxwell"],
  zampa: ["Adam Zampa", "A Zampa"],
  warner: ["David Warner", "DA Warner"],
  smith: ["Steve Smith", "SPD Smith"],
  head: ["Travis Head", "TM Head"],
  buttler: ["Jos Buttler", "JC Buttler"],
  jos: ["Jos Buttler", "JC Buttler"],
  archer: ["Jofra Archer", "JC Archer"],
  rashid: ["Rashid Khan"],
  boult: ["Trent Boult", "TA Boult"],
  williamson: ["Kane Williamson", "KS Williamson"],
  kanos: ["Kane Williamson", "KS Williamson"],
  rabada: ["Kagiso Rabada", "K Rabada"],
  "de kock": ["Quinton de Kock", "Q de Kock"],
  qdk: ["Quinton de Kock", "Q de Kock"],
  klaasen: ["Heinrich Klaasen", "H Klaasen"],
  pooran: ["Nicholas Pooran", "N Pooran"],
  russell: ["Andre Russell", "AD Russell"],
  dre: ["Andre Russell", "AD Russell"],
  hasaranga: ["Wanindu Hasaranga", "PWH de Silva"],
  pathirana: ["Matheesha Pathirana", "M Pathirana"],
  mustafizur: ["Mustafizur Rahman"],
  fizz: ["Mustafizur Rahman"],
  shakib: ["Shakib Al Hasan"],
  nawaz: ["Mohammad Nawaz", "Mohammad Nawaz (3)"],
  wahab: ["Wahab Riaz"],
  amir: ["Mohammad Amir"],
  imad: ["Imad Wasim"],
  shadab: ["Shadab Khan"],
  rauf: ["Haris Rauf"],
  naseem: ["Naseem Shah"],
  faheem: ["Faheem Ashraf"],
  usama: ["Usama Mir"],
  munro: ["C Munro", "Colin Munro"],
  rossouw: ["RR Rossouw", "Rilee Rossouw"],
  vince: ["JM Vince", "James Vince"],
  roy: ["JJ Roy", "Jason Roy"],
  wiese: ["D Wiese", "David Wiese"],
  tahir: ["Imran Tahir"],
  dhoni: ["MS Dhoni"],
  msd: ["MS Dhoni"],
  raina: ["SK Raina"],
  gill: ["Shubman Gill"],
  jaiswal: ["YBK Jaiswal", "Yashasvi Jaiswal"],
  samson: ["SV Samson", "Sanju Samson"],
  pant: ["RR Pant", "Rishabh Pant"],
  hardik: ["HH Pandya", "Hardik Pandya"],
  krunal: ["KH Pandya", "Krunal Pandya"],
  axar: ["AR Patel", "Axar Patel"],
  varun: ["CV Varun", "Varun Chakravarthy"],
  bhuvi: ["B Kumar", "Bhuvneshwar Kumar"],
  bhuvneshwar: ["B Kumar", "Bhuvneshwar Kumar"],
  chahal: ["YS Chahal", "Yuzvendra Chahal"],
  narine: ["SP Narine", "Sunil Narine"],
  malinga: ["SL Malinga", "Lasith Malinga"],
  bravo: ["DJ Bravo", "Dwayne Bravo"],
  pollard: ["KA Pollard", "Kieron Pollard"],
  gayle: ["CH Gayle", "Chris Gayle"],
  abd: ["AB de Villiers"],
  "ab de villiers": ["AB de Villiers"],
  "kl rahul": ["KL Rahul"],
  shreyas: ["SS Iyer", "Shreyas Iyer"],
  iyer: ["SS Iyer", "Shreyas Iyer"],
  kuldeep: ["Kuldeep Yadav"],
  bishnoi: ["Ravi Bishnoi"],
  arshdeep: ["Arshdeep Singh"],
  siraj: ["Mohammed Siraj"],
  shami: ["Mohammed Shami"],
  harshal: ["HV Patel", "Harshal Patel"],
  chahar: ["DL Chahar", "RD Chahar"],
  watson: ["SR Watson", "Shane Watson"],
  tilak: ["Tilak Varma"],
  rinku: ["Rinku Singh"],
  dube: ["S Dube", "Shivam Dube"],
  "rohit sharma": ["RG Sharma", "Rohit Sharma"],
  "virat kohli": ["V Kohli", "Virat Kohli"],
  "jasprit bumrah": ["JJ Bumrah", "Jasprit Bumrah"],
  "suryakumar yadav": ["SA Yadav", "Suryakumar Yadav"],
  "ravindra jadeja": ["RA Jadeja", "Ravindra Jadeja"],
  "ravichandran ashwin": ["R Ashwin", "Ravichandran Ashwin"],
  "yuzvendra chahal": ["YS Chahal", "Yuzvendra Chahal"],
  "sunil narine": ["SP Narine", "Sunil Narine"],
  "bhuvneshwar kumar": ["B Kumar", "Bhuvneshwar Kumar"],
  "hardik pandya": ["HH Pandya", "Hardik Pandya"],
  "krunal pandya": ["KH Pandya", "Krunal Pandya"],
  "axar patel": ["AR Patel", "Axar Patel"],
  "varun chakravarthy": ["CV Varun", "Varun Chakravarthy"],
  "shreyas iyer": ["SS Iyer", "Shreyas Iyer"],
  "sanju samson": ["SV Samson", "Sanju Samson"],
  "rishabh pant": ["RR Pant", "Rishabh Pant"],
  "yashasvi jaiswal": ["YBK Jaiswal", "Yashasvi Jaiswal"],
  "david warner": ["DA Warner", "David Warner"],
  "chris gayle": ["CH Gayle", "Chris Gayle"],
  "kieron pollard": ["KA Pollard", "Kieron Pollard"],
  "dwayne bravo": ["DJ Bravo", "Dwayne Bravo"],
  "lasith malinga": ["SL Malinga", "Lasith Malinga"],
  "pat cummins": ["PJ Cummins", "Pat Cummins"],
  "mitchell starc": ["MA Starc", "Mitchell Starc"],
  "trent boult": ["TA Boult", "Trent Boult"],
  "jos buttler": ["JC Buttler", "Jos Buttler"],
  "glenn maxwell": ["GJ Maxwell", "Glenn Maxwell"],
  "andre russell": ["AD Russell", "Andre Russell"],
  "mitchell marsh": ["MR Marsh", "Mitchell Marsh"],
  "marsh": ["MR Marsh", "Mitchell Marsh", "SE Marsh"],
  "matheesha pathirana": ["M Pathirana", "Matheesha Pathirana"],
  "vaibhav suryavanshi": ["V Suryavanshi", "Vaibhav Suryavanshi"],
  "suryavanshi": ["V Suryavanshi", "Vaibhav Suryavanshi"],
  "harry brook": ["HC Brook", "Harry Brook"],
  "brook": ["HC Brook", "Harry Brook"],
  "marco jansen": ["M Jansen", "Marco Jansen"],
  "jansen": ["M Jansen", "Marco Jansen"],
  "travis head": ["TM Head", "Travis Head"],
};

export function invalidatePlayerCache(): void {
  dbPlayerCache = new WeakMap();
}

export async function getCanonicalPlayers(db?: Db, forceRefresh = false): Promise<PlayerPool> {
  const now = Date.now();
  const database = db ?? (await getDb());

  const existing = dbPlayerCache.get(database);
  if (!forceRefresh && existing && now - existing.snapshot.fetchedAt < CACHE_TTL_MS) {
    return existing.snapshot;
  }

  const meta = await getDatasetMetadata(database);
  const currentSignature = `${meta.ingestedAt}|${meta.deliveryCount}`;
  if (
    !forceRefresh &&
    existing &&
    existing.signature === currentSignature &&
    now - existing.snapshot.fetchedAt < CACHE_TTL_MS
  ) {
    return existing.snapshot;
  }

  const combinedRes = await database.query<{ kind: string; name: unknown; cnt: string | number }>(`
    SELECT 'batter' AS kind, batter AS name, COUNT(*) AS cnt FROM deliveries WHERE batter IS NOT NULL AND batter <> '' GROUP BY batter
    UNION ALL
    SELECT 'bowler' AS kind, bowler AS name, COUNT(*) AS cnt FROM deliveries WHERE bowler IS NOT NULL AND bowler <> '' GROUP BY bowler
    UNION ALL
    SELECT 'venue' AS kind, venue AS name, 1 AS cnt FROM deliveries WHERE venue IS NOT NULL AND venue <> '' GROUP BY venue
  `);

  const cleanBatters: string[] = [];
  const cleanBowlers: string[] = [];
  const cleanVenues: string[] = [];
  const batterBallCounts = new Map<string, number>();
  const bowlerBallCounts = new Map<string, number>();

  for (const row of combinedRes.rows) {
    if (typeof row.name !== "string") continue;
    const trimmed = row.name.trim();
    if (!trimmed) continue;
    const count = Number(row.cnt ?? 0);
    if (row.kind === "batter") {
      cleanBatters.push(row.name);
      batterBallCounts.set(row.name, count);
    } else if (row.kind === "bowler") {
      cleanBowlers.push(row.name);
      bowlerBallCounts.set(row.name, count);
    } else if (row.kind === "venue") {
      cleanVenues.push(row.name);
    }
  }

  cleanBatters.sort();
  cleanBowlers.sort();
  cleanVenues.sort();
  const allPlayers = Array.from(new Set([...cleanBatters, ...cleanBowlers])).sort();
  const primaryRole: Record<string, "batter" | "bowler"> = {};
  const deliveryCounts: Record<string, number> = {};
  for (const player of allPlayers) {
    const batBalls = batterBallCounts.get(player) ?? 0;
    const bowlBalls = bowlerBallCounts.get(player) ?? 0;
    primaryRole[player] = bowlBalls > batBalls ? "bowler" : "batter";
    deliveryCounts[player] = batBalls + bowlBalls;
  }

  const snapshot: PlayerPool = {
    batters: cleanBatters,
    bowlers: cleanBowlers,
    allPlayers,
    venues: cleanVenues,
    primaryRole,
    deliveryCounts,
    fetchedAt: now,
  };

  dbPlayerCache.set(database, { snapshot, signature: currentSignature });
  return snapshot;
}

function normalize(str: string): string {
  return str
    .toLowerCase()
    .replace(/['’]s\b/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

function similarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(a, b) / maxLen;
}

function matchesInitialAndSurname(queryNorm: string, candidateNorm: string): boolean {
  const qTokens = queryNorm.split(" ").filter(Boolean);
  const cTokens = candidateNorm.split(" ").filter(Boolean);
  if (qTokens.length < 2 || cTokens.length < 2) return false;

  const qFirst = qTokens[0];
  const qLast = qTokens[qTokens.length - 1];
  const cFirst = cTokens[0];
  const cLast = cTokens[cTokens.length - 1];

  if (qLast !== cLast) return false;

  // Matches "Virat Kohli" <-> "V Kohli" or "Jasprit Bumrah" <-> "JJ Bumrah"
  return (
    qFirst[0] === cFirst[0] &&
    (cFirst.length <= 2 || qFirst.length <= 2 || cFirst.startsWith(qFirst) || qFirst.startsWith(cFirst))
  );
}

function scoreCandidate(
  queryNorm: string,
  candidate: string
): { score: number; matchType: PlayerResolution["matchType"] } {
  const candNorm = normalize(candidate);
  if (!queryNorm || !candNorm) return { score: 0, matchType: "fuzzy" };

  if (queryNorm === candNorm) {
    return { score: 1.0, matchType: "exact" };
  }

  const qTokens = queryNorm.split(" ").filter(Boolean);
  const cTokens = candNorm.split(" ").filter(Boolean);

  // Check if all query tokens appear as full tokens in candidate (e.g., "Shaheen Afridi" -> "Shaheen Shah Afridi")
  if (qTokens.length >= 2 && qTokens.every((qt) => cTokens.includes(qt))) {
    return { score: 0.94, matchType: "token" };
  }

  // Initial + surname match (e.g. "Virat Kohli" -> "V Kohli" or vice versa)
  if (matchesInitialAndSurname(queryNorm, candNorm)) {
    return { score: 0.91, matchType: "initial_surname" };
  }

  // Single token matching first name or surname
  if (qTokens.length === 1) {
    const token = qTokens[0];
    if (cTokens[0] === token) {
      return { score: 0.9, matchType: "token" };
    }
    if (cTokens[cTokens.length - 1] === token) {
      return { score: 0.87, matchType: "token" };
    }
    if (token.length >= 4 && cTokens.some((ct) => ct.startsWith(token))) {
      return { score: 0.83, matchType: "token" };
    }
    // Fuzzy check against individual tokens (handles minor typos like "Babr" -> "Babar")
    let bestTokenSim = 0;
    for (const ct of cTokens) {
      if (ct.length >= 4 && token.length >= 4) {
        bestTokenSim = Math.max(bestTokenSim, similarity(token, ct));
      }
    }
    if (bestTokenSim >= 0.78) {
      return { score: 0.78 + (bestTokenSim - 0.78) * 0.35, matchType: "fuzzy" };
    }
  }

  // Full string fuzzy similarity
  const fullSim = similarity(queryNorm, candNorm);
  if (fullSim >= 0.78) {
    return { score: fullSim * 0.92, matchType: "fuzzy" };
  }

  return { score: 0, matchType: "fuzzy" };
}

export async function resolvePlayerName(
  rawQuery: string,
  role: PlayerRole = "any",
  db?: Db
): Promise<PlayerResolution> {
  const trimmed = rawQuery.trim();
  if (!trimmed) {
    return { matched: false, query: rawQuery, confidence: 0 };
  }

  const cache = await getCanonicalPlayers(db);
  const pool =
    role === "batter"
      ? cache.batters
      : role === "bowler"
      ? cache.bowlers
      : cache.allPlayers;

  const queryNorm = normalize(trimmed);
  if (!queryNorm) {
    return { matched: false, query: rawQuery, confidence: 0 };
  }

  // Direct alias lookup first
  const aliasTargets = COMMON_ALIASES[queryNorm];
  if (aliasTargets) {
    for (const target of aliasTargets) {
      const exactInPool = pool.find((p) => normalize(p) === normalize(target));
      if (exactInPool) {
        return {
          matched: true,
          query: rawQuery,
          canonicalName: exactInPool,
          matchType: "alias",
          confidence: 0.96,
          roleFound: getRoleFound(exactInPool, cache),
        };
      }
    }
  }

  let bestCandidate: string | undefined;
  let bestScore = 0;
  let bestDeliveryCount = -1;
  let bestMatchType: PlayerResolution["matchType"] = "fuzzy";

  for (const candidate of pool) {
    const { score, matchType } = scoreCandidate(queryNorm, candidate);
    const candCount = cache.deliveryCounts?.[candidate] ?? 0;
    if (
      score > bestScore ||
      (score === bestScore && score > 0 && candCount > bestDeliveryCount)
    ) {
      bestScore = score;
      bestDeliveryCount = candCount;
      bestCandidate = candidate;
      bestMatchType = matchType;
    }
  }

  // If role-specific pool failed, check overall pool only if role was "any"
  if (!bestCandidate || bestScore < 0.78) {
    return {
      matched: false,
      query: rawQuery,
      confidence: Number(bestScore.toFixed(3)),
    };
  }

  return {
    matched: true,
    query: rawQuery,
    canonicalName: bestCandidate,
    matchType: bestMatchType,
    confidence: Number(bestScore.toFixed(3)),
    roleFound: getRoleFound(bestCandidate, cache),
  };
}

function getRoleFound(name: string, cache: PlayerPool): "batter" | "bowler" | "both" {
  const isBatter = cache.batters.includes(name);
  const isBowler = cache.bowlers.includes(name);
  if (isBatter && isBowler) return "both";
  if (isBowler) return "bowler";
  return "batter";
}
