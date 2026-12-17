import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ContactForm } from "@/components/ContactForm";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumbSchema } from "@/lib/schema";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Send data feedback, player name corrections, or feature questions to Cricket Insights Studio.",
  alternates: { canonical: "/contact" },
  openGraph: { url: "/contact" },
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

      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
          Contact {site.name}
        </h1>
        <p className="mt-2 text-base leading-relaxed text-slate-700 dark:text-slate-200">
          Report a scorecard discrepancy, suggest a player full-name mapping, or
          share feedback using the form below or our GitHub repository.
        </p>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
          Send us a note
        </h2>
        <ContactForm />
      </section>

      <p className="text-xs text-slate-600 dark:text-slate-400">
        Also check{" "}
        <Link href="/methodology" className="font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400">
          Methodology
        </Link>{" "}
        ·{" "}
        <Link href="/privacy" className="font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400">
          Privacy Policy
        </Link>{" "}
        ·{" "}
        <a
          href="https://github.com/jawad-stack/cricket-stats/issues"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
        >
          GitHub Issues
        </a>
      </p>

      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Contact", path: "/contact" },
        ])}
      />
    </article>
  );
}
