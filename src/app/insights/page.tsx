import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { INSIGHT_SUMMARIES } from "@/lib/insights";
import { ogMeta } from "@/lib/og-meta";
import { breadcrumbSchema } from "@/lib/schema";
import { fitTitle } from "@/lib/seo-title";
import { site } from "@/lib/site";

const PAGE_DESC =
  "Latest cricket news analysis (IPL & PSL player switches, auction debates) plus deep SQL data studies powered by Cricsheet ball-by-ball records.";

export const metadata: Metadata = {
  title: fitTitle("Cricket News & SQL Data Stories"),
  description: PAGE_DESC,
  ...ogMeta("/insights", "Cricket News & SQL Data Stories", PAGE_DESC),
};

export default function InsightsIndexPage() {
  const newsStories = INSIGHT_SUMMARIES.filter(
    (s) => s.category === "News & Analysis"
  );
  const dataStudies = INSIGHT_SUMMARIES.filter(
    (s) => s.category === "Data Study"
  );

  return (
    <article className="space-y-8">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "News & Insights" },
        ]}
      />

      <header className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F4C3A] dark:text-emerald-400">
          Cricket Newsroom &amp; Quantitative Desk
        </p>
        <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl dark:text-stone-50">
          Cricket News &amp; SQL Data Stories
        </h1>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-stone-700 dark:text-stone-300">
          Every report on {site.name} combines current IPL and PSL news developments
          with SQL-verified Cricsheet tables (ball-by-ball records through{" "}
          {site.dataThrough}) so tactical claims rest on real deliveries bowled and
          runs scored.
        </p>
      </header>

      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-2xl font-bold text-stone-900 dark:text-stone-100">
            Cricket News &amp; Match Analysis
          </h2>
          <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
            {newsStories.length} trending dispatches backed by Postgres tables
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {newsStories.map((story) => (
            <article
              key={story.slug}
              className="flex flex-col justify-between rounded-xl border border-stone-300 bg-white p-5 shadow-xs transition hover:border-[#0F4C3A]/60 dark:border-stone-800 dark:bg-[#141B18] dark:hover:border-emerald-700"
            >
              <div>
                <div className="mb-2 flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider">
                  <span className="text-[#9E2A2B] dark:text-rose-400">
                    {story.category}
                  </span>
                  <span className="rounded bg-stone-100 px-2 py-0.5 font-mono text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                    {story.league}
                  </span>
                </div>
                <h3 className="font-serif text-lg font-bold leading-snug text-stone-900 dark:text-stone-100">
                  <Link
                    href={`/insights/${story.slug}`}
                    className="text-stone-900 underline-offset-4 hover:text-[#0F4C3A] hover:underline dark:text-stone-100 dark:hover:text-emerald-400"
                  >
                    {story.title}
                  </Link>
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                  {story.summary}
                </p>
              </div>
              <p className="mt-4 text-xs font-semibold text-[#0F4C3A] dark:text-emerald-400">
                <Link href={`/insights/${story.slug}`} className="hover:underline">
                  Read data dispatch →
                </Link>
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-2xl font-bold text-stone-900 dark:text-stone-100">
            Evergreen Ball-by-Ball Data Studies
          </h2>
          <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
            {dataStudies.length} historical IPL &amp; PSL tactical studies
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {dataStudies.map((story) => (
            <article
              key={story.slug}
              className="flex flex-col justify-between rounded-xl border border-stone-300 bg-white p-5 shadow-xs transition hover:border-[#0F4C3A]/60 dark:border-stone-800 dark:bg-[#141B18] dark:hover:border-emerald-700"
            >
              <div>
                <div className="mb-2 flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider">
                  <span className="text-[#0F4C3A] dark:text-emerald-400">
                    {story.category}
                  </span>
                  <span className="rounded bg-stone-100 px-2 py-0.5 font-mono text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                    {story.league}
                  </span>
                </div>
                <h3 className="font-serif text-lg font-bold leading-snug text-stone-900 dark:text-stone-100">
                  <Link
                    href={`/insights/${story.slug}`}
                    className="text-stone-900 underline-offset-4 hover:text-[#0F4C3A] hover:underline dark:text-stone-100 dark:hover:text-emerald-400"
                  >
                    {story.title}
                  </Link>
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                  {story.summary}
                </p>
              </div>
              <p className="mt-4 text-xs text-stone-500 dark:text-stone-400">
                Cricsheet records through {site.dataThrough}
              </p>
            </article>
          ))}
        </div>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-300 bg-[#FAF8F4] px-5 py-3.5 text-xs text-stone-600 dark:border-stone-800 dark:bg-[#141B18] dark:text-stone-400">
        <span>
          Explore interactive tools:{" "}
          <Link
            href="/ipl"
            className="font-semibold text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
          >
            IPL Hub
          </Link>{" "}
          ·{" "}
          <Link
            href="/psl"
            className="font-semibold text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
          >
            PSL Hub
          </Link>{" "}
          ·{" "}
          <Link
            href="/methodology"
            className="font-semibold text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
          >
            Methodology
          </Link>
        </span>
        <Link
          href="/contact?page=/insights"
          className="font-semibold text-stone-700 underline-offset-4 hover:underline dark:text-stone-300"
        >
          Spotted an error? Report it
        </Link>
      </footer>

      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "News & Insights", path: "/insights" },
        ])}
      />
    </article>
  );
}
