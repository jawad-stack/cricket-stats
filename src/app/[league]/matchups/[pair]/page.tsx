import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { ShareButton } from "@/components/ShareButton";
import { fmtNum } from "@/lib/answers";
import { ogMeta } from "@/lib/og-meta";
import { getPublicMatchup, getTopMatchupParams } from "@/lib/public-stats";
import { breadcrumbSchema, faqSchema } from "@/lib/schema";
import { fitTitle, shortName } from "@/lib/seo-title";
import { site } from "@/lib/site";

export const revalidate = 86400;
export const dynamicParams = true;

type Params = Promise<{ league: string; pair: string }>;

export async function generateStaticParams() {
  return getTopMatchupParams(50);
}

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { league, pair } = await params;
  const d = await getPublicMatchup(league, pair);
  if (!d) return {};
  const path = `/${d.league.key}/matchups/${pair}`;
  const core = `${shortName(d.batterName)} vs ${shortName(d.bowlerName)} ${d.league.comp} Stats`;
  return {
    title: fitTitle(core),
    description: d.answer.slice(0, 155),
    ...ogMeta(path, core, d.answer, { hasOwnOgImage: true, type: "article" }),
  };
}

export default async function MatchupPage({ params }: { params: Params }) {
  const { league, pair } = await params;
  const d = await getPublicMatchup(league, pair);
  if (!d) notFound();

  const s = d.stats.summary;
  const path = `/${d.league.key}/matchups/${pair}`;

  return (
    <article className="space-y-6">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: d.league.comp, path: `/${d.league.key}` },
          { name: `${d.batterName} vs ${d.bowlerName}` },
        ]}
      />

      <header className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-50">
              {d.batterName} vs {d.bowlerName} in the {d.league.comp}
            </h1>
            <p className="text-base leading-relaxed text-stone-700 dark:text-stone-200">
              {d.answer}
            </p>
            <p className="text-xs text-stone-600 dark:text-stone-400">
              Last recorded meeting: {d.lastMatch || d.dataThrough} · Data up to {d.dataThrough} · Source:{" "}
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
            title={`${d.batterName} vs ${d.bowlerName} (${d.league.comp})`}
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
        </section>
      )}

      <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <h2 className="mb-3 text-lg font-semibold text-stone-900 dark:text-stone-100">
          Head-to-head numbers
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
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">Dismissals</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">Strike Rate</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">4s / 6s</th>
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
                    <td className="px-3.5 py-2 text-right">{row.fours} / {row.sixes}</td>
                    <td className="px-3.5 py-2 text-right">{fmtNum(row.dotBallPct, 1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {d.seasons.length > 0 && (
        <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="mb-3 text-lg font-semibold text-stone-900 dark:text-stone-100">
            By season
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200 bg-[#FAF8F4] uppercase tracking-wider text-stone-600 dark:border-stone-800 dark:bg-[#0D1210] dark:text-stone-400">
                  <th scope="col" className="px-3.5 py-2 font-semibold">Season</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">Matches</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">Runs</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">Balls</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">Outs</th>
                  <th scope="col" className="px-3.5 py-2 text-right font-semibold">Strike Rate</th>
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
                    <td className="px-3.5 py-2 text-right">{fmtNum(row.strikeRate, 1)}</td>
                    <td className="px-3.5 py-2 text-right">{row.fours} / {row.sixes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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

      {d.related.length > 0 && (
        <section className="rounded-xl border border-stone-300 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="mb-3 text-base font-semibold text-stone-900 dark:text-stone-100">
            Related matchups
          </h2>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
            {d.related.map((r) => (
              <li key={r.path}>
                <Link
                  href={r.path}
                  className="flex min-h-11 items-center justify-between rounded-lg border border-stone-200 bg-[#FAF8F4] px-3.5 py-2 font-medium text-stone-800 hover:border-[#0F4C3A] hover:text-[#0F4C3A] dark:border-stone-800 dark:bg-[#0D1210] dark:text-stone-200 dark:hover:text-emerald-400"
                >
                  <span>{r.label}</span>
                  <span className="text-stone-500 dark:text-stone-400">{r.ballsFaced} balls</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-stone-600 dark:text-stone-400">
        <p>
          More:{" "}
          <Link
            href={`/${d.league.key}/players/${d.batterSlug}`}
            className="font-medium text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
          >
            {d.batterName} {d.league.comp} stats
          </Link>{" "}
          ·{" "}
          <Link
            href={`/${d.league.key}/players/${d.bowlerSlug}`}
            className="font-medium text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
          >
            {d.bowlerName} {d.league.comp} stats
          </Link>{" "}
          ·{" "}
          <Link
            href="/methodology"
            className="font-medium text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
          >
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
            { name: `${d.batterName} vs ${d.bowlerName}`, path },
          ]),
          faqSchema(d.faq),
        ]}
      />
    </article>
  );
}
