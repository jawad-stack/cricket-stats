import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LeaderboardView } from "@/components/LeaderboardView";
import { getPublicLeaderboard } from "@/lib/public-stats";

export const revalidate = 86400;
export const dynamicParams = true;

type Params = Promise<{ league: string; type: string; season: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { league, type, season } = await params;
  const d = await getPublicLeaderboard(league, type, season);
  if (!d) return {};
  const path = `/${d.league.key}/leaderboards/${d.config.slug}/${season}`;
  return {
    title: `${d.league.comp} ${season} ${d.config.title}`,
    description: d.answer.slice(0, 155),
    alternates: { canonical: path },
    openGraph: { url: path },
  };
}

export default async function SeasonLeaderboardPage({
  params,
}: {
  params: Params;
}) {
  const { league, type, season } = await params;
  const d = await getPublicLeaderboard(league, type, season);
  if (!d) notFound();
  return <LeaderboardView data={d} />;
}
