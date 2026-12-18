import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { CookieSettingsButton } from "@/components/CookieConsent";
import { JsonLd } from "@/components/JsonLd";
import { ogMeta } from "@/lib/og-meta";
import { breadcrumbSchema } from "@/lib/schema";
import { fitTitle } from "@/lib/seo-title";
import { owner, site } from "@/lib/site";

const PAGE_DESC =
  "How Cricket Insights Studio uses essential storage, handles cookie preferences, and protects contact/report submissions.";

export const metadata: Metadata = {
  title: fitTitle("Privacy & Cookies Policy"),
  description: PAGE_DESC,
  ...ogMeta("/privacy", "Privacy & Cookies Policy", PAGE_DESC),
};

export default function PrivacyPage() {
  return (
    <article className="space-y-6">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Privacy & Cookies" },
        ]}
      />

      <header className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F4C3A] dark:text-emerald-400">
          Privacy &amp; Browser Storage
        </p>
        <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl dark:text-stone-50">
          Privacy &amp; Cookies Policy
        </h1>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-stone-700 dark:text-stone-300">
          {site.name} respects reader privacy. You can browse every IPL and PSL
          player profile, head-to-head matchup, leaderboard, and cricket news story
          without creating an account, signing in, or enabling behavioral tracking
          cookies.
        </p>
      </header>

      <section className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
              1. Cookies &amp; Local Browser Storage
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
              We do not run third-party advertising networks or cross-site tracking
              pixels. Our site uses only first-party browser storage keys shown below
              and respects your cookie consent choice across sessions.
            </p>
          </div>
          <CookieSettingsButton />
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-300 bg-[#FAF8F4] uppercase tracking-wider text-stone-600 dark:border-stone-800 dark:bg-[#0D1210] dark:text-stone-400">
                <th scope="col" className="px-3.5 py-2 font-semibold">
                  Storage Key
                </th>
                <th scope="col" className="px-3.5 py-2 font-semibold">
                  Category
                </th>
                <th scope="col" className="px-3.5 py-2 font-semibold">
                  Purpose
                </th>
                <th scope="col" className="px-3.5 py-2 font-semibold">
                  Retention
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
              <tr>
                <td className="px-3.5 py-2.5 font-mono text-stone-900 dark:text-stone-100">
                  cricket-insights-theme
                </td>
                <td className="px-3.5 py-2.5 text-stone-700 dark:text-stone-300">
                  Essential
                </td>
                <td className="px-3.5 py-2.5 text-stone-600 dark:text-stone-400">
                  Remembers whether you prefer Light (Newsprint) or Dark (Floodlight)
                  reading mode.
                </td>
                <td className="px-3.5 py-2.5 text-stone-600 dark:text-stone-400">
                  Until cleared
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2.5 font-mono text-stone-900 dark:text-stone-100">
                  cricket-insights-consent
                </td>
                <td className="px-3.5 py-2.5 text-stone-700 dark:text-stone-300">
                  Essential
                </td>
                <td className="px-3.5 py-2.5 text-stone-600 dark:text-stone-400">
                  Stores your cookie consent choice (`all` or `essential`) so we do not
                  repeat the prompt on every page load.
                </td>
                <td className="px-3.5 py-2.5 text-stone-600 dark:text-stone-400">
                  Until changed or cleared
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2.5 font-mono text-stone-900 dark:text-stone-100">
                  cricket-insights-consent-updated
                </td>
                <td className="px-3.5 py-2.5 text-stone-700 dark:text-stone-300">
                  Essential
                </td>
                <td className="px-3.5 py-2.5 text-stone-600 dark:text-stone-400">
                  ISO timestamp recording when you last saved or updated your privacy
                  preferences.
                </td>
                <td className="px-3.5 py-2.5 text-stone-600 dark:text-stone-400">
                  Until cleared
                </td>
              </tr>
              <tr>
                <td className="px-3.5 py-2.5 font-mono text-stone-900 dark:text-stone-100">
                  _ga / _ga_*
                </td>
                <td className="px-3.5 py-2.5 text-stone-700 dark:text-stone-300">
                  Analytics (Optional)
                </td>
                <td className="px-3.5 py-2.5 text-stone-600 dark:text-stone-400">
                  Google Analytics 4 measurement cookies used for aggregated 30-day
                  traffic and page-performance insights. Only set when you choose
                  &ldquo;Accept all&rdquo; and when GA4 is configured.
                </td>
                <td className="px-3.5 py-2.5 text-stone-600 dark:text-stone-400">
                  Up to 2 years (or cleared via browser)
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
            2. Tactical Search Queries
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
            Natural-language cricket queries entered in our search box are sent to
            our server route solely to parse entities and run SQL aggregations
            against our Neon PostgreSQL database. We do not sell queries or build
            personal user advertising profiles.
          </p>
        </section>

        <section className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
            3. Contact &amp; Correction Reports
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
            If you submit a message on{" "}
            <Link
              href="/contact"
              className="font-medium text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
            >
              Contact &amp; Data Corrections
            </Link>
            , only the form fields you voluntarily provide (name, optional or
            required email, page path, and message) are stored in our database so{" "}
            {owner.name} can review corrections and reply when requested. Rate
            limiting uses transient in-memory request counters.
          </p>
        </section>
      </div>

      <section className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
          4. Your Data Rights &amp; Deletion Requests
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
          You may update or withdraw cookie consent at any time using the{" "}
          <strong>Cookie settings</strong> control in the footer or above. To
          request deletion of a previous contact submission or data report email, reach
          out through our{" "}
          <Link
            href="/contact"
            className="font-medium text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
          >
            Contact page
          </Link>
          .
        </p>
      </section>

      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Privacy & Cookies", path: "/privacy" },
        ])}
      />
    </article>
  );
}
