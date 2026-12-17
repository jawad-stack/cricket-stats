import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { ShareButton } from "@/components/ShareButton";
import { fmtNum } from "@/lib/answers";
import { getInsightStory, INSIGHT_SLUGS } from "@/lib/insights";
import { articleSchema, breadcrumbSchema, faqSchema } from "@/lib/schema";
import { site } from "@/lib/site";

export const revalidate = 86400;
export const dynamicParams = false;

export function generateStaticParams() {
  return INSIGHT_SLUGS.map((slug) => ({ slug }));
}

type Params = Promise<{ slug: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { slug } = await params;
  const story = await getInsightStory(slug);
  if (!story) return {};
  const path = `/insights/${story.slug}`;
  return {
    title: story.title,
    description: story.headlineAnswer.slice(0, 155),
    alternates: { canonical: path },
    openGraph: { url: path, type: "article" },
  };
}

export default async function InsightStoryPage({
  params,
}: {
  params: Params;
}) {
  const { slug } = await params;
  const story = await getInsightStory(slug);
  if (!story) notFound();

  const path = `/insights/${story.slug}`;

  return (
    <article className="space-y-6">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Insights", path: "/insights" },
          { name: story.title },
        ]}
      />

      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
              {story.title}
            </h1>
            <p className="text-base leading-relaxed text-slate-700 dark:text-slate-200">
              {story.headlineAnswer}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              By {site.name} · {story.ruleNote} · Data up to {site.dataThrough} (Cricsheet)
            </p>
          </div>
          <ShareButton title={story.title} text={story.headlineAnswer} />
        </div>
      </header>

      {story.sections.map((sec) => (
        <section
          key={sec.heading}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {sec.heading}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
            {sec.answer}
          </p>
        </section>
      ))}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="mb-3 text-lg font-semibold text-slate-900 dark:text-slate-100">
          Verified leaderboard data ({story.league})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th scope="col" className="px-3.5 py-2 font-semibold">Rank</th>
                <th scope="col" className="px-3.5 py-2 font-semibold">Player</th>
                <th scope="col" className="px-3.5 py-2 text-right font-semibold">Matches</th>
                <th scope="col" className="px-3.5 py-2 text-right font-semibold">Runs</th>
                <th scope="col" className="px-3.5 py-2 text-right font-semibold">Balls</th>
                <th scope="col" className="px-3.5 py-2 text-right font-semibold">
                  {story.metricFocus === "economy" ? "Wickets" : "Outs"}
                </th>
                <th scope="col" className="px-3.5 py-2 text-right font-semibold">
                  {story.metricFocus === "economy" ? "Economy" : "Strike Rate"}
                </th>
                <th scope="col" className="px-3.5 py-2 text-right font-semibold">Dot %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {story.rows.map((r) => (
                <tr key={r.player}>
                  <td className="px-3.5 py-2 font-bold">{r.rank}</td>
                  <th scope="row" className="px-3.5 py-2 font-semibold">
                    {r.slug ? (
                      <Link
                        href={`/${story.leagueKey}/players/${r.slug}`}
                        className="text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
                      >
                        {r.player}
                      </Link>
                    ) : (
                      r.player
                    )}
                  </th>
                  <td className="px-3.5 py-2 text-right">{r.matches}</td>
                  <td className="px-3.5 py-2 text-right">{r.runs.toLocaleString()}</td>
                  <td className="px-3.5 py-2 text-right">{r.balls.toLocaleString()}</td>
                  <td className="px-3.5 py-2 text-right">{r.dismissals}</td>
                  <td className="px-3.5 py-2 text-right font-semibold">
                    {story.metricFocus === "economy"
                      ? fmtNum(r.economy)
                      : fmtNum(r.strikeRate, 1)}
                  </td>
                  <td className="px-3.5 py-2 text-right">{fmtNum(r.dotBallPct, 1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="mb-3 text-lg font-semibold text-slate-900 dark:text-slate-100">
          Frequently asked questions
        </h2>
        <div className="space-y-4 text-sm">
          {story.faq.map((x) => (
            <div key={x.q}>
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">{x.q}</h3>
              <p className="mt-1 text-slate-600 dark:text-slate-300">{x.a}</p>
            </div>
          ))}
        </div>
      </section>

      <p className="text-xs text-slate-600 dark:text-slate-400">
        Explore more:{" "}
        <Link href="/insights" className="font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400">All insights</Link>{" "}
        ·{" "}
        <Link href={`/${story.leagueKey}/leaderboards`} className="font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400">{story.league} leaderboards</Link>{" "}
        ·{" "}
        <Link href="/methodology" className="font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400">Methodology</Link>
      </p>

      <JsonLd
        data={[
          articleSchema({
            title: story.title,
            description: story.headlineAnswer.slice(0, 155),
            path,
            datePublished: story.datePublished,
            dateModified: story.dateModified,
          }),
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Insights", path: "/insights" },
            { name: story.title, path },
          ]),
          faqSchema(story.faq),
        ]}
      />
    </article>
  );
}
