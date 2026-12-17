import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import {
  getLeagueSeasons,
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
  const path = `/${parsed.key}/leaderboards`;
  return {
    title: `${parsed.comp} Qualified Batting & Bowling Leaderboards`,
    description: `Explore qualified ${site.leagues[parsed.key].long} (${parsed.comp}) leaderboards with transparent match and ball minimums.`,
    alternates: { canonical: path },
    openGraph: { url: path },
  };
}

export default async function LeagueLeaderboardsIndexPage({
  params,
}: {
  params: Promise<{ league: string }>;
}) {
  const { league } = await params;
  const parsed = parseLeague(league);
  if (!parsed) notFound();

  const seasons = await getLeagueSeasons(parsed.comp);

  return (
    <article className="space-y-6">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: parsed.comp, path: `/${parsed.key}` },
          { name: "Leaderboards" },
        ]}
      />

      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
          {parsed.comp} Qualified Batting &amp; Bowling Leaderboards
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Every leaderboard enforces explicit minimum matches and balls thresholds so small-sample cameos never skew rankings. Data up to {site.dataThrough}.
        </p>
      </header>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {(Object.values(LEADERBOARD_CONFIGS) as LeaderboardConfig[]).map((cfg) => (
          <div
            key={cfg.slug}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                <Link
                  href={`/${parsed.key}/leaderboards/${cfg.slug}`}
                  className="text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
                >
                  {parsed.comp} {cfg.title} →
                </Link>
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {cfg.ruleSummary}
              </p>
            </div>
            {seasons.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                {seasons.slice(0, 5).map((yr) => (
                  <Link
                    key={yr}
                    href={`/${parsed.key}/leaderboards/${cfg.slug}/${yr}`}
                    className="inline-flex min-h-11 items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-medium text-slate-700 hover:border-emerald-500/50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                  >
                    {yr}
                  </Link>
                ))}
              </div>
            )}
          </div>
        ))}
      </section>

      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: parsed.comp, path: `/${parsed.key}` },
          { name: "Leaderboards", path: `/${parsed.key}/leaderboards` },
        ])}
      />
    </article>
  );
}
