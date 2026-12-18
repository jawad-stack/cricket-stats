import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { ogMeta } from "@/lib/og-meta";
import {
  getLeagueHubData,
  LEADERBOARD_CONFIGS,
  parseLeague,
  type LeaderboardConfig,
} from "@/lib/public-stats";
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
  const longName = site.leagues[parsed.key].long;
  const path = `/${parsed.key}`;
  const core = `${parsed.comp} Stats: Matchups & Leaderboards`;
  const desc = `Explore ${longName} (${parsed.comp}) batter vs bowler head-to-heads, phase splits, player profiles, and qualified leaderboards from Cricsheet data.`;
  return {
    title: fitTitle(core),
    description: desc.slice(0, 155),
    ...ogMeta(path, core, desc, { hasOwnOgImage: true }),
  };
}

export default async function LeagueHubPage({
  params,
}: {
  params: Promise<{ league: string }>;
}) {
  const { league } = await params;
  const data = await getLeagueHubData(league);
  if (!data) notFound();

  const longName = site.leagues[data.league.key].long;

  return (
    <article className="space-y-6">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: data.league.comp },
        ]}
      />

      <header className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-50">
          {longName} ({data.league.comp}) Matchup &amp; Phase Analytics
        </h1>
        <p className="mt-2 text-base leading-relaxed text-stone-700 dark:text-stone-200">
          This hub covers {data.matches.toLocaleString()} {data.league.comp} matches ({data.balls.toLocaleString()} deliveries) from {data.minDate} through {data.maxDate}, computed directly from Cricsheet ball-by-ball records using standard T20 scoring rules.
        </p>
        <div className="mt-4 flex flex-wrap gap-3 text-xs">
          <Link
            href={`/${data.league.key}/players`}
            className="inline-flex min-h-11 items-center rounded-lg bg-[#0F4C3A] px-4 py-2 font-semibold text-white transition hover:bg-[#14614B] dark:bg-emerald-500 dark:text-stone-950"
          >
            Browse all {data.league.comp} players →
          </Link>
          <Link
            href={`/${data.league.key}/leaderboards`}
            className="inline-flex min-h-11 items-center rounded-lg border border-stone-300 bg-[#FAF8F4] px-4 py-2 font-semibold text-stone-800 transition hover:border-[#0F4C3A] dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-200"
          >
            Explore {data.league.comp} leaderboards →
          </Link>
          <Link
            href="/methodology"
            className="inline-flex min-h-11 items-center rounded-lg border border-stone-300 bg-[#FAF8F4] px-4 py-2 font-semibold text-stone-800 transition hover:border-[#0F4C3A] dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-200"
          >
            How we calculate these numbers
          </Link>
        </div>
      </header>

      <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <h2 className="mb-3 text-lg font-semibold text-stone-900 dark:text-stone-100">
          Qualified {data.league.comp} leaderboards
        </h2>
        <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          {(Object.values(LEADERBOARD_CONFIGS) as LeaderboardConfig[]).map((cfg) => (
            <li key={cfg.slug}>
              <Link
                href={`/${data.league.key}/leaderboards/${cfg.slug}`}
                className="flex min-h-11 flex-col justify-center rounded-lg border border-stone-200 bg-[#FAF8F4] p-3.5 transition hover:border-[#0F4C3A] dark:border-stone-800 dark:bg-[#0D1210]"
              >
                <span className="text-sm font-semibold text-[#0F4C3A] dark:text-emerald-400">
                  {data.league.comp} {cfg.title}
                </span>
                <span className="mt-1 text-stone-600 dark:text-stone-400">
                  {cfg.ruleSummary}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <h2 className="mb-3 text-lg font-semibold text-stone-900 dark:text-stone-100">
          Most-contested {data.league.comp} head-to-head matchups
        </h2>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          {data.topMatchups.map((m) => (
            <li key={m.path}>
              <Link
                href={m.path}
                className="flex min-h-11 items-center justify-between rounded-lg border border-stone-200 bg-[#FAF8F4] px-3.5 py-2 font-medium text-stone-800 transition hover:border-[#0F4C3A] hover:text-[#0F4C3A] dark:border-stone-800 dark:bg-[#0D1210] dark:text-stone-200 dark:hover:text-emerald-400"
              >
                <span className="truncate">{m.label}</span>
                <span className="ml-2 shrink-0 text-stone-500 dark:text-stone-400">
                  {m.balls} balls
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
            Featured {data.league.comp} players
          </h2>
          <Link
            href={`/${data.league.key}/players`}
            className="text-xs font-semibold text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
          >
            Full A–Z index →
          </Link>
        </div>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
          {data.topPlayers.map((p) => (
            <li key={p.slug}>
              <Link
                href={`/${data.league.key}/players/${p.slug}`}
                className="flex min-h-11 items-center justify-between rounded-lg border border-stone-200 bg-[#FAF8F4] px-3 py-2 font-medium text-stone-800 hover:border-[#0F4C3A] hover:text-[#0F4C3A] dark:border-stone-800 dark:bg-[#0D1210] dark:text-stone-200 dark:hover:text-emerald-400"
              >
                <span className="truncate">{p.fullName}</span>
                <span className="ml-1 shrink-0 text-stone-500 dark:text-stone-400">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-xs text-stone-600 dark:text-stone-400">
        <Link href={`/contact?page=${encodeURIComponent(`/${data.league.key}`)}`} className="underline underline-offset-4 hover:text-[#0F4C3A] dark:hover:text-emerald-400">
          Spotted an error? Report it
        </Link>
      </p>

      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: data.league.comp, path: `/${data.league.key}` },
        ])}
      />
    </article>
  );
}
