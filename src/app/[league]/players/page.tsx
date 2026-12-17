import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { getLeaguePlayers, parseLeague } from "@/lib/public-stats";
import { breadcrumbSchema } from "@/lib/schema";
import { site } from "@/lib/site";

export const revalidate = 86400;
export const dynamicParams = true;

export function generateStaticParams() {
  return [{ league: "ipl" }, { league: "psl" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ league: string }>;
}): Promise<Metadata> {
  const { league } = await params;
  const parsed = parseLeague(league);
  if (!parsed) return {};
  const path = `/${parsed.key}/players`;
  return {
    title: `${parsed.comp} Players Index (A–Z)`,
    description: `Browse qualifying ${site.leagues[parsed.key].long} (${parsed.comp}) batters and bowlers with career phase splits, bowling style breakdowns, and matchups.`,
    alternates: { canonical: path },
    openGraph: { url: path },
  };
}

export default async function LeaguePlayersIndexPage({
  params,
}: {
  params: Promise<{ league: string }>;
}) {
  const { league } = await params;
  const parsed = parseLeague(league);
  if (!parsed) notFound();

  const players = await getLeaguePlayers(parsed.comp, 1500);
  const grouped = new Map<string, typeof players>();
  for (const p of players) {
    const ch = p.fullName.charAt(0).toUpperCase();
    const bucket = /^[A-Z]$/.test(ch) ? ch : "#";
    const list = grouped.get(bucket) ?? [];
    list.push(p);
    grouped.set(bucket, list);
  }
  const letters = Array.from(grouped.keys()).sort();

  return (
    <article className="space-y-6">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: parsed.comp, path: `/${parsed.key}` },
          { name: "Players" },
        ]}
      />

      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900/80">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
          {parsed.comp} Players Index (A–Z)
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Showing {players.length.toLocaleString()} qualifying {parsed.comp} players (minimum 200 balls involvement or verified scorecard name). Data up to {site.dataThrough}.
        </p>

        <nav aria-label="Jump to letter" className="mt-4 flex flex-wrap gap-1.5 text-xs">
          {letters.map((l) => (
            <a
              key={l}
              href={`#letter-${l}`}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-semibold text-slate-700 hover:border-emerald-500/50 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
            >
              {l}
            </a>
          ))}
        </nav>
      </header>

      <div className="space-y-4">
        {letters.map((letter) => (
          <section
            key={letter}
            id={`letter-${letter}`}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80"
          >
            <h2 className="mb-3 text-base font-bold text-slate-900 dark:text-slate-100">
              {letter}
            </h2>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
              {(grouped.get(letter) ?? [])
                .sort((a, b) => a.fullName.localeCompare(b.fullName))
                .map((p) => {
                  const balls = parsed.comp === "IPL" ? p.iplBalls : p.pslBalls;
                  return (
                    <li key={p.slug}>
                      <Link
                        href={`/${parsed.key}/players/${p.slug}`}
                        className="flex min-h-11 items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 font-medium text-slate-800 hover:border-emerald-500/50 hover:text-emerald-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:text-emerald-400"
                      >
                        <span className="truncate">{p.fullName}</span>
                        <span className="ml-2 shrink-0 text-slate-500 dark:text-slate-400">
                          {balls.toLocaleString()} balls
                        </span>
                      </Link>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
      </div>

      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: parsed.comp, path: `/${parsed.key}` },
          { name: "Players", path: `/${parsed.key}/players` },
        ])}
      />
    </article>
  );
}
