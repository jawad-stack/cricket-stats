import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: ".env" });
dotenv.config({ path: ".env.local", override: true });

import { closeDb, getDb } from "../src/lib/db";

const VERIFIED_FULL_NAMES: Record<string, string> = {
  "V Kohli": "Virat Kohli",
  "JJ Bumrah": "Jasprit Bumrah",
  "RG Sharma": "Rohit Sharma",
  "MS Dhoni": "MS Dhoni",
  "SK Raina": "Suresh Raina",
  "RA Jadeja": "Ravindra Jadeja",
  "R Ashwin": "Ravichandran Ashwin",
  "YS Chahal": "Yuzvendra Chahal",
  "SP Narine": "Sunil Narine",
  "B Kumar": "Bhuvneshwar Kumar",
  "SA Yadav": "Suryakumar Yadav",
  "KL Rahul": "KL Rahul",
  "HH Pandya": "Hardik Pandya",
  "KH Pandya": "Krunal Pandya",
  "AR Patel": "Axar Patel",
  "SS Iyer": "Shreyas Iyer",
  "RR Pant": "Rishabh Pant",
  "SV Samson": "Sanju Samson",
  "YBK Jaiswal": "Yashasvi Jaiswal",
  "CV Varun": "Varun Chakravarthy",
  "DA Warner": "David Warner",
  "CH Gayle": "Chris Gayle",
  "AB de Villiers": "AB de Villiers",
  "KA Pollard": "Kieron Pollard",
  "DJ Bravo": "Dwayne Bravo",
  "SL Malinga": "Lasith Malinga",
  "AD Russell": "Andre Russell",
  "PJ Cummins": "Pat Cummins",
  "MA Starc": "Mitchell Starc",
  "TA Boult": "Trent Boult",
  "JC Buttler": "Jos Buttler",
  "GJ Maxwell": "Glenn Maxwell",
  "KS Williamson": "Kane Williamson",
  "Q de Kock": "Quinton de Kock",
  "K Rabada": "Kagiso Rabada",
  "TM Head": "Travis Head",
  "SPD Smith": "Steve Smith",
  "A Zampa": "Adam Zampa",
  "JC Archer": "Jofra Archer",
  "H Klaasen": "Heinrich Klaasen",
  "N Pooran": "Nicholas Pooran",
  "F du Plessis": "Faf du Plessis",
  "S Dhawan": "Shikhar Dhawan",
  "G Gambhir": "Gautam Gambhir",
  "AM Rahane": "Ajinkya Rahane",
  "KD Karthik": "Dinesh Karthik",
  "RV Uthappa": "Robin Uthappa",
  "SR Watson": "Shane Watson",
  "YK Pathan": "Yusuf Pathan",
  "IK Pathan": "Irfan Pathan",
  "AT Rayudu": "Ambati Rayudu",
  "MK Pandey": "Manish Pandey",
  "WP Saha": "Wriddhiman Saha",
  "A Mishra": "Amit Mishra",
  "PP Chawla": "Piyush Chawla",
  "Z Khan": "Zaheer Khan",
  "I Sharma": "Ishant Sharma",
  "MM Sharma": "Mohit Sharma",
  "UT Yadav": "Umesh Yadav",
  "JD Unadkat": "Jaydev Unadkat",
  "DL Chahar": "Deepak Chahar",
  "RD Chahar": "Rahul Chahar",
  "HV Patel": "Harshal Patel",
  "SN Thakur": "Shardul Thakur",
  "M Prasidh Krishna": "Prasidh Krishna",
  "N Rana": "Nitish Rana",
  "RA Tripathi": "Rahul Tripathi",
  "MA Agarwal": "Mayank Agarwal",
  "PP Shaw": "Prithvi Shaw",
  "RD Gaikwad": "Ruturaj Gaikwad",
  "S Dube": "Shivam Dube",
  "VR Iyer": "Venkatesh Iyer",
  "A Nortje": "Anrich Nortje",
  "JJ Roy": "Jason Roy",
  "JM Bairstow": "Jonny Bairstow",
  "LS Livingstone": "Liam Livingstone",
  "MM Ali": "Moeen Ali",
  "BA Stokes": "Ben Stokes",
  "SM Curran": "Sam Curran",
  "R Tewatia": "Rahul Tewatia",
  "M Ashwin": "Murugan Ashwin",
  "KK Ahmed": "Khaleel Ahmed",
  "T Natarajan": "T Natarajan",
  "V Shankar": "Vijay Shankar",
  "PA Patel": "Parthiv Patel",
  "BB McCullum": "Brendon McCullum",
  "AC Gilchrist": "Adam Gilchrist",
  "SR Tendulkar": "Sachin Tendulkar",
  "V Sehwag": "Virender Sehwag",
  "R Dravid": "Rahul Dravid",
  "JH Kallis": "Jacques Kallis",
  "MEK Hussey": "Michael Hussey",
  "SE Marsh": "Shaun Marsh",
  "AJ Finch": "Aaron Finch",
  "EJG Morgan": "Eoin Morgan",
  "KP Pietersen": "Kevin Pietersen",
  "DW Steyn": "Dale Steyn",
  "M Morkel": "Morne Morkel",
  "JA Morkel": "Albie Morkel",
  "M Muralitharan": "Muttiah Muralitharan",
  "RP Singh": "RP Singh",
  "Babar Azam": "Babar Azam",
  "Shaheen Shah Afridi": "Shaheen Shah Afridi",
  "Mohammad Rizwan": "Mohammad Rizwan",
  "Fakhar Zaman": "Fakhar Zaman",
  "Shadab Khan": "Shadab Khan",
  "Haris Rauf": "Haris Rauf",
  "Naseem Shah": "Naseem Shah",
  "Imad Wasim": "Imad Wasim",
  "Mohammad Amir": "Mohammad Amir",
  "Wahab Riaz": "Wahab Riaz",
  "Faheem Ashraf": "Faheem Ashraf",
  "Rashid Khan": "Rashid Khan",
  "Shubman Gill": "Shubman Gill",
  "Mohammed Siraj": "Mohammed Siraj",
  "Mohammed Shami": "Mohammed Shami",
  "Kuldeep Yadav": "Kuldeep Yadav",
  "Arshdeep Singh": "Arshdeep Singh",
  "Ravi Bishnoi": "Ravi Bishnoi",
  "Rinku Singh": "Rinku Singh",
  "Tilak Varma": "Tilak Varma",
};

