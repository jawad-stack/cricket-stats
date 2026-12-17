export const site = {
  name: "Cricket Insights Studio",
  tagline: "IPL & PSL matchup analytics",
  url:
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
    "https://tactical-stats-engine.vercel.app",
  description:
    "Ask any IPL or PSL matchup, phase or leaderboard question and get exact ball-by-ball numbers, calculated with standard T20 scoring rules from Cricsheet data.",
  dataSource: { name: "Cricsheet", url: "https://cricsheet.org" },
  dataThrough: process.env.NEXT_PUBLIC_DATA_THROUGH ?? "2026-05-31",
  temporalCoverage: "2008-04-18/2026-05-31",
  matchCount: 1600,
  deliveryCount: 379531,
  owner: {
    name: "Cricket Insights Studio",
    url: "/about",
  },
  sameAs: ["https://github.com/jawad-stack/cricket-stats"],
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
