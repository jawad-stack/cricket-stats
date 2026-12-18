import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { ShareButton } from "@/components/ShareButton";
import { getInsightStory, INSIGHT_SLUGS } from "@/lib/insights";
import { ogMeta } from "@/lib/og-meta";
import {
  articleSchema,
  breadcrumbSchema,
  faqSchema,
  personSchema,
} from "@/lib/schema";
import { fitTitle } from "@/lib/seo-title";
import { owner } from "@/lib/site";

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
    title: fitTitle(story.shortOgTitle || story.title),
    description: story.headlineAnswer.slice(0, 155),
    ...ogMeta(path, story.title, story.headlineAnswer, {
      hasOwnOgImage: true,
      type: "article",
    }),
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
          { name: "News & Insights", path: "/insights" },
          { name: story.title },
        ]}
      />

      <header className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
              <span
                className={
                  story.category === "News & Analysis"
                    ? "text-[#9E2A2B] dark:text-rose-400"
                    : "text-[#0F4C3A] dark:text-emerald-400"
                }
              >
                {story.category}
              </span>
              <span className="text-stone-400">·</span>
              <span className="font-mono text-stone-600 dark:text-stone-400">
                {story.league}
              </span>
            </div>

            <h1 className="font-serif text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl dark:text-stone-50">
              {story.title}
            </h1>

            <p className="text-base leading-relaxed text-stone-800 dark:text-stone-200">
              {story.headlineAnswer}
            </p>

            <p className="text-xs text-stone-600 dark:text-stone-400">
              By{" "}
              <Link
                href="/about"
                className="font-semibold text-stone-800 underline-offset-4 hover:underline dark:text-stone-200"
              >
                {owner.name}
              </Link>{" "}
              · Published {story.datePublished} · Updated {story.dateModified} ·{" "}
              {story.ruleNote}
            </p>
          </div>
          <ShareButton title={story.title} text={story.headlineAnswer} />
        </div>

        {(story.heroStat || story.secondStat) && (
          <div className="mt-5 grid grid-cols-1 gap-3 border-t border-stone-200 pt-4 sm:grid-cols-2 dark:border-stone-800">
            {story.heroStat && (
              <div className="rounded-lg border border-stone-200 bg-[#FAF8F4] px-4 py-3 dark:border-stone-800 dark:bg-[#0D1210]">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  {story.heroStat.label}
                </div>
                <div className="mt-0.5 font-mono text-2xl font-bold text-[#0F4C3A] dark:text-emerald-400">
                  {story.heroStat.value}
                </div>
              </div>
            )}
            {story.secondStat && (
              <div className="rounded-lg border border-stone-200 bg-[#FAF8F4] px-4 py-3 dark:border-stone-800 dark:bg-[#0D1210]">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  {story.secondStat.label}
                </div>
                <div className="mt-0.5 font-mono text-2xl font-bold text-stone-900 dark:text-stone-100">
                  {story.secondStat.value}
                </div>
              </div>
            )}
          </div>
        )}
      </header>

      {story.sections.map((sec) => (
        <section
          key={sec.heading}
          className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]"
        >
          <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
            {sec.heading}
          </h2>
          <p className="mt-2 text-sm font-medium leading-relaxed text-stone-800 dark:text-stone-200">
            {sec.answer}
          </p>
          {sec.paragraphs.map((para, idx) => (
            <p
              key={idx}
              className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400"
            >
              {para}
            </p>
          ))}
        </section>
      ))}

      {story.columns.length > 0 && story.rows.length > 0 && (
        <section className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
              SQL-Verified Cricsheet Table ({story.league})
            </h2>
            <div className="flex items-center gap-3 text-xs text-stone-500 dark:text-stone-400">
              <span className="md:hidden">Swipe columns →</span>
              <span className="font-mono">Data through {story.dateModified}</span>
            </div>
          </div>
          <div
            role="region"
            aria-label={`${story.title} statistics table`}
            tabIndex={0}
            className="overflow-x-auto rounded-lg border border-stone-200 dark:border-stone-800"
          >
            <table className="w-full min-w-[600px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-stone-300 bg-[#FAF8F4] uppercase tracking-wider text-stone-600 dark:border-stone-800 dark:bg-[#0D1210] dark:text-stone-400">
                  {story.columns.map((col, idx) => (
                    <th
                      key={col.key}
                      scope="col"
                      className={`px-3.5 py-2.5 font-semibold ${
                        idx === 0
                          ? "sticky left-0 z-10 bg-[#FAF8F4] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)] dark:bg-[#0D1210]"
                          : ""
                      } ${col.align === "right" ? "text-right" : "text-left"}`}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
                {story.rows.map((row, rowIdx) => (
                  <tr
                    key={rowIdx}
                    className="group hover:bg-[#FAF8F4]/70 dark:hover:bg-[#0D1210]/60"
                  >
                    {story.columns.map((col, colIdx) => {
                      const val = row[col.key] ?? "—";
                      const isLinked = colIdx === 0 && typeof row._href === "string";
                      return (
                        <td
                          key={col.key}
                          className={`px-3.5 py-3 ${
                            colIdx === 0
                              ? "sticky left-0 z-10 bg-white shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)] group-hover:bg-[#FAF8F4] dark:bg-[#141B18] dark:group-hover:bg-[#0D1210]"
                              : ""
                          } ${
                            col.align === "right"
                              ? "font-mono-num text-right text-stone-800 dark:text-stone-200"
                              : "font-medium text-stone-900 dark:text-stone-100"
                          }`}
                        >
                          {isLinked ? (
                            <Link
                              href={row._href as string}
                              className="text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
                            >
                              {val}
                            </Link>
                          ) : (
                            val
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {story.faq.length > 0 && (
        <section className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="mb-3 font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
            Frequently Asked Questions
          </h2>
          <dl className="divide-y divide-stone-200 dark:divide-stone-800">
            {story.faq.map((item) => (
              <div key={item.q} className="py-3 first:pt-0 last:pb-0">
                <dt className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                  {item.q}
                </dt>
                <dd className="mt-1 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                  {item.a}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-300 bg-[#FAF8F4] px-5 py-3.5 text-xs text-stone-600 dark:border-stone-800 dark:bg-[#141B18] dark:text-stone-400">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-semibold text-stone-700 dark:text-stone-300">
            Explore further:
          </span>
          {story.relatedLinks.map((lnk) => (
            <Link
              key={lnk.href}
              href={lnk.href}
              className="font-medium text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
            >
              {lnk.label}
            </Link>
          ))}
        </div>
        <Link
          href={`/contact?page=${encodeURIComponent(path)}`}
          className="font-semibold text-stone-700 underline-offset-4 hover:underline dark:text-stone-300"
        >
          Spotted an error? Report it
        </Link>
      </footer>

      <JsonLd
        data={[
          personSchema,
          articleSchema({
            title: story.title,
            description: story.headlineAnswer,
            path,
            datePublished: story.datePublished,
            dateModified: story.dateModified,
          }),
          faqSchema(story.faq),
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "News & Insights", path: "/insights" },
            { name: story.title, path },
          ]),
        ]}
      />
    </article>
  );
}
