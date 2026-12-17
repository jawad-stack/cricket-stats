import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LeaderboardView } from "@/components/LeaderboardView";
import { getPublicLeaderboard } from "@/lib/public-stats";

export const revalidate = 86400;
export const dynamicParams = true;

type Params = Promise<{ league: string; type: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { league, type } = await params;
  const d = await getPublicLeaderboard(league, type);
  if (!d) return {};
  const path = `/${d.league.key}/leaderboards/${d.config.slug}`;
  return {
    title: `${d.league.comp} ${d.config.title}`,
    description: d.answer.slice(0, 155),
    alternates: { canonical: path },
    openGraph: { url: path },
  };
}

export default async function LeaderboardPage({
  params,
}: {
  params: Params;
}) {
  const { league, type } = await params;
  const d = await getPublicLeaderboard(league, type);
  if (!d) notFound();
  return <LeaderboardView data={d} />;
}
