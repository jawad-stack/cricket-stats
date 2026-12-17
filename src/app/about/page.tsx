import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumbSchema, ownerSchema } from "@/lib/schema";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "About Cricket Insights Studio",
  description:
    "Learn who built Cricket Insights Studio, why we enforce Zero LLM Math over Cricsheet ball-by-ball records, and how to inspect the codebase.",
  alternates: { canonical: "/about" },
  openGraph: { url: "/about" },
};

export default function AboutPage() {
  return (
    <article className="space-y-6">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "About" },
        ]}
      />

      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
          About {site.name}
        </h1>
        <p className="mt-2 text-base leading-relaxed text-slate-700 dark:text-slate-200">
          {site.name} is an open cricket analytics studio built by Jawad Iqbal
          to deliver fast, transparent IPL and PSL matchup statistics with
          zero invented numbers.
        </p>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Why we built a Zero-LLM-Math cricket engine
        </h2>
        <div className="mt-2 space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          <p>
            General AI chatbots routinely guess cricket records, mix up T20I
            and franchise stats, or miscount wides, no-balls, and run-outs. We
            built a guardrailed engine where PostgreSQL aggregates all{" "}
            {site.deliveryCount.toLocaleString()} deliveries deterministically
            across {site.matchCount.toLocaleString()} Cricsheet matches.
          </p>
          <p>
            The same underlying calculation layer powers both natural-language
            answers on the homepage and permanent URLs for player profiles,
            head-to-head rivalries, bowling-style splits, and qualified league
            leaderboards.
          </p>
        </div>

        <div className="mt-4 flex flex-wrap gap-3 text-xs">
          <a
            href="https://github.com/jawad-stack/cricket-stats"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 font-semibold text-slate-800 hover:border-emerald-500/50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            View source repository on GitHub →
          </a>
          <Link
            href="/methodology"
            className="inline-flex min-h-11 items-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 font-semibold text-slate-800 hover:border-emerald-500/50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            Read our methodology
          </Link>
          <Link
            href="/contact"
            className="inline-flex min-h-11 items-center rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950"
          >
            Contact us
          </Link>
        </div>
      </section>

      <JsonLd
        data={[
          ownerSchema,
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "About", path: "/about" },
          ]),
        ]}
      />
    </article>
  );
}
