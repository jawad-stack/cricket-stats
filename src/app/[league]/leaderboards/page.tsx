import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { LEADERBOARD_LABELS } from "@/lib/leaderboards";
import { ogMeta } from "@/lib/og-meta";
import {
  getLeagueSeasons,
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
  const path = `/${parsed.key}/leaderboards`;
  const core = `${parsed.comp} Leaderboards`;
  const desc = `Explore qualified ${site.leagues[parsed.key].long} (${parsed.comp}) batting and bowling leaderboards with transparent match and ball minimums.`;
  return {
    title: fitTitle(core),
    description: desc.slice(0, 155),
    ...ogMeta(path, core, desc),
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

      <header className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-50">
          {parsed.comp} Qualified Batting &amp; Bowling Leaderboards
        </h1>
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
          Every leaderboard enforces explicit minimum matches and balls thresholds so small-sample cameos never skew rankings. Data up to {site.dataThrough}.
        </p>
      </header>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {(Object.values(LEADERBOARD_CONFIGS) as LeaderboardConfig[]).map((cfg) => (
          <div
            key={cfg.slug}
            className="flex flex-col justify-between rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]"
          >
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                <Link
                  href={`/${parsed.key}/leaderboards/${cfg.slug}`}
                  className="text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
                >
                  {LEADERBOARD_LABELS[cfg.slug]?.title(parsed.comp) ?? `${parsed.comp} ${cfg.title}`} →
                </Link>
              </h2>
              <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
                {cfg.ruleSummary}
              </p>
            </div>
            {seasons.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                {seasons.slice(0, 5).map((yr) => (
                  <Link
                    key={yr}
                    href={`/${parsed.key}/leaderboards/${cfg.slug}/${yr}`}
                    className="inline-flex min-h-11 items-center rounded-lg border border-stone-200 bg-[#FAF8F4] px-2.5 font-medium text-stone-700 hover:border-[#0F4C3A] dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-300"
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