function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "player";
}

function isLikelyFullName(name: string): boolean {
  if (name in VERIFIED_FULL_NAMES) return true;
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return false;
  return parts[0].length >= 3 && !/^[A-Z]+$/.test(parts[0]);
}

function loadRegistryIds(): Map<string, string> {
  const map = new Map<string, string>();
  const dir = path.join(process.cwd(), "data", "cricsheet");
  if (!fs.existsSync(dir)) return map;
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json"));
  for (const file of files) {
    try {
      const raw = fs.readFileSync(path.join(dir, file), "utf8");
      const json = JSON.parse(raw) as {
        info?: { registry?: { people?: Record<string, string> } };
      };
      const people = json.info?.registry?.people;
      if (!people) continue;
      for (const [name, id] of Object.entries(people)) {
        if (!map.has(name) && typeof id === "string") {
          map.set(name, id);
        }
      }
    } catch {
      // ignore malformed JSON
    }
  }
  return map;
}

function loadBowlerTypes(): Map<string, string> {
  const map = new Map<string, string>();
  const filePath = path.join(process.cwd(), "data", "bowler-metadata.json");
  if (!fs.existsSync(filePath)) return map;
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, "utf8")) as Record<
      string,
      { arm?: string; style?: string }
    >;
    for (const [name, meta] of Object.entries(raw)) {
      if (meta.arm && meta.style && meta.arm !== "unknown" && meta.style !== "unknown") {
        map.set(name, `${meta.arm}-arm-${meta.style}`);
      }
    }
  } catch {
    // ignore
  }
  return map;
}

