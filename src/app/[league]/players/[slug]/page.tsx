import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { ShareButton } from "@/components/ShareButton";
import { fmtNum } from "@/lib/answers";
import { ogMeta } from "@/lib/og-meta";
import { getPublicPlayer, getTopPlayerParams } from "@/lib/public-stats";
import { breadcrumbSchema, faqSchema } from "@/lib/schema";
import { fitTitle, shortName } from "@/lib/seo-title";
import { site } from "@/lib/site";

export const revalidate = 86400;
export const dynamicParams = true;

export async function generateStaticParams() {
  return getTopPlayerParams(50);
}

type Params = Promise<{ league: string; slug: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { league, slug } = await params;
  const d = await getPublicPlayer(league, slug);
  if (!d) return {};
  const path = `/${d.league.key}/players/${d.player.slug}`;
  const core = `${shortName(d.player.fullName)} ${d.league.comp} Stats & Matchups`;
  return {
    title: fitTitle(core),
    description: d.answer.slice(0, 155),
    ...ogMeta(path, core, d.answer, { hasOwnOgImage: true, type: "article" }),
  };
}

export default async function PlayerProfilePage({
  params,
}: {
  params: Params;
}) {
  const { league, slug } = await params;
  const d = await getPublicPlayer(league, slug);
  if (!d) notFound();

  const bat = d.batting.summary;
  const bowl = d.bowling.summary;
  const primaryResult = d.primaryIsBowling ? d.bowling : d.batting;
  const path = `/${d.league.key}/players/${d.player.slug}`;

  return (
    <article className="space-y-6">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: d.league.comp, path: `/${d.league.key}` },
          { name: "Players", path: `/${d.league.key}/players` },
          { name: d.player.fullName },
        ]}
      />

      <header className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-50">
              {d.player.fullName} in the {d.league.comp}
            </h1>
            <p className="text-base leading-relaxed text-stone-700 dark:text-stone-200">
              {d.answer}
            </p>
            <p className="text-xs text-stone-600 dark:text-stone-400">
              Data up to {d.dataThrough} · Source:{" "}
              <a
                href={site.dataSource.url}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4"
              >
                Cricsheet ball-by-ball data
              </a>
            </p>
          </div>
          <ShareButton
            title={`${d.player.fullName} ${d.league.comp} stats`}
            text={d.answer}
          />
        </div>
      </header>

      {/* Task 5: Key Takeaways */}
      {d.takeaways.length > 0 && (
        <section
          aria-labelledby="takeaways"
          className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]"
        >
          <h2 id="takeaways" className="mb-2.5 text-lg font-semibold text-stone-900 dark:text-stone-100">
            Key takeaways
          </h2>
          <ul className="space-y-2 text-sm leading-relaxed text-stone-700 dark:text-stone-200">
            {d.takeaways.map((t) => (
              <li key={t} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F4C3A] dark:bg-emerald-400" aria-hidden="true" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
          {d.paceVsSpinSentence && (
            <p className="mt-3 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
              {d.paceVsSpinSentence}
            </p>
          )}
          {d.trendSentence && (
            <p className="mt-2 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
              {d.trendSentence}
            </p>
          )}
        </section>
      )}

      {/* Career Summary Tables */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {bat.ballsFaced > 0 && (
          <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
            <h2 className="mb-3 text-lg font-semibold text-stone-900 dark:text-stone-100">
              Batting summary
            </h2>
            <table className="w-full border-collapse text-xs">
              <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
                <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Runs</th><td className="py-2 text-right font-bold">{bat.runs.toLocaleString()}</td></tr>
                <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Balls faced</th><td className="py-2 text-right">{bat.ballsFaced.toLocaleString()}</td></tr>
                <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Dismissals</th><td className="py-2 text-right">{bat.dismissals}</td></tr>
                <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Strike rate</th><td className="py-2 text-right">{fmtNum(bat.battingStrikeRate, 1)}</td></tr>
                <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Average</th><td className="py-2 text-right">{fmtNum(bat.battingAverage)}</td></tr>
                <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Fours / Sixes</th><td className="py-2 text-right">{bat.fours} / {bat.sixes}</td></tr>
                <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Dot-ball % / Boundary %</th><td className="py-2 text-right">{fmtNum(bat.dotBallPct, 1)}% / {fmtNum(bat.boundaryPct, 1)}%</td></tr>
              </tbody>
            </table>
          </section>
        )}

        {bowl.legalBowlerBalls > 0 && (
          <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
            <h2 className="mb-3 text-lg font-semibold text-stone-900 dark:text-stone-100">
              Bowling summary
            </h2>
            <table className="w-full border-collapse text-xs">
              <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
                <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Bowler wickets</th><td className="py-2 text-right font-bold">{bowl.bowlerWickets}</td></tr>
                <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Overs bowled</th><td className="py-2 text-right">{bowl.overs}</td></tr>
                <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Runs conceded</th><td className="py-2 text-right">{bowl.runs.toLocaleString()}</td></tr>
                <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Economy rate</th><td className="py-2 text-right">{fmtNum(bowl.bowlingEconomy)}</td></tr>
                <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Bowling average</th><td className="py-2 text-right">{fmtNum(bowl.bowlingAverage)}</td></tr>
                <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Bowling strike rate</th><td className="py-2 text-right">{fmtNum(bowl.bowlingStrikeRate, 1)}</td></tr>
                <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Dot-ball %</th><td className="py-2 text-right">{fmtNum(bowl.dotBallPct, 1)}%</td></tr>
              </tbody>
            </table>
          </section>
        )}
      </div>

      {/* Phase Breakdown */}
      {primaryResult.phaseBreakdown.length > 0 && (
        <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="mb-3 text-lg font-semibold text-stone-900 dark:text-stone-100">
            By match phase ({d.primaryIsBowling ? "bowling" : "batting"})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200 bg-[#FAF8F4] uppercase tracking-wider text-stone-600 dark:border-stone-800 dark:bg-[#0D1210] dark:text-stone-400">
                  <th scope="col" className="px-3.5 py-2 font-semibold">Phase</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">Runs</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">Balls</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">{d.primaryIsBowling ? "Wickets" : "Outs"}</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">Strike Rate</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">Economy</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">Dot %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
                {primaryResult.phaseBreakdown.map((row) => (
                  <tr key={row.phase}>
                    <th scope="row" className="px-3.5 py-2 font-semibold capitalize">{row.phase}</th>
                    <td className="px-3.5 py-2 text-right">{row.runs.toLocaleString()}</td>
                    <td className="px-3.5 py-2 text-right">{row.balls.toLocaleString()}</td>
                    <td className="px-3.5 py-2 text-right">{row.dismissals}</td>
                    <td className="px-3.5 py-2 text-right">{fmtNum(row.strikeRate, 1)}</td>
                    <td className="px-3.5 py-2 text-right">{fmtNum(row.economy)}</td>
                    <td className="px-3.5 py-2 text-right">{fmtNum(row.dotBallPct, 1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Performance vs Bowling Types */}
      {d.vsTypes.length > 0 && (
        <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="mb-3 text-lg font-semibold text-stone-900 dark:text-stone-100">
            Batting vs bowling styles
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {d.vsTypes.map((item) => (
              <Link
                key={item.type.slug}
                href={`/${d.league.key}/players/${d.player.slug}/vs/${item.type.slug}`}
                className="flex flex-col justify-between rounded-lg border border-stone-200 bg-[#FAF8F4] p-4 text-xs transition hover:border-[#0F4C3A] dark:border-stone-800 dark:bg-[#0D1210]"
              >
                <span className="text-sm font-semibold text-[#0F4C3A] dark:text-emerald-400">
                  vs {item.type.label}
                </span>
                <div className="mt-2 space-y-1 text-stone-700 dark:text-stone-300">
                  <p>{item.summary.runs} runs off {item.summary.ballsFaced} balls</p>
                  <p>
                    SR {fmtNum(item.summary.battingStrikeRate, 1)} · {item.summary.dismissals} outs
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Top Matchups */}
      {d.matchups.length > 0 && (
        <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="mb-3 text-lg font-semibold text-stone-900 dark:text-stone-100">
            Top head-to-head matchups
          </h2>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
            {d.matchups.map((m) => (
              <li key={m.path}>
                <Link
                  href={m.path}
                  className="flex min-h-11 items-center justify-between rounded-lg border border-stone-200 bg-[#FAF8F4] px-3.5 py-2 font-medium text-stone-800 hover:border-[#0F4C3A] hover:text-[#0F4C3A] dark:border-stone-800 dark:bg-[#0D1210] dark:text-stone-200 dark:hover:text-emerald-400"
                >
                  <span>{m.label}</span>
                  <span className="text-stone-500 dark:text-stone-400">{m.ballsFaced} balls</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* By Season Table */}
      {d.seasons.length > 0 && (
        <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="mb-3 text-lg font-semibold text-stone-900 dark:text-stone-100">
            By season ({d.primaryIsBowling ? "bowling" : "batting"})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200 bg-[#FAF8F4] uppercase tracking-wider text-stone-600 dark:border-stone-800 dark:bg-[#0D1210] dark:text-stone-400">
                  <th scope="col" className="px-3.5 py-2 font-semibold">Season</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">Matches</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">Runs</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">Balls</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">{d.primaryIsBowling ? "Wkts" : "Outs"}</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">{d.primaryIsBowling ? "Econ" : "SR"}</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">4s / 6s</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
                {d.seasons.map((row) => (
                  <tr key={row.season}>
                    <th scope="row" className="px-3.5 py-2 font-semibold">{row.season}</th>
                    <td className="px-3.5 py-2 text-right">{row.matches}</td>
                    <td className="px-3.5 py-2 text-right font-semibold">{row.runs}</td>
                    <td className="px-3.5 py-2 text-right">{row.balls}</td>
                    <td className="px-3.5 py-2 text-right">{row.dismissals}</td>
                    <td className="px-3.5 py-2 text-right">
                      {d.primaryIsBowling ? fmtNum(row.economy) : fmtNum(row.strikeRate, 1)}
                    </td>
                    <td className="px-3.5 py-2 text-right">{row.fours} / {row.sixes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* FAQ */}
      {d.faq.length > 0 && (
        <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="mb-3 text-lg font-semibold text-stone-900 dark:text-stone-100">
            Frequently asked questions
          </h2>
          <div className="space-y-4 text-sm">
            {d.faq.map((item) => (
              <div key={item.q}>
                <h3 className="font-semibold text-stone-900 dark:text-stone-100">{item.q}</h3>
                <p className="mt-1 text-stone-600 dark:text-stone-300">{item.a}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-stone-600 dark:text-stone-400">
        <p>
          More:{" "}
          <Link href={`/${d.league.key}/players`} className="font-medium text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400">
            All {d.league.comp} players
          </Link>{" "}
          ·{" "}
          <Link href="/methodology" className="font-medium text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400">
            How we calculate these numbers
          </Link>
        </p>
        <Link href={`/contact?page=${encodeURIComponent(path)}`} className="underline underline-offset-4 hover:text-[#0F4C3A] dark:hover:text-emerald-400">
          Spotted an error? Report it
        </Link>
      </div>

      <JsonLd
        data={[
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: d.league.comp, path: `/${d.league.key}` },
            { name: "Players", path: `/${d.league.key}/players` },
            { name: d.player.fullName, path },
          ]),
          ...(d.faq.length > 0 ? [faqSchema(d.faq)] : []),
        ]}
      />
    </article>
  );
}
