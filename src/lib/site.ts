export const owner = {
  name: process.env.NEXT_PUBLIC_OWNER_NAME?.trim() || "Jawad Iqbal",
  role:
    process.env.NEXT_PUBLIC_OWNER_ROLE?.trim() ||
    "Founder & Lead Data Engineer",
  bio:
    process.env.NEXT_PUBLIC_OWNER_BIO?.trim() ||
    "Independent software engineer and cricket analytics builder who created Cricket Insights Studio so fans, analysts, and writers can verify IPL & PSL ball-by-ball matchups directly from PostgreSQL without guesswork.",
  photo: process.env.NEXT_PUBLIC_OWNER_PHOTO?.trim() || "",
  email: process.env.NEXT_PUBLIC_OWNER_EMAIL?.trim() || "",
  sameAs: [
    "https://github.com/jawad-stack/cricket-stats",
    ...(process.env.NEXT_PUBLIC_OWNER_LINKEDIN
      ? [process.env.NEXT_PUBLIC_OWNER_LINKEDIN.trim()]
      : []),
    ...(process.env.NEXT_PUBLIC_OWNER_X
      ? [process.env.NEXT_PUBLIC_OWNER_X.trim()]
      : []),
  ],
} as const;

export const site = {
  name: "Cricket Insights Studio",
  tagline: "IPL & PSL Ball-by-Ball Almanac",
  url:
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
    "https://tactical-stats-engine.vercel.app",
  description:
    "Ask any IPL or PSL matchup, phase or leaderboard question and get exact ball-by-ball numbers calculated with T20 scoring rules from Cricsheet data.",
  dataSource: { name: "Cricsheet", url: "https://cricsheet.org" },
  dataThrough: process.env.NEXT_PUBLIC_DATA_THROUGH ?? "2026-05-31",
  plannedUpdateCadence:
    process.env.NEXT_PUBLIC_UPDATE_CADENCE ??
    "Updated after major IPL & PSL tournament blocks and within 7 days of season completion.",
  temporalCoverage: "2008-04-18/2026-05-31",
  matchCount: 1600,
  deliveryCount: 379531,
  owner: {
    name: "Cricket Insights Studio",
    url: "/about",
  },
  sameAs: [
    "https://github.com/jawad-stack/cricket-stats",
    ...(process.env.NEXT_PUBLIC_SITE_X ? [process.env.NEXT_PUBLIC_SITE_X.trim()] : []),
    ...(process.env.NEXT_PUBLIC_SITE_LINKEDIN
      ? [process.env.NEXT_PUBLIC_SITE_LINKEDIN.trim()]
      : []),
    ...(process.env.NEXT_PUBLIC_SITE_PH ? [process.env.NEXT_PUBLIC_SITE_PH.trim()] : []),
  ],
  indexable:
    process.env.NEXT_PUBLIC_INDEXABLE === "true" ||
    (process.env.VERCEL_ENV === "production" &&
      process.env.NEXT_PUBLIC_INDEXABLE !== "false"),
  leagues: {
    ipl: { short: "IPL", long: "Indian Premier League" },
    psl: { short: "PSL", long: "Pakistan Super League" },
  },
} as const;

export type LeagueKey = keyof typeof site.leagues;
