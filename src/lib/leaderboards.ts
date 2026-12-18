export const LEADERBOARD_LABELS: Record<
  string,
  { title: (L: string) => string; h1: (L: string) => string }
> = {
  "most-runs": {
    title: (L) => `Most Runs in ${L} History`,
    h1: (L) => `Most Runs in ${L} History`,
  },
  "most-wickets": {
    title: (L) => `Most Wickets in ${L} History`,
    h1: (L) => `Most Wickets in ${L} History`,
  },
  "best-strike-rate": {
    title: (L) => `Best ${L} Batting Strike Rates`,
    h1: (L) => `Best Batting Strike Rates in the ${L}`,
  },
  "best-average": {
    title: (L) => `Best ${L} Batting Averages`,
    h1: (L) => `Best Batting Averages in the ${L}`,
  },
  "death-overs-economy": {
    title: (L) => `Best ${L} Death-Over Economy Rates`,
    h1: (L) => `Best Death-Over Economy Rates in the ${L} (Overs 16–20)`,
  },
  "powerplay-strike-rate": {
    title: (L) => `Best ${L} Powerplay Strike Rates`,
    h1: (L) => `Best Powerplay Strike Rates in the ${L} (Overs 1–6)`,
  },
  "middle-overs-economy": {
    title: (L) => `Best ${L} Middle-Overs Economy Rates`,
    h1: (L) => `Best Middle-Overs Economy Rates in the ${L} (Overs 7–15)`,
  },
};
