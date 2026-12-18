import { fmtNum } from "@/lib/answers";
import { ogCard, ogContentType, ogSize } from "@/lib/og";
import { getPublicPlayerVsType } from "@/lib/public-stats";
import { site } from "@/lib/site";

export const size = ogSize;
export const contentType = ogContentType;
export const revalidate = 86400;

export default async function PlayerVsTypeOgImage({
  params,
}: {
  params: Promise<{ league: string; slug: string; type: string }>;
}) {
  const { league, slug, type } = await params;
  const d = await getPublicPlayerVsType(league, slug, type);
  const L = league.toUpperCase();

  return ogCard({
    kicker: `${L} bowling split`,
    title: d ? `${d.player.fullName} vs ${d.bowlingType.label}` : site.name,
    stats: d
      ? [
          { label: "runs", value: String(d.stats.summary.runs) },
          { label: "balls", value: String(d.stats.summary.ballsFaced) },
          { label: "strike rate", value: fmtNum(d.stats.summary.battingStrikeRate, 1) },
          { label: "dismissals", value: String(d.stats.summary.dismissals) },
        ]
      : [],
    footer: `Ball-by-ball data from Cricsheet · Data up to ${d?.dataThrough ?? site.dataThrough}`,
  });
}