async function main() {
  const db = await getDb();

  console.log("[migrate-seo] Creating players table, mv_matchup_index, and composite indexes...");
  await db.query(`
    CREATE TABLE IF NOT EXISTS players (
      id              SERIAL PRIMARY KEY,
      cricsheet_name  TEXT UNIQUE NOT NULL,
      cricsheet_id    TEXT,
      full_name       TEXT,
      slug            TEXT UNIQUE NOT NULL,
      batting_hand    TEXT,
      bowling_type    TEXT,
      name_verified   BOOLEAN NOT NULL DEFAULT false,
      ipl_balls       INTEGER NOT NULL DEFAULT 0,
      psl_balls       INTEGER NOT NULL DEFAULT 0,
      total_balls     INTEGER NOT NULL DEFAULT 0,
      updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE INDEX IF NOT EXISTS idx_players_slug ON players (slug);
    CREATE INDEX IF NOT EXISTS idx_players_ipl_balls ON players (ipl_balls DESC);
    CREATE INDEX IF NOT EXISTS idx_players_psl_balls ON players (psl_balls DESC);

    CREATE INDEX IF NOT EXISTS idx_deliv_comp_batter_bowler ON deliveries (competition, batter, bowler);
    CREATE INDEX IF NOT EXISTS idx_deliv_comp_bowler_phase  ON deliveries (competition, bowler, phase);
    CREATE INDEX IF NOT EXISTS idx_deliv_comp_batter_phase  ON deliveries (competition, batter, phase);
  `);

  await db.query(`
    CREATE MATERIALIZED VIEW IF NOT EXISTS mv_matchup_index AS
    SELECT d.competition,
           d.batter,
           d.bowler,
           COUNT(*) FILTER (WHERE d.is_batter_ball = 1) AS balls_faced,
           MAX(d.date) AS last_match
      FROM deliveries d
     WHERE d.competition IN ('IPL', 'PSL')
     GROUP BY d.competition, d.batter, d.bowler
    HAVING COUNT(*) FILTER (WHERE d.is_batter_ball = 1) >= 30;

    CREATE UNIQUE INDEX IF NOT EXISTS ux_mv_matchup ON mv_matchup_index (competition, batter, bowler);
  `);

  console.log("[migrate-seo] Refreshing mv_matchup_index...");
  await db.query("REFRESH MATERIALIZED VIEW CONCURRENTLY mv_matchup_index;");

  const mvCount = await db.query<{ cnt: string }>(
    "SELECT competition, COUNT(*) AS cnt FROM mv_matchup_index GROUP BY competition"
  );
  console.log("[migrate-seo] Qualifying matchups (>= 30 legal balls):", mvCount.rows);

  console.log("[build-players] Aggregating distinct players & ball counts from deliveries...");
  const playerAgg = await db.query<{
    name: string;
    ipl_balls: string;
    psl_balls: string;
    total_balls: string;
    dominant_style: string | null;
  }>(`
    WITH participation AS (
      SELECT batter AS name, competition, CASE WHEN is_batter_ball = 1 THEN 1 ELSE 0 END AS legal_ball, NULL::TEXT AS style_key
        FROM deliveries WHERE batter IS NOT NULL AND batter <> ''
      UNION ALL
      SELECT bowler AS name, competition, CASE WHEN is_bowler_ball = 1 THEN 1 ELSE 0 END AS legal_ball,
             CASE WHEN bowler_arm IN ('left','right') AND bowler_style IN ('pace','spin')
                  THEN bowler_arm || '-arm-' || bowler_style ELSE NULL END AS style_key
        FROM deliveries WHERE bowler IS NOT NULL AND bowler <> ''
    )
    SELECT name,
           SUM(CASE WHEN competition = 'IPL' THEN legal_ball ELSE 0 END)::INT AS ipl_balls,
           SUM(CASE WHEN competition = 'PSL' THEN legal_ball ELSE 0 END)::INT AS psl_balls,
           SUM(legal_ball)::INT AS total_balls,
           MAX(style_key) AS dominant_style
      FROM participation
     GROUP BY name
     ORDER BY total_balls DESC, name ASC;
  `);

  const registryIds = loadRegistryIds();
  const metaBowlerTypes = loadBowlerTypes();
  const usedSlugs = new Set<string>();

  const rowsToUpsert = playerAgg.rows.map((row) => {
    const cricsheetName = row.name;
    const fullName = VERIFIED_FULL_NAMES[cricsheetName] ?? cricsheetName;
    const nameVerified = Boolean(
      VERIFIED_FULL_NAMES[cricsheetName] || isLikelyFullName(cricsheetName)
    );
    const baseSlug = slugify(fullName);
    let slug = baseSlug;
    let suffix = 2;
    while (usedSlugs.has(slug)) {
      slug = `${baseSlug}-${suffix++}`;
    }
    usedSlugs.add(slug);

    return {
      cricsheetName,
      cricsheetId: registryIds.get(cricsheetName) ?? null,
      fullName,
      slug,
      bowlingType: metaBowlerTypes.get(cricsheetName) ?? row.dominant_style ?? null,
      nameVerified,
      iplBalls: Number(row.ipl_balls ?? 0),
      pslBalls: Number(row.psl_balls ?? 0),
      totalBalls: Number(row.total_balls ?? 0),
    };
  });

  // Preserve any already-verified overrides in existing players table? Upsert cleanly in batches of 250
  const BATCH = 250;
  for (let i = 0; i < rowsToUpsert.length; i += BATCH) {
    const slice = rowsToUpsert.slice(i, i + BATCH);
    const values: unknown[] = [];
    const placeholders = slice
      .map((item, idx) => {
        const b = idx * 9;
        values.push(
          item.cricsheetName,
          item.cricsheetId,
          item.fullName,
          item.slug,
          item.bowlingType,
          item.nameVerified,
          item.iplBalls,
          item.pslBalls,
          item.totalBalls
        );
        return `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6}, $${b + 7}, $${b + 8}, $${b + 9})`;
      })
      .join(", ");

    await db.query(
      `INSERT INTO players (cricsheet_name, cricsheet_id, full_name, slug, bowling_type, name_verified, ipl_balls, psl_balls, total_balls)
       VALUES ${placeholders}
       ON CONFLICT (cricsheet_name) DO UPDATE SET
         cricsheet_id = COALESCE(EXCLUDED.cricsheet_id, players.cricsheet_id),
         full_name = CASE WHEN players.name_verified AND NOT EXCLUDED.name_verified THEN players.full_name ELSE EXCLUDED.full_name END,
         slug = CASE WHEN players.name_verified AND NOT EXCLUDED.name_verified THEN players.slug ELSE EXCLUDED.slug END,
         bowling_type = COALESCE(EXCLUDED.bowling_type, players.bowling_type),
         name_verified = players.name_verified OR EXCLUDED.name_verified,
         ipl_balls = EXCLUDED.ipl_balls,
         psl_balls = EXCLUDED.psl_balls,
         total_balls = EXCLUDED.total_balls,
         updated_at = now()`,
      values
    );
  }

  const countRes = await db.query<{
    total: string;
    verified: string;
    qual_200: string;
  }>(`
    SELECT COUNT(*) AS total,
           COUNT(*) FILTER (WHERE name_verified) AS verified,
           COUNT(*) FILTER (WHERE name_verified OR total_balls >= 200) AS qual_200
      FROM players
  `);
  console.log("[build-players] Summary:", countRes.rows[0]);
  await closeDb();
}

main().catch(async (err) => {
  console.error("[build-players] Fatal error:", err);
  await closeDb().catch(() => {});
  process.exit(1);
});
