import { fmtNum } from "@/lib/answers";
import { LEADERBOARD_LABELS } from "@/lib/leaderboards";
import { ogCard, ogContentType, ogSize } from "@/lib/og";
import { getPublicLeaderboard } from "@/lib/public-stats";
import { site } from "@/lib/site";

export const size = ogSize;
export const contentType = ogContentType;
export const revalidate = 86400;

export default async function SeasonLeaderboardOgImage({
  params,
}: {
  params: Promise<{ league: string; type: string; season: string }>;
}) {
  const { league, type, season } = await params;
  const d = await getPublicLeaderboard(league, type, season);
  const L = league.toUpperCase();
  const baseTitle = LEADERBOARD_LABELS[type]?.title(L) ?? `${L} Leaderboard`;

  return ogCard({
    kicker: `${L} ${season} leaderboard`,
    title: `${season} ${baseTitle}`,
    stats: d
      ? d.entries.slice(0, 3).map((e) => {
          const val = e[d.config.highlightKey];
          const valStr = typeof val === "number" ? fmtNum(val) : String(val ?? "—");
          return {
            label: `#${e.rank} ${e.displayName}`,
            value: `${valStr}${d.config.highlightSuffix ?? ""}`,
          };
        })
      : [],
    footer: `Ball-by-ball data from Cricsheet · Data up to ${d?.dataThrough ?? site.dataThrough}`,
  });
}
