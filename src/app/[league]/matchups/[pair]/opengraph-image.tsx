import { fmtNum } from "@/lib/answers";
import { ogCard, ogContentType, ogSize } from "@/lib/og";
import { getPublicMatchup } from "@/lib/public-stats";
import { site } from "@/lib/site";

export const size = ogSize;
export const contentType = ogContentType;
export const revalidate = 86400;

export default async function MatchupOgImage({
  params,
}: {
  params: Promise<{ league: string; pair: string }>;
}) {
  const { league, pair } = await params;
  const d = await getPublicMatchup(league, pair);
  const s = d?.stats.summary;

  return ogCard({
    kicker: `${league.toUpperCase()} head-to-head`,
    title: d ? `${d.batterName} vs ${d.bowlerName}` : site.name,
    stats: s
      ? [
          { label: "runs", value: String(s.runs) },
          { label: "balls", value: String(s.ballsFaced) },
          { label: "dismissals", value: String(s.dismissals) },
          { label: "strike rate", value: fmtNum(s.battingStrikeRate, 1) },
        ]
      : [],
    footer: `Ball-by-ball data from Cricsheet · Data up to ${d?.dataThrough ?? site.dataThrough}`,
  });
}
