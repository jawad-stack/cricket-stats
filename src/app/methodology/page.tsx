import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { getDataFreshness } from "@/lib/freshness";
import { ogMeta } from "@/lib/og-meta";
import { breadcrumbSchema, buildDatasetSchema, faqSchema } from "@/lib/schema";
import { fitTitle } from "@/lib/seo-title";
import { site } from "@/lib/site";

const PAGE_DESC =
  "Exact T20 scoring definitions (wides, no-balls, run-outs), phase windows, SQL guardrails, data import history, and verified corrections log.";

export const metadata: Metadata = {
  title: fitTitle("Methodology & T20 Scoring Rules"),
  description: PAGE_DESC,
  ...ogMeta("/methodology", "Methodology & T20 Scoring Rules", PAGE_DESC),
};

export const revalidate = 3600;

const FAQ_ITEMS = [
  {
    q: "Do wides count as balls faced by the batter?",
    a: "No. Under official Laws of Cricket, wide deliveries are flagged is_batter_ball = false and is_bowler_ball = false, so wides do not lower a batter strike rate or count toward a bowler overs.",
  },
  {
    q: "Do no-balls count toward batter strike rate?",
    a: "Yes. No-balls are flagged is_batter_ball = true so balls faced and batter strike rate reflect deliveries the batter could hit, while is_bowler_ball = false ensures bowlers still bowl 6 legal balls per over.",
  },
  {
    q: "Do run-outs count as bowler wickets?",
    a: "No. Run-outs, retired hurt, and obstructing the field count as batter dismissals for batting average (player_dismissed), but are tagged is_bowler_wicket = false so they never inflate bowler wicket tallies or bowling average.",
  },
];

