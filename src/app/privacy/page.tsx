import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumbSchema } from "@/lib/schema";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Cricket Insights Studio handles questions asked, Google Gemini processing, browser storage, and contact messages.",
  alternates: { canonical: "/privacy" },
  openGraph: { url: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <article className="space-y-6">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Privacy Policy" },
        ]}
      />

      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
          Privacy Policy
        </h1>
        <p className="mt-2 text-base leading-relaxed text-slate-700 dark:text-slate-200">
          {site.name} collects only the minimum request and contact data
          necessary to run natural-language cricket queries safely and respond
          to feedback.
        </p>
      </header>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-600 shadow-xs dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Questions asked &amp; Google Gemini processing
          </h2>
          <p className="mt-1">
            Natural-language cricket questions sent through the search bar may
            be processed by the Google Gemini API on our server solely to parse
            cricket filters and summarize verified metrics returned by
            PostgreSQL. Avoid entering personal or sensitive information into
            cricket search queries.
          </p>
        </div>

        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Rate limiting &amp; browser storage
          </h2>
          <p className="mt-1">
            IP addresses are held briefly in memory only for sliding-window rate
            limiting (`30` search queries per minute, `5` contact messages per
            10 minutes). We store your theme choice (`light`, `dark`, or
            `system`) locally in your browser under `cricket-insights-theme`.
          </p>
        </div>

        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Contact submissions &amp; retention
          </h2>
          <p className="mt-1">
            Messages submitted on our{" "}
            <Link href="/contact" className="font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400">
              Contact page
            </Link>{" "}
            are stored in our PostgreSQL database so we can respond and review
            data corrections, and are purged upon request.
          </p>
        </div>
      </section>

      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Privacy Policy", path: "/privacy" },
        ])}
      />
    </article>
  );
}
