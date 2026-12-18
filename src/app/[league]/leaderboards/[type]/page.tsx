import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LeaderboardView } from "@/components/LeaderboardView";
import { LEADERBOARD_LABELS } from "@/lib/leaderboards";
import { ogMeta } from "@/lib/og-meta";
import { getPublicLeaderboard } from "@/lib/public-stats";
import { fitTitle } from "@/lib/seo-title";

export const revalidate = 86400;
export const dynamicParams = true;

export function generateStaticParams() {
  return ["ipl", "psl"].flatMap((league) =>
    Object.keys(LEADERBOARD_LABELS).map((type) => ({ league, type }))
  );
}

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
  const core =
    LEADERBOARD_LABELS[d.config.slug]?.title(d.league.comp) ??
    `${d.league.comp} ${d.config.title}`;
  return {
    title: fitTitle(core),
    description: d.answer.slice(0, 155),
    ...ogMeta(path, core, d.answer, { hasOwnOgImage: true }),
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
