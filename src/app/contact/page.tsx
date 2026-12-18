import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ContactForm } from "@/components/ContactForm";
import { DataReportForm } from "@/components/DataReportForm";
import { JsonLd } from "@/components/JsonLd";
import { ogMeta } from "@/lib/og-meta";
import { breadcrumbSchema } from "@/lib/schema";
import { fitTitle } from "@/lib/seo-title";
import { owner, site } from "@/lib/site";

const PAGE_DESC =
  "Report a Cricsheet stat discrepancy, request a player alias fix, or message Cricket Insights Studio directly.";

export const metadata: Metadata = {
  title: fitTitle("Contact & Data Corrections"),
  description: PAGE_DESC,
  ...ogMeta("/contact", "Contact & Data Corrections", PAGE_DESC),
};

export default function ContactPage() {
  return (
    <article className="space-y-6">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Contact" },
        ]}
      />

      <header className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F4C3A] dark:text-emerald-400">
          Editorial &amp; Data Desk
        </p>
        <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl dark:text-stone-50">
          Contact &amp; Data Corrections
        </h1>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-stone-700 dark:text-stone-300">
          Spotted a scorecard mismatch, a missing batter or bowler alias, a bowler
          arm/style classification question, or a bug in one of our IPL or PSL
          tables? Every figure published on {site.name} is generated directly from
          our PostgreSQL ball-by-ball warehouse, which means when an upstream
          Cricsheet record or player mapping needs updating, we can inspect the exact
          match rows and log a transparent fix.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs lg:col-span-7 dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
            Report a data error
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
            Use this form whenever a player total, matchup split, leaderboard row,
            or news story table appears inconsistent with official match scorecards.
            Verified fixes are published in our corrections log on{" "}
            <Link
              href="/methodology#corrections"
              className="font-medium text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
            >
              Methodology
            </Link>
            .
          </p>

          <div className="mt-4">
            <Suspense
              fallback={
                <p className="text-sm text-stone-500 dark:text-stone-400">
                  Loading correction form…
                </p>
              }
            >
              <DataReportForm />
            </Suspense>
          </div>
        </section>

        <aside className="space-y-6 lg:col-span-5">
          <section className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
            <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
              How corrections are verified
            </h2>
            <ol className="mt-3 list-decimal space-y-2.5 pl-5 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
              <li>
                We match your reported URL against the underlying Cricsheet match
                IDs and delivery rows inside Neon PostgreSQL.
              </li>
              <li>
                We audit wide-ball, no-ball, and non-bowler dismissal filters
                (`is_batter_ball`, `is_bowler_ball`, `is_bowler_wicket`) to rule
                out scoring-definition differences first.
              </li>
              <li>
                Once verified, we patch the player mapping or re-ingest the fixture,
                refresh our precomputed materialized views, and add a timestamped
                entry to the corrections log.
              </li>
            </ol>
            <p className="mt-3 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
              Helpful details to include when reporting a stat issue: tournament
              season, venue or match date, expected runs/balls/wickets figure, and any
              spelling alias that appears in ball-by-ball scorecards (for example,
              short initials versus broadcast player names). Note that small-sample
              differences sometimes reflect wide-ball exclusions from batting balls
              faced (`is_batter_ball = false`) or run-outs excluded from bowler
              wickets (`is_bowler_wicket = false`). When an upstream Cricsheet update
              or name-alias patch is required, we log every verified fix with a clear
              timestamp so readers can audit changes directly.
            </p>
            <div className="mt-4 rounded-lg border border-stone-200 bg-[#FAF8F4] p-3.5 text-xs leading-relaxed text-stone-600 dark:border-stone-800 dark:bg-[#0D1210] dark:text-stone-400">
              <strong className="font-semibold text-stone-900 dark:text-stone-200">
                Maintainer:
              </strong>{" "}
              {owner.name} ({owner.role}).{" "}
              {owner.email ? (
                <span>Direct email: {owner.email}. </span>
              ) : null}
              Please review our{" "}
              <Link
                href="/privacy"
                className="font-medium text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
              >
                Privacy &amp; Cookies Policy
              </Link>{" "}
              and{" "}
              <Link
                href="/about"
                className="font-medium text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
              >
                About Us
              </Link>{" "}
              pages for full project transparency.
            </div>
          </section>

          <section className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
            <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
              General feedback &amp; inquiries
            </h2>
            <p className="mt-1.5 mb-4 text-sm text-stone-600 dark:text-stone-400">
              Suggest new tactical splits, request tournament coverage, or ask
              about SQL methodology.
            </p>
            <ContactForm />
          </section>
        </aside>
      </div>

      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Contact", path: "/contact" },
        ])}
      />
    </article>
  );
}
