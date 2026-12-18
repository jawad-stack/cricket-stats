import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { PlayerDirectoryFilter } from "@/components/PlayerDirectoryFilter";
import { ogMeta } from "@/lib/og-meta";
import { getLeaguePlayers, parseLeague } from "@/lib/public-stats";
import { breadcrumbSchema } from "@/lib/schema";
import { fitTitle } from "@/lib/seo-title";
import { site } from "@/lib/site";

export const revalidate = 86400;
export const dynamicParams = true;

export function generateStaticParams() {
  return [{ league: "ipl" }, { league: "psl" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ league: string }>;
}): Promise<Metadata> {
  const { league } = await params;
  const parsed = parseLeague(league);
  if (!parsed) return {};
  const path = `/${parsed.key}/players`;
  const core = `${parsed.comp} Players A–Z`;
  const desc = `Browse qualifying ${site.leagues[parsed.key].long} (${parsed.comp}) batters and bowlers with career phase splits, bowling style breakdowns, and matchups.`;
  return {
    title: fitTitle(core),
    description: desc.slice(0, 155),
    ...ogMeta(path, core, desc),
  };
}

export default async function LeaguePlayersIndexPage({
  params,
}: {
  params: Promise<{ league: string }>;
}) {
  const { league } = await params;
  const parsed = parseLeague(league);
  if (!parsed) notFound();

  const players = await getLeaguePlayers(parsed.comp, 1500);
  const directoryItems = players.map((p) => ({
    slug: p.slug,
    fullName: p.fullName,
    balls: parsed.comp === "IPL" ? p.iplBalls : p.pslBalls,
  }));

  return (
    <article className="space-y-6">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: parsed.comp, path: `/${parsed.key}` },
          { name: "Players" },
        ]}
      />

      <header className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs sm:p-6 dark:border-stone-800 dark:bg-[#141B18]">
        <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-50">
          {parsed.comp} Players Index (A–Z)
        </h1>
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
          Showing {players.length.toLocaleString()} qualifying {parsed.comp}{" "}
          players (minimum 200 balls involvement or verified scorecard name).
          Data up to {site.dataThrough}.
        </p>
      </header>

      <PlayerDirectoryFilter
        leagueKey={parsed.key}
        comp={parsed.comp}
        players={directoryItems}
      />

      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: parsed.comp, path: `/${parsed.key}` },
          { name: "Players", path: `/${parsed.key}/players` },
        ])}
      />
    </article>
  );
}