export default async function MethodologyPage() {
  const freshness = await getDataFreshness();

  return (
    <article className="space-y-6">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Methodology" },
        ]}
      />

      <header className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F4C3A] dark:text-emerald-400">
          Laws of Cricket &amp; SQL Auditability
        </p>
        <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl dark:text-stone-50">
          Methodology &amp; T20 Scoring Rules
        </h1>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-stone-700 dark:text-stone-300">
          Every number on {site.name} is calculated in Neon PostgreSQL straight
          from Cricsheet ball-by-ball JSON records (coverage through{" "}
          <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
            {freshness.dataThrough}
          </span>
          ). Language models never perform arithmetic; SQL applies strict delivery
          flags before any average, economy, or strike rate is shown.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
            1. Delivery &amp; Dismissal Flags
          </h2>
          <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
            <li>
              <strong className="text-stone-900 dark:text-stone-100">Wides:</strong>{" "}
              `is_batter_ball = false`, `is_bowler_ball = false`. Wide runs charge to
              bowler runs conceded for economy calculations without counting as a
              legal delivery.
            </li>
            <li>
              <strong className="text-stone-900 dark:text-stone-100">No-balls:</strong>{" "}
              `is_batter_ball = true`, `is_bowler_ball = false`. Counts toward batter
              balls faced and strike rate, excluded from bowler overs.
            </li>
            <li>
              <strong className="text-stone-900 dark:text-stone-100">
                Run-outs &amp; non-bowler dismissals:
              </strong>{" "}
              Counted under `player_dismissed` for batter average, excluded from
              bowler wicket totals (`is_bowler_wicket = false`).
            </li>
          </ul>
        </section>

        <section className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
            2. Match Phases &amp; Qualification Floors
          </h2>
          <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
            <li>
              <strong className="text-stone-900 dark:text-stone-100">
                Powerplay (Overs 1–6):
              </strong>{" "}
              Zero-indexed over numbers `0–5`.
            </li>
            <li>
              <strong className="text-stone-900 dark:text-stone-100">
                Middle Overs (Overs 7–15):
              </strong>{" "}
              Zero-indexed over numbers `6–14`.
            </li>
            <li>
              <strong className="text-stone-900 dark:text-stone-100">
                Death Overs (Overs 16–20):
              </strong>{" "}
              Zero-indexed over numbers `15–19`.
            </li>
            <li>
              <strong className="text-stone-900 dark:text-stone-100">
                Small-sample guard:
              </strong>{" "}
              Matchups and phase splits below 30 balls display an explicit sample
              caveat; leaderboards enforce minimum legal ball thresholds (`300`
              overall or `120` phase-specific) plus a &ldquo;Just outside&rdquo;
              honorable-mention list.
            </li>
          </ul>
        </section>
      </div>

      <section
        id="updates"
        className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]"
      >
        <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
          3. Data updates &amp; ingestion log
        </h2>
        <p className="mt-1.5 text-sm text-stone-600 dark:text-stone-400">
          {site.plannedUpdateCadence} Latest coverage runs through{" "}
          <span className="font-mono font-semibold text-stone-900 dark:text-stone-100">
            {freshness.dataThrough}
          </span>
          .
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-300 bg-[#FAF8F4] uppercase tracking-wider text-stone-600 dark:border-stone-800 dark:bg-[#0D1210] dark:text-stone-400">
                <th scope="col" className="px-3.5 py-2 font-semibold">
                  Imported
                </th>
                <th scope="col" className="px-3.5 py-2 font-semibold">
                  Source
                </th>
                <th scope="col" className="px-3.5 py-2 text-right font-semibold">
                  Matches
                </th>
                <th scope="col" className="px-3.5 py-2 font-semibold">
                  Data through
                </th>
                <th scope="col" className="px-3.5 py-2 font-semibold">
                  Notes
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
              {freshness.recentImports.map((imp) => (
                <tr key={imp.id}>
                  <td className="px-3.5 py-2 font-mono text-stone-700 dark:text-stone-300">
                    {imp.importedAt}
                  </td>
                  <td className="px-3.5 py-2 font-medium text-stone-900 dark:text-stone-100">
                    {imp.source}
                  </td>
                  <td className="px-3.5 py-2 text-right font-mono text-stone-800 dark:text-stone-200">
                    {imp.matchesAdded.toLocaleString("en-US")}
                  </td>
                  <td className="px-3.5 py-2 font-mono text-stone-800 dark:text-stone-200">
                    {imp.lastMatchDate}
                  </td>
                  <td className="px-3.5 py-2 text-stone-600 dark:text-stone-400">
                    {imp.notes ?? "Full ball-by-ball verification complete."}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section
        id="corrections"
        className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
              4. Verified corrections log
            </h2>
            <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
              Public log of reader-reported discrepancies resolved in our warehouse.
            </p>
          </div>
          <Link
            href="/contact#report-data-error"
            className="rounded-lg border border-stone-300 bg-[#FAF8F4] px-3.5 py-2 text-xs font-semibold text-stone-800 transition hover:bg-stone-200 dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-200 dark:hover:bg-stone-800"
          >
            Spotted an error? Report it
          </Link>
        </div>

        {freshness.fixedCorrections.length === 0 ? (
          <p className="mt-4 rounded-lg border border-stone-200 bg-[#FAF8F4] px-4 py-3 text-sm text-stone-600 dark:border-stone-800 dark:bg-[#0D1210] dark:text-stone-400">
            No open or historical reader corrections have required changes since the{" "}
            {freshness.dataThrough} Cricsheet sync. If you spot a discrepancy on any
            page, report it via{" "}
            <Link
              href="/contact"
              className="font-medium text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
            >
              Contact &amp; Data Corrections
            </Link>
            .
          </p>
        ) : (
          <ul className="mt-4 space-y-2 text-sm">
            {freshness.fixedCorrections.map((fix) => (
              <li
                key={fix.id}
                className="rounded-lg border border-stone-200 bg-[#FAF8F4] px-4 py-2.5 dark:border-stone-800 dark:bg-[#0D1210]"
              >
                <span className="font-mono text-xs text-stone-500 dark:text-stone-400">
                  {fix.resolvedAt} · {fix.page}
                </span>
                <p className="mt-0.5 text-stone-800 dark:text-stone-200">
                  {fix.issue}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <h2 className="mb-3 font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
          Scoring Rules FAQ
        </h2>
        <dl className="divide-y divide-stone-200 dark:divide-stone-800">
          {FAQ_ITEMS.map((item) => (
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

      <JsonLd
        data={[
          buildDatasetSchema(freshness.dataThrough),
          faqSchema(FAQ_ITEMS),
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Methodology", path: "/methodology" },
          ]),
        ]}
      />
    </article>
  );
}
