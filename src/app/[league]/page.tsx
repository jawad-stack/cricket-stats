import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import {
  getLeagueHubData,
  LEADERBOARD_CONFIGS,
  parseLeague,
  type LeaderboardConfig,
} from "@/lib/public-stats";
import { breadcrumbSchema } from "@/lib/schema";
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
  return {
    title: `${parsed.comp} Ball-by-Ball Stats, Matchups & Leaderboards`,
    description: `Explore ${longName} (${parsed.comp}) batter vs bowler head-to-heads, phase splits, player profiles, and qualified leaderboards from Cricsheet data.`,
    alternates: { canonical: path },
    openGraph: { url: path },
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

      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
          {longName} ({data.league.comp}) Matchup &amp; Phase Analytics
        </h1>
        <p className="mt-2 text-base leading-relaxed text-slate-700 dark:text-slate-200">
          This hub covers {data.matches.toLocaleString()} {data.league.comp} matches ({data.balls.toLocaleString()} deliveries) from {data.minDate} through {data.maxDate}, computed directly from Cricsheet ball-by-ball records using standard T20 scoring rules.
        </p>
        <div className="mt-4 flex flex-wrap gap-3 text-xs">
          <Link
            href={`/${data.league.key}/players`}
            className="inline-flex min-h-11 items-center rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white transition hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950"
          >
            Browse all {data.league.comp} players →
          </Link>
          <Link
            href={`/${data.league.key}/leaderboards`}
            className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 font-semibold text-slate-700 transition hover:border-emerald-500/50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            Explore {data.league.comp} leaderboards →
          </Link>
          <Link
            href="/methodology"
            className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 font-semibold text-slate-700 transition hover:border-emerald-500/50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            How we calculate these numbers
          </Link>
        </div>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="mb-3 text-lg font-semibold text-slate-900 dark:text-slate-100">
          Qualified {data.league.comp} leaderboards
        </h2>
        <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          {(Object.values(LEADERBOARD_CONFIGS) as LeaderboardConfig[]).map((cfg) => (
            <li key={cfg.slug}>
              <Link
                href={`/${data.league.key}/leaderboards/${cfg.slug}`}
                className="flex min-h-11 flex-col justify-center rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 transition hover:border-emerald-500/50 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                  {data.league.comp} {cfg.title}
                </span>
                <span className="mt-1 text-slate-600 dark:text-slate-400">
                  {cfg.ruleSummary}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="mb-3 text-lg font-semibold text-slate-900 dark:text-slate-100">
          Most-contested {data.league.comp} head-to-head matchups
        </h2>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          {data.topMatchups.map((m) => (
            <li key={m.path}>
              <Link
                href={m.path}
                className="flex min-h-11 items-center justify-between rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2 font-medium text-slate-800 transition hover:border-emerald-500/50 hover:text-emerald-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:text-emerald-400"
              >
                <span className="truncate">{m.label}</span>
                <span className="ml-2 shrink-0 text-slate-500 dark:text-slate-400">
                  {m.balls} balls
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Featured {data.league.comp} players
          </h2>
          <Link
            href={`/${data.league.key}/players`}
            className="text-xs font-semibold text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
          >
            Full A–Z index →
          </Link>
        </div>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
          {data.topPlayers.map((p) => (
            <li key={p.slug}>
              <Link
                href={`/${data.league.key}/players/${p.slug}`}
                className="flex min-h-11 items-center justify-between rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 font-medium text-slate-800 hover:border-emerald-500/50 hover:text-emerald-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:text-emerald-400"
              >
                <span className="truncate">{p.fullName}</span>
                <span className="ml-1 shrink-0 text-slate-500 dark:text-slate-400">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: data.league.comp, path: `/${data.league.key}` },
        ])}
      />
    </article>
  );
}
