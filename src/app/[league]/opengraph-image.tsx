import { ogCard, ogContentType, ogSize } from "@/lib/og";
import { getLeagueHubData } from "@/lib/public-stats";
import { site } from "@/lib/site";

export const size = ogSize;
export const contentType = ogContentType;
export const revalidate = 86400;

export default async function LeagueOgImage({
  params,
}: {
  params: Promise<{ league: string }>;
}) {
  const { league } = await params;
  const d = await getLeagueHubData(league);
  const L = league.toUpperCase();

  return ogCard({
    kicker: "League stats",
    title: d ? `${d.league.comp} Stats & Matchups` : `${L} Stats`,
    stats: d
      ? [
          { label: "matches", value: d.matches.toLocaleString() },
          { label: "deliveries", value: d.balls.toLocaleString() },
          { label: "seasons", value: String(d.seasons.length) },
        ]
      : [],
    footer: `Ball-by-ball data from Cricsheet · Data up to ${d?.maxDate ?? site.dataThrough}`,
  });
}
