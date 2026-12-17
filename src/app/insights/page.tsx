import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumbSchema } from "@/lib/schema";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "IPL & PSL Data Stories & Insights",
  description:
    "Data-backed cricket scouting stories, phase trends, and matchup breakdowns powered by Cricsheet ball-by-ball records.",
  alternates: { canonical: "/insights" },
  openGraph: { url: "/insights" },
};

const UPCOMING_STORIES = [
  {
    slug: "death-over-economy-ipl-leaders",
    title: "Death-over economy: the tightest IPL bowlers (min 300 balls)",
    summary:
      "Comparing economy rate, dot-ball percentage, and wickets in overs 16–20 across IPL history.",
  },
  {
    slug: "psl-left-arm-pace-scoring-rates",
    title: "Who scores fastest against left-arm pace in the PSL?",
    summary:
      "Evaluating strike rate vs boundary share for high-volume PSL batters facing left-arm quick bowlers.",
  },
  {
    slug: "ipl-powerplay-strike-rate-leaders",
    title: "IPL Powerplay pace-setters (overs 1–6)",
    summary:
      "How top openers attack the new ball and powerplay field restrictions with minimum 120 balls faced.",
  },
];

export default function InsightsIndexPage() {
  return (
    <article className="space-y-6">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Insights" },
        ]}
      />

      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
          IPL &amp; PSL Data Stories
        </h1>
        <p className="mt-2 text-base leading-relaxed text-slate-700 dark:text-slate-200">
          Every data story on {site.name} pairs SQL-verified Cricsheet tables
          (data up to {site.dataThrough}) with clear, reproducible tactical
          context.
        </p>
      </header>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {UPCOMING_STORIES.map((story) => (
          <article
            key={story.slug}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                <Link
                  href={`/insights/${story.slug}`}
                  className="text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
                >
                  {story.title} →
                </Link>
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {story.summary}
              </p>
            </div>
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              Cricsheet data up to {site.dataThrough}
            </p>
          </article>
        ))}
      </section>

      <p className="text-xs text-slate-600 dark:text-slate-400">
        Browse live tools:{" "}
        <Link href="/ipl" className="font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400">
          IPL Stats Hub
        </Link>{" "}
        ·{" "}
        <Link href="/psl" className="font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400">
          PSL Stats Hub
        </Link>{" "}
        ·{" "}
        <Link href="/methodology" className="font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400">
          Methodology
        </Link>
      </p>

      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Insights", path: "/insights" },
        ])}
      />
    </article>
  );
}
