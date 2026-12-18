import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { getDataFreshness } from "@/lib/freshness";
import { ogMeta } from "@/lib/og-meta";
import { breadcrumbSchema, ownerSchema, personSchema } from "@/lib/schema";
import { fitTitle } from "@/lib/seo-title";
import { owner, site } from "@/lib/site";

const PAGE_DESC =
  "Meet the creator behind Cricket Insights Studio and learn how every IPL and PSL number is computed from Cricsheet ball-by-ball SQL records.";

export const metadata: Metadata = {
  title: fitTitle("About Us"),
  description: PAGE_DESC,
  ...ogMeta("/about", "About Us", PAGE_DESC),
};

export const revalidate = 86400;

export default async function AboutPage() {
  const freshness = await getDataFreshness();
  const initials = owner.name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <article className="space-y-6">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "About Us" },
        ]}
      />

      <header className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F4C3A] dark:text-emerald-400">
          Editorial Identity &amp; Data Principles
        </p>
        <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl dark:text-stone-50">
          About Us
        </h1>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-stone-700 dark:text-stone-300">
          {site.name} is an independent cricket analytics studio and ball-by-ball
          reference desk built for fans, writers, fantasy analysts, and club coaches
          who want verifiable answers without trusting ungrounded AI guesses. Every
          figure across our {site.matchCount.toLocaleString("en-US")}+ IPL and PSL
          matches runs directly through deterministic PostgreSQL queries over open
          Cricsheet records updated through {freshness.dataThrough}.
        </p>
      </header>

      <section className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
          Who is behind Cricket Insights Studio?
        </h2>
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
          <div
            aria-hidden="true"
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-stone-300 bg-[#0F4C3A] font-serif text-xl font-bold text-white dark:border-stone-700 dark:bg-emerald-800"
          >
            {initials}
          </div>
          <div className="space-y-2 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
            <p className="font-semibold text-stone-900 dark:text-stone-100">
              {owner.name} — {owner.role}
            </p>
            <p>{owner.bio}</p>
            <p>
              Built out of frustration with vague scorecard chatter and opaque LLM
              responses that invent strike rates from memory, {site.name} enforces a
              zero-hallucination boundary: language models translate natural-language
              questions into structured parameters, while Neon PostgreSQL computes
              every run, ball, dismissal, economy rate, and average before any sentence
              is written.
            </p>
            {owner.sameAs.length > 0 && (
              <p className="text-xs text-stone-600 dark:text-stone-400">
                Public profiles:{" "}
                {owner.sameAs.map((url, idx) => (
                  <span key={url}>
                    {idx > 0 ? " · " : ""}
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
                    >
                      {url.replace(/^https?:\/\//, "")}
                    </a>
                  </span>
                ))}
              </p>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
            Where does the cricket data come from?
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
            Every delivery record is parsed from open-license match JSON files
            published by{" "}
            <a
              href="https://cricsheet.org"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
            >
              Cricsheet.org
            </a>
            . Today our warehouse holds over {site.deliveryCount.toLocaleString("en-US")}{" "}
            ball-by-ball rows spanning IPL (2008–2026) and PSL (2016–2026), with
            recent data imported through {freshness.dataThrough}.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
            We store explicit per-ball boolean flags (`is_batter_ball`,
            `is_bowler_ball`, `is_bowler_wicket`) rather than approximating overs or
            deliveries from total ball counts. {site.name} is an independent fan and
            research publication and is not affiliated with, endorsed by, or sponsored
            by the IPL, BCCI, PSL, or PCB.
          </p>
        </section>

        <section className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
            How do we prevent AI numbers from hallucinating?
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
            Unlike general chatbots that rely on model memory, our tactical engine
            runs a strict two-stage pipeline. First, a typed intent router resolves
            canonical player names, leagues, seasons, and match phases against our
            verified Postgres alias table and executes parameterized SQL queries.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
            Second, our AI brief and SQL audit table verify every single statistic
            in prose against the returned SQL payload before rendering. You can click
            &ldquo;Inspect SQL &amp; Source Audit&rdquo; on any search result to view
            the exact filters, execution latency, and raw database numbers.
          </p>
        </section>

        <section className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
            How often is the database updated?
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
            {site.plannedUpdateCadence} When new Cricsheet tournament batches arrive,
            our ingestion job appends new match deliveries, reconciles new player
            aliases, rebuilds our materialized phase leaderboards, and records an
            audit row visible in the public{" "}
            <Link
              href="/methodology#updates"
              className="font-medium text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
            >
              Data updates log
            </Link>
            .
          </p>
        </section>

        <section className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
            What are the limits and known blind spots?
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
            Cricsheet captures scoring outcome, extras type, batting crease roles,
            bowling styles (via curated player metadata), wicket type, and match
            phase (Powerplay 1–6, Middle 7–15, Death 16–20). It does not include ball
            speed radar readings, pitch maps, seam deviation degrees, or auction
            contract figures (auction prices cited in our Cricket News articles come
            from verified public reports and are clearly separated from Cricsheet SQL
            tables).
          </p>
        </section>
      </div>

      <section className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
        <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100">
          How can I report a data error or suggest a feature?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
          Every player card, matchup page, and leaderboard footer links directly to
          our{" "}
          <Link
            href="/contact"
            className="font-medium text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
          >
            Contact &amp; Data Corrections
          </Link>{" "}
          desk with the exact page path pre-filled. Read our{" "}
          <Link
            href="/methodology"
            className="font-medium text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
          >
            Methodology
          </Link>{" "}
          for scoring rules, explore{" "}
          <Link
            href="/insights"
            className="font-medium text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
          >
            Cricket News &amp; Data Stories
          </Link>
          , or review our{" "}
          <Link
            href="/privacy"
            className="font-medium text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </section>

      <JsonLd
        data={[
          personSchema,
          ownerSchema,
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "About Us", path: "/about" },
          ]),
        ]}
      />
    </article>
  );
}
