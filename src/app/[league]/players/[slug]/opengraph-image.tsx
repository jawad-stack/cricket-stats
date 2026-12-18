import { fmtNum } from "@/lib/answers";
import { ogCard, ogContentType, ogSize } from "@/lib/og";
import { getPublicPlayer } from "@/lib/public-stats";
import { site } from "@/lib/site";

export const size = ogSize;
export const contentType = ogContentType;
export const revalidate = 86400;

export default async function PlayerOgImage({
  params,
}: {
  params: Promise<{ league: string; slug: string }>;
}) {
  const { league, slug } = await params;
  const d = await getPublicPlayer(league, slug);
  const L = league.toUpperCase();

  return ogCard({
    kicker: `${L} player stats`,
    title: d?.player.fullName ?? site.name,
    stats: d
      ? d.primaryIsBowling
        ? [
            { label: "wickets", value: String(d.bowling.summary.bowlerWickets) },
            { label: "economy", value: fmtNum(d.bowling.summary.bowlingEconomy) },
            { label: "overs", value: d.bowling.summary.overs },
          ]
        : [
            { label: "runs", value: d.batting.summary.runs.toLocaleString() },
            { label: "strike rate", value: fmtNum(d.batting.summary.battingStrikeRate, 1) },
            { label: "average", value: fmtNum(d.batting.summary.battingAverage) },
          ]
      : [],
    footer: `Ball-by-ball data from Cricsheet · Data up to ${d?.dataThrough ?? site.dataThrough}`,
  });
}
