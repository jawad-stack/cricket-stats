import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { ShareButton } from "@/components/ShareButton";
import { fmtNum } from "@/lib/answers";
import {
  getPublicLeaderboard,
  LEADERBOARD_CONFIGS,
  type LeaderboardConfig,
} from "@/lib/public-stats";
import { breadcrumbSchema } from "@/lib/schema";
import { site } from "@/lib/site";

type PublicLeaderboardData = NonNullable<
  Awaited<ReturnType<typeof getPublicLeaderboard>>
>;

export function LeaderboardView({ data }: { data: PublicLeaderboardData }) {
  const { league, config, season, seasons, minMatches, minBalls, entries, answer } = data;
  const basePath = `/${league.key}/leaderboards/${config.slug}`;
  const currentPath = season ? `${basePath}/${season}` : basePath;

  return (
    <article className="space-y-6">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: league.comp, path: `/${league.key}` },
          { name: "Leaderboards", path: `/${league.key}/leaderboards` },
          { name: config.title, path: season ? basePath : undefined },
          ...(season ? [{ name: season }] : []),
        ]}
      />

      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
              {league.comp} {season ? `${season} ` : ""}
              {config.title} (min {minMatches} matches, {minBalls} balls)
            </h1>
            <p className="text-base leading-relaxed text-slate-700 dark:text-slate-200">
              {answer}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Qualifying rule: minimum {minMatches} matches and {minBalls} balls · Data up to {site.dataThrough} · Source:{" "}
              <a
                href={site.dataSource.url}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4"
              >
                {site.dataSource.name}
              </a>
            </p>
          </div>
          <ShareButton title={`${league.comp} ${config.title}`} text={answer} />
        </div>

        {/* Season filter links */}
        {seasons.length > 0 && (
          <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Browse by season
            </p>
            <ul className="flex flex-wrap gap-1.5 text-xs">
              <li>
                <Link
                  href={basePath}
                  className={`inline-flex min-h-11 items-center rounded-lg border px-3 py-1.5 font-medium transition ${
                    !season
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-500/50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                  }`}
                >
                  All seasons
                </Link>
              </li>
              {seasons.map((yr) => (
                <li key={yr}>
                  <Link
                    href={`${basePath}/${yr}`}
                    className={`inline-flex min-h-11 items-center rounded-lg border px-3 py-1.5 font-medium transition ${
                      season === yr
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-500/50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                    }`}
                  >
                    {yr}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </header>

      {/* Ranked HTML table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="mb-3 text-lg font-semibold text-slate-900 dark:text-slate-100">
          Top 25 qualified {config.role === "bowler" ? "bowlers" : "batters"}
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th scope="col" className="px-3.5 py-2.5 font-semibold">Rank</th>
                <th scope="col" className="px-3.5 py-2.5 font-semibold">Player</th>
                <th scope="col" className="px-3.5 py-2.5 text-right font-semibold">Matches</th>
                <th scope="col" className="px-3.5 py-2.5 text-right font-semibold">Runs</th>
                <th scope="col" className="px-3.5 py-2.5 text-right font-semibold">Balls</th>
                <th scope="col" className="px-3.5 py-2.5 text-right font-semibold">
                  {config.role === "bowler" ? "Wickets" : "Outs"}
                </th>
                <th scope="col" className="px-3.5 py-2.5 text-right font-semibold">Average</th>
                <th scope="col" className="px-3.5 py-2.5 text-right font-semibold">Strike Rate</th>
                <th scope="col" className="px-3.5 py-2.5 text-right font-semibold">Economy</th>
                <th scope="col" className="px-3.5 py-2.5 text-right font-semibold">Dot %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {entries.map((entry) => (
                <tr key={entry.player} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-3.5 py-2.5 font-bold text-slate-700 dark:text-slate-300">
                    {entry.rank}
                  </td>
                  <th scope="row" className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-slate-100">
                    {entry.slug ? (
                      <Link
                        href={`/${league.key}/players/${entry.slug}`}
                        className="text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
                      >
                        {entry.displayName}
                      </Link>
                    ) : (
                      entry.displayName
                    )}
                  </th>
                  <td className="px-3.5 py-2.5 text-right">{entry.matches}</td>
                  <td className="px-3.5 py-2.5 text-right font-semibold">{entry.runs.toLocaleString()}</td>
                  <td className="px-3.5 py-2.5 text-right">{entry.balls.toLocaleString()}</td>
                  <td className="px-3.5 py-2.5 text-right">{entry.dismissals}</td>
                  <td className="px-3.5 py-2.5 text-right">{fmtNum(entry.average)}</td>
                  <td className="px-3.5 py-2.5 text-right">{fmtNum(entry.strikeRate, 1)}</td>
                  <td className="px-3.5 py-2.5 text-right">{fmtNum(entry.economy)}</td>
                  <td className="px-3.5 py-2.5 text-right">{fmtNum(entry.dotBallPct, 1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Other leaderboards */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-slate-100">
          Other {league.comp} leaderboards
        </h2>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          {(Object.values(LEADERBOARD_CONFIGS) as LeaderboardConfig[])
            .filter((c) => c.slug !== config.slug)
            .map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/${league.key}/leaderboards/${c.slug}`}
                  className="flex min-h-11 items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 font-medium text-slate-700 hover:border-emerald-500/50 hover:text-emerald-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300 dark:hover:text-emerald-400"
                >
                  <span>{league.comp} {c.title}</span>
                  <span>→</span>
                </Link>
              </li>
            ))}
        </ul>
      </section>

      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: league.comp, path: `/${league.key}` },
          { name: "Leaderboards", path: `/${league.key}/leaderboards` },
          { name: `${config.title}${season ? ` ${season}` : ""}`, path: currentPath },
        ])}
      />
    </article>
  );
}
