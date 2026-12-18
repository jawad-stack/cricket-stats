import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { ShareButton } from "@/components/ShareButton";
import { fmtNum } from "@/lib/answers";
import { LEADERBOARD_LABELS } from "@/lib/leaderboards";
import {
  getPublicLeaderboard,
  LEADERBOARD_CONFIGS,
  type LeaderboardConfig,
} from "@/lib/public-stats";
import { breadcrumbSchema, faqSchema } from "@/lib/schema";
import { site } from "@/lib/site";

type PublicLeaderboardData = NonNullable<
  Awaited<ReturnType<typeof getPublicLeaderboard>>
>;

export function LeaderboardView({ data }: { data: PublicLeaderboardData }) {
  const {
    league,
    config,
    season,
    seasons,
    minMatches,
    minBalls,
    headingTitle,
    dataThrough,
    entries,
    nearQualifiers,
    topThreeNarratives,
    answer,
    faq,
  } = data;
  const basePath = `/${league.key}/leaderboards/${config.slug}`;
  const currentPath = season ? `${basePath}/${season}` : basePath;
  const otherLeagueKey = league.key === "ipl" ? "psl" : "ipl";
  const otherLeagueComp = otherLeagueKey.toUpperCase();

  return (
    <article className="space-y-6">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: league.comp, path: `/${league.key}` },
          { name: "Leaderboards", path: `/${league.key}/leaderboards` },
          {
            name: LEADERBOARD_LABELS[config.slug]?.title(league.comp) ?? config.title,
            path: season ? basePath : undefined,
          },
          ...(season ? [{ name: season }] : []),
        ]}
      />

      <header className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-50">
              {headingTitle}
            </h1>
            <p className="qualifier text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
              Minimum {minMatches} matches and {minBalls} balls · Data up to {dataThrough}
            </p>
            <p className="text-base leading-relaxed text-stone-700 dark:text-stone-200">
              {answer}
            </p>
            <p className="text-xs text-stone-600 dark:text-stone-400">
              Source:{" "}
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
          <ShareButton title={headingTitle} text={answer} />
        </div>

        {seasons.length > 0 && (
          <div className="mt-5 border-t border-stone-200 pt-4 dark:border-stone-800">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
              Browse by season
            </p>
            <ul className="flex flex-wrap gap-1.5 text-xs">
              <li>
                <Link
                  href={basePath}
                  className={`inline-flex min-h-11 items-center rounded-lg border px-3 py-1.5 font-medium transition ${
                    !season
                      ? "border-[#0F4C3A] bg-[#0F4C3A] text-white"
                      : "border-stone-200 bg-[#FAF8F4] text-stone-700 hover:border-[#0F4C3A] dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-300"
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
                        ? "border-[#0F4C3A] bg-[#0F4C3A] text-white"
                        : "border-stone-200 bg-[#FAF8F4] text-stone-700 hover:border-[#0F4C3A] dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-300"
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

      {/* Top 3 Narrative (Task 6) */}
      {topThreeNarratives.length > 0 && (
        <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="mb-2.5 text-lg font-semibold text-stone-900 dark:text-stone-100">
            Top three performers in focus
          </h2>
          <ul className="space-y-2 text-sm leading-relaxed text-stone-700 dark:text-stone-200">
            {topThreeNarratives.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Ranked HTML table */}
      <section className="rounded-xl border border-stone-300 bg-white p-4 shadow-xs sm:p-5 dark:border-stone-800 dark:bg-[#141B18]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
            Top 25 qualified {config.role === "bowler" ? "bowlers" : "batters"}
          </h2>
          <span className="text-[11px] font-medium text-stone-500 md:hidden dark:text-stone-400">
            Swipe columns →
          </span>
        </div>
        <div
          role="region"
          aria-label="Qualified players leaderboard table"
          tabIndex={0}
          className="overflow-x-auto rounded-lg border border-stone-200 dark:border-stone-800"
        >
          <table className="w-full min-w-[700px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-[#FAF8F4] uppercase tracking-wider text-stone-600 dark:border-stone-800 dark:bg-[#0D1210] dark:text-stone-400">
                <th scope="col" className="px-3.5 py-2.5 font-semibold">Rank</th>
                <th
                  scope="col"
                  className="sticky left-0 z-10 bg-[#FAF8F4] px-3.5 py-2.5 font-semibold shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)] dark:bg-[#0D1210]"
                >
                  Player
                </th>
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
            <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
              {entries.map((entry) => (
                <tr key={entry.player} className="group hover:bg-[#FAF8F4] dark:hover:bg-stone-900/40">
                  <td className="font-mono-num px-3.5 py-3 font-bold text-stone-700 dark:text-stone-300">
                    {entry.rank}
                  </td>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 bg-white px-3.5 py-3 font-semibold text-stone-900 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)] group-hover:bg-[#FAF8F4] dark:bg-[#141B18] dark:text-stone-100 dark:group-hover:bg-stone-900"
                  >
                    {entry.slug ? (
                      <Link
                        href={`/${league.key}/players/${entry.slug}`}
                        className="inline-flex min-h-8 items-center text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
                      >
                        {entry.displayName}
                      </Link>
                    ) : (
                      entry.displayName
                    )}
                  </th>
                  <td className="font-mono-num px-3.5 py-3 text-right">{entry.matches}</td>
                  <td className="font-mono-num px-3.5 py-3 text-right font-semibold">{entry.runs.toLocaleString()}</td>
                  <td className="font-mono-num px-3.5 py-3 text-right">{entry.balls.toLocaleString()}</td>
                  <td className="font-mono-num px-3.5 py-3 text-right">{entry.dismissals}</td>
                  <td className="font-mono-num px-3.5 py-3 text-right">{fmtNum(entry.average)}</td>
                  <td className="font-mono-num px-3.5 py-3 text-right">{fmtNum(entry.strikeRate, 1)}</td>
                  <td className="font-mono-num px-3.5 py-3 text-right">{fmtNum(entry.economy)}</td>
                  <td className="font-mono-num px-3.5 py-3 text-right">{fmtNum(entry.dotBallPct, 1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Just outside the list + Methodology explanation (Task 6) */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {nearQualifiers.length > 0 && (
          <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
            <h2 className="mb-2.5 text-base font-semibold text-stone-900 dark:text-stone-100">
              Just outside the qualifying threshold
            </h2>
            <p className="mb-2 text-xs text-stone-600 dark:text-stone-400">
              Players below {minMatches} matches or {minBalls} balls who would otherwise rank near the top:
            </p>
            <ul className="space-y-1.5 text-xs text-stone-700 dark:text-stone-300">
              {nearQualifiers.map((nq) => (
                <li key={nq.player}>
                  <strong>{nq.displayName}</strong> — {nq.matches} matches, {nq.balls} balls ({nq.runs} runs, econ {fmtNum(nq.economy)}, SR {fmtNum(nq.strikeRate, 1)}).
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="mb-2.5 text-base font-semibold text-stone-900 dark:text-stone-100">
            How this list is calculated
          </h2>
          <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-300">
            Every rate is computed directly in PostgreSQL from precomputed Cricsheet aggregates. Wides never count as batter balls faced or legal bowler deliveries, no-balls count for batters only, and run-outs are excluded from bowler wickets.{" "}
            <Link href="/methodology" className="font-semibold text-[#0F4C3A] underline underline-offset-4 dark:text-emerald-400">
              Read full methodology
            </Link>
            .
          </p>
          <p className="mt-3 text-xs text-stone-600 dark:text-stone-400">
            Compare in other league:{" "}
            <Link
              href={`/${otherLeagueKey}/leaderboards/${config.slug}`}
              className="font-semibold text-[#0F4C3A] underline underline-offset-4 dark:text-emerald-400"
            >
              {otherLeagueComp} {config.title} →
            </Link>
          </p>
        </section>
      </div>

      {/* FAQ */}
      <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <h2 className="mb-3 text-lg font-semibold text-stone-900 dark:text-stone-100">
          Frequently asked questions
        </h2>
        <div className="space-y-4 text-sm">
          {faq.map((x) => (
            <div key={x.q}>
              <h3 className="font-semibold text-stone-900 dark:text-stone-100">{x.q}</h3>
              <p className="mt-1 text-stone-600 dark:text-stone-300">{x.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Other leaderboards */}
      <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <h2 className="mb-3 text-base font-semibold text-stone-900 dark:text-stone-100">
          Other {league.comp} leaderboards
        </h2>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          {(Object.values(LEADERBOARD_CONFIGS) as LeaderboardConfig[])
            .filter((c) => c.slug !== config.slug)
            .map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/${league.key}/leaderboards/${c.slug}`}
                  className="flex min-h-11 items-center justify-between rounded-lg border border-stone-200 bg-[#FAF8F4] px-3.5 py-2 font-medium text-stone-700 hover:border-[#0F4C3A] hover:text-[#0F4C3A] dark:border-stone-800 dark:bg-[#0D1210] dark:text-stone-300 dark:hover:text-emerald-400"
                >
                  <span>{LEADERBOARD_LABELS[c.slug]?.title(league.comp) ?? `${league.comp} ${c.title}`}</span>
                  <span>→</span>
                </Link>
              </li>
            ))}
        </ul>
      </section>

      <p className="text-xs text-stone-600 dark:text-stone-400">
        <Link href={`/contact?page=${encodeURIComponent(currentPath)}`} className="underline underline-offset-4 hover:text-[#0F4C3A] dark:hover:text-emerald-400">
          Spotted an error? Report it
        </Link>
      </p>

      <JsonLd
        data={[
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: league.comp, path: `/${league.key}` },
            { name: "Leaderboards", path: `/${league.key}/leaderboards` },
            { name: `${config.title}${season ? ` ${season}` : ""}`, path: currentPath },
          ]),
          faqSchema(faq),
        ]}
      />
    </article>
  );
}
