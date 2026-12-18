import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LeaderboardView } from "@/components/LeaderboardView";
import { LEADERBOARD_LABELS } from "@/lib/leaderboards";
import { ogMeta } from "@/lib/og-meta";
import { getPublicLeaderboard } from "@/lib/public-stats";
import { fitTitle } from "@/lib/seo-title";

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
  const baseTitle =
    LEADERBOARD_LABELS[d.config.slug]?.title(d.league.comp) ??
    `${d.league.comp} ${d.config.title}`;
  const core = `${season} ${baseTitle}`;
  return {
    title: fitTitle(core),
    description: d.answer.slice(0, 155),
    ...ogMeta(path, core, d.answer, { hasOwnOgImage: true }),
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
