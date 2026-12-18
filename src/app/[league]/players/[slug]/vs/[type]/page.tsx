import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { ShareButton } from "@/components/ShareButton";
import { fmtNum } from "@/lib/answers";
import { ogMeta } from "@/lib/og-meta";
import { getPublicPlayerVsType } from "@/lib/public-stats";
import { breadcrumbSchema, faqSchema } from "@/lib/schema";
import { fitTitle, shortName } from "@/lib/seo-title";
import { site } from "@/lib/site";

export const revalidate = 86400;
export const dynamicParams = true;

type Params = Promise<{ league: string; slug: string; type: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { league, slug, type } = await params;
  const d = await getPublicPlayerVsType(league, slug, type);
  if (!d) return {};
  const path = `/${d.league.key}/players/${d.player.slug}/vs/${d.bowlingType.slug}`;
  const core = `${shortName(d.player.fullName)} vs ${d.bowlingType.label} in ${d.league.comp}`;
  return {
    title: fitTitle(core),
    description: d.answer.slice(0, 155),
    ...ogMeta(path, core, d.answer, { hasOwnOgImage: true, type: "article" }),
    ...(d.stats.summary.ballsFaced < 30
      ? { robots: { index: false, follow: true } }
      : {}),
  };
}

export default async function PlayerVsTypePage({
  params,
}: {
  params: Params;
}) {
  const { league, slug, type } = await params;
  const d = await getPublicPlayerVsType(league, slug, type);
  if (!d) notFound();

  const s = d.stats.summary;
  const path = `/${d.league.key}/players/${d.player.slug}/vs/${d.bowlingType.slug}`;

  return (
    <article className="space-y-6">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: d.league.comp, path: `/${d.league.key}` },
          { name: d.player.fullName, path: `/${d.league.key}/players/${d.player.slug}` },
          { name: `vs ${d.bowlingType.label}` },
        ]}
      />

      <header className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-50">
              {d.player.fullName} vs {d.bowlingType.label} in the {d.league.comp}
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
            title={`${d.player.fullName} vs ${d.bowlingType.label}`}
            text={d.answer}
          />
        </div>
      </header>

      <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <h2 className="mb-3 text-lg font-semibold text-stone-900 dark:text-stone-100">
          Key takeaways
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
          <li>
            Against {d.bowlingType.label.toLowerCase()} in {d.league.comp},{" "}
            {d.player.fullName} has scored {s.runs} runs off {s.ballsFaced} balls
            with {s.dismissals} bowler-or-batter dismissals, striking at{" "}
            {fmtNum(s.battingStrikeRate, 1)} with{" "}
            {s.dismissals ? `an average of ${fmtNum(s.battingAverage)}` : "no dismissals recorded yet"}.
          </li>
          <li>
            Shot distribution shows a {fmtNum(s.dotBallPct, 1)}% dot-ball rate and{" "}
            {fmtNum(s.boundaryPct, 1)}% boundary rate ({s.fours} fours and{" "}
            {s.sixes} sixes) across all phases.
          </li>
          {d.stats.phaseBreakdown.length > 0 && (() => {
            const bestPhase = [...d.stats.phaseBreakdown].sort(
              (a, b) => b.strikeRate - a.strikeRate
            )[0];
            return bestPhase ? (
              <li>
                Peak scoring tempo arrives in the {bestPhase.phase} overs, where
                strike rate climbs to {fmtNum(bestPhase.strikeRate, 1)} across{" "}
                {bestPhase.balls} deliveries faced ({bestPhase.runs} runs).
              </li>
            ) : null;
          })()}
          {d.topBowlers[0] && (
            <li>
              Most frequent {d.bowlingType.label.toLowerCase()} opponent in this
              league is {d.topBowlers[0].name} ({d.topBowlers[0].runs} runs off{" "}
              {d.topBowlers[0].balls} balls, SR {d.topBowlers[0].strikeRate},{" "}
              {d.topBowlers[0].dismissals} dismissal
              {d.topBowlers[0].dismissals === 1 ? "" : "s"}).
            </li>
          )}
        </ul>
        <p className="mt-3 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
          How these splits are calculated: wides are excluded from batter balls
          faced (`is_batter_ball = false`), no-balls count toward batter balls faced
          but not bowler overs, and run-outs are counted against batting dismissals
          without crediting bowler wickets. All aggregates query Cricsheet{" "}
          {d.league.comp} match deliveries directly inside Neon PostgreSQL.
        </p>
      </section>

      <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <h2 className="mb-3 text-lg font-semibold text-stone-900 dark:text-stone-100">
          Overall numbers vs {d.bowlingType.label.toLowerCase()}
        </h2>
        <table className="w-full max-w-xl border-collapse text-xs">
          <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
            <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Runs</th><td className="py-2 text-right font-bold">{s.runs}</td></tr>
            <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Balls faced</th><td className="py-2 text-right">{s.ballsFaced}</td></tr>
            <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Dismissals</th><td className="py-2 text-right">{s.dismissals}</td></tr>
            <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Strike rate</th><td className="py-2 text-right">{fmtNum(s.battingStrikeRate, 1)}</td></tr>
            <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Average</th><td className="py-2 text-right">{s.dismissals ? fmtNum(s.battingAverage) : "—"}</td></tr>
            <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Dot-ball % / Boundary %</th><td className="py-2 text-right">{fmtNum(s.dotBallPct, 1)}% / {fmtNum(s.boundaryPct, 1)}%</td></tr>
            <tr><th scope="row" className="py-2 text-left font-semibold text-stone-600 dark:text-stone-400">Fours / Sixes</th><td className="py-2 text-right">{s.fours} / {s.sixes}</td></tr>
          </tbody>
        </table>
      </section>

      {d.stats.phaseBreakdown.length > 0 && (
        <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="mb-3 text-lg font-semibold text-stone-900 dark:text-stone-100">
            By match phase
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200 bg-[#FAF8F4] uppercase tracking-wider text-stone-600 dark:border-stone-800 dark:bg-[#0D1210] dark:text-stone-400">
                  <th scope="col" className="px-3.5 py-2 font-semibold">Phase</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">Runs</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">Balls</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">Outs</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">SR</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">Dot %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
                {d.stats.phaseBreakdown.map((row) => (
                  <tr key={row.phase}>
                    <th scope="row" className="px-3.5 py-2 font-semibold capitalize">{row.phase}</th>
                    <td className="px-3.5 py-2 text-right">{row.runs}</td>
                    <td className="px-3.5 py-2 text-right">{row.balls}</td>
                    <td className="px-3.5 py-2 text-right">{row.dismissals}</td>
                    <td className="px-3.5 py-2 text-right">{fmtNum(row.strikeRate, 1)}</td>
                    <td className="px-3.5 py-2 text-right">{fmtNum(row.dotBallPct, 1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {d.topBowlers.length > 0 && (
        <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="mb-3 text-lg font-semibold text-stone-900 dark:text-stone-100">
            Most-faced {d.bowlingType.label.toLowerCase()} bowlers
          </h2>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
            {d.topBowlers.map((b) => (
              <li key={b.name} className="rounded-lg border border-stone-200 bg-[#FAF8F4] px-3.5 py-2.5 dark:border-stone-800 dark:bg-[#0D1210]">
                <div className="flex items-center justify-between gap-2">
                  {b.hasMatchupPage && b.slug ? (
                    <Link
                      href={`/${d.league.key}/matchups/${d.player.slug}-vs-${b.slug}`}
                      className="font-semibold text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
                    >
                      {d.player.fullName} vs {b.name} →
                    </Link>
                  ) : (
                    <span className="font-semibold text-stone-800 dark:text-stone-200">
                      vs {b.name}
                    </span>
                  )}
                  <span className="text-stone-600 dark:text-stone-400">
                    {b.runs} ({b.balls}) · SR {b.strikeRate} · {b.dismissals} out{b.dismissals === 1 ? "" : "s"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <h2 className="mb-3 text-lg font-semibold text-stone-900 dark:text-stone-100">
          Frequently asked questions
        </h2>
        <div className="space-y-4 text-sm">
          {d.faq.map((x) => (
            <div key={x.q}>
              <h3 className="font-semibold text-stone-900 dark:text-stone-100">{x.q}</h3>
              <p className="mt-1 text-stone-600 dark:text-stone-300">{x.a}</p>
            </div>
          ))}
        </div>
      </section>

      <p className="text-xs text-stone-600 dark:text-stone-400">
        <Link href={`/contact?page=${encodeURIComponent(path)}`} className="underline underline-offset-4 hover:text-[#0F4C3A] dark:hover:text-emerald-400">
          Spotted an error? Report it
        </Link>
      </p>

      <JsonLd
        data={[
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: d.league.comp, path: `/${d.league.key}` },
            { name: d.player.fullName, path: `/${d.league.key}/players/${d.player.slug}` },
            { name: `vs ${d.bowlingType.label}`, path },
          ]),
          faqSchema(d.faq),
        ]}
      />
    </article>
  );
}
