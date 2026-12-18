"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Swords, TrendingUp } from "lucide-react";
import { PipelineStepper } from "@/components/PipelineStepper";
import { QueryBar } from "@/components/QueryBar";
import { QueryTraceDrawer } from "@/components/QueryTraceDrawer";
import { StatsDashboard } from "@/components/StatsDashboard";
import { TacticalBrief } from "@/components/TacticalBrief";
import { site } from "@/lib/site";
import type { AnalyzeResponse } from "@/types/cricket";

const FEATURED_LINKS = [
  { href: "/ipl", label: "IPL Stats Hub" },
  { href: "/psl", label: "PSL Stats Hub" },
  { href: "/ipl/matchups/virat-kohli-vs-jasprit-bumrah", label: "Virat Kohli vs Jasprit Bumrah (IPL)" },
  { href: "/psl/matchups/babar-azam-vs-shaheen-shah-afridi", label: "Babar Azam vs Shaheen Afridi (PSL)" },
  { href: "/ipl/leaderboards/death-overs-economy", label: "Best IPL Death-Over Economy Rates" },
  { href: "/ipl/leaderboards/best-strike-rate", label: "Best IPL Batting Strike Rates" },
  { href: "/psl/leaderboards/best-average", label: "Best PSL Batting Averages" },
  { href: "/methodology", label: "Methodology & T20 Scoring Rules" },
];

const HOT_NEWS_LINKS = [
  {
    href: "/insights/mitchell-marsh-psl-switch-bcci-ban-t20-stats",
    tag: "PSL & IPL News",
    title: "Mitchell Marsh's PSL Switch & BCCI Ban: Inside His T20 Numbers",
  },
  {
    href: "/insights/matheesha-pathirana-mumbai-indians-record-ipl-buy",
    tag: "IPL Auction",
    title: "Matheesha Pathirana's ₹28 Cr Mumbai Indians Move: Death-Overs Data",
  },
  {
    href: "/insights/vaibhav-suryavanshi-vs-20-crore-uncapped-ipl-auction-debate",
    tag: "Uncapped Value",
    title: "Vaibhav Suryavanshi vs ₹20 Crore Uncapped Bids: Runs Per Ball",
  },
  {
    href: "/insights/harry-brook-psl-offer-ecb-noc-ban-breakdown",
    tag: "ECB & PSL",
    title: "Harry Brook's $10M Multan Offer, ECB NOC Policy & 2-Year IPL Ban",
  },
  {
    href: "/insights/travis-head-ipl-workload-exit-psl-interest-stats",
    tag: "Roster News",
    title: "Why PSL Teams Eye Travis Head After His IPL Workload Exit",
  },
  {
    href: "/insights/marco-jansen-ipl-withdrawal-psl-radar-allround-value",
    tag: "All-Rounders",
    title: "Marco Jansen's IPL Exit & Left-Arm New-Ball Value Analyzed",
  },
];

function canonicalLabel(path: string, response: AnalyzeResponse): string {
  const entities = response.queryTrace.resolvedEntities;
  if (path.includes("/leaderboards/")) return "Open full leaderboard page →";
  if (path.includes("/matchups/") && entities.batter && entities.bowler) {
    return `Open ${entities.batter} vs ${entities.bowler} page →`;
  }
  if (entities.batter) return `Open ${entities.batter}'s full stats page →`;
  if (entities.bowler) return `Open ${entities.bowler}'s full stats page →`;
  return "Open full shareable stats page →";
}

export function HomeStudio({ initialQuery = "" }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState(0);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [response, setResponse] = useState<AnalyzeResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const initialQueryRan = useRef(false);

  async function handleAnalyze(questionText: string) {
    const trimmed = questionText.trim();
    if (trimmed.length < 3 || isLoading) return;

    setQuery(trimmed);
    setIsLoading(true);
    setIsSummarizing(false);
    setLoadingStage(1);
    setErrorMsg(null);

    const tStage2 = window.setTimeout(() => setLoadingStage(2), 250);

    try {
      const res = await fetch("/api/analyze?phase=stats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed }),
      });

      window.clearTimeout(tStage2);
      const data = (await res.json()) as AnalyzeResponse;
      if (!res.ok) {
        setResponse(null);
        setErrorMsg(
          data.message ||
            data.brief ||
            "Something went wrong. Try rephrasing the question."
        );
        setIsLoading(false);
        return;
      }

      setResponse(data);
      setIsLoading(false);

      if (typeof window !== "undefined") {
        window.history.replaceState(
          null,
          "",
          `/?q=${encodeURIComponent(trimmed)}`
        );
      }

      // Phase 2 progressive brief synthesis (does not delay scorecard tables)
      if (data.ok && data.data && data.data.summary.totalDeliveries > 0) {
        setLoadingStage(3);
        setIsSummarizing(true);
        try {
          const sumRes = await fetch("/api/analyze?phase=summary", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ query: trimmed, data: data.data }),
          });
          if (sumRes.ok) {
            const sumData = (await sumRes.json()) as {
              brief?: string;
              llmMode?: "gemini" | "deterministic-fallback";
            };
            if (sumData.brief) {
              setResponse((prev) =>
                prev
                  ? {
                      ...prev,
                      brief: sumData.brief!,
                      queryTrace: {
                        ...prev.queryTrace,
                        llmMode: sumData.llmMode ?? prev.queryTrace.llmMode,
                      },
                    }
                  : prev
              );
            }
          }
        } catch {
          // Keep verified deterministic template brief
        } finally {
          setIsSummarizing(false);
        }
      }
    } catch {
      window.clearTimeout(tStage2);
      setErrorMsg("Network error. Please try again.");
      setIsLoading(false);
    }
  }

  // Defer optional live health ping until browser is idle (non-blocking)
  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const ping = () => {
      fetch("/api/health").catch(() => {});
    };
    if (typeof win.requestIdleCallback === "function") {
      const idleId = win.requestIdleCallback(ping, { timeout: 2500 });
      return () => win.cancelIdleCallback?.(idleId);
    }
    const timer = window.setTimeout(ping, 2000);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (initialQueryRan.current) return;
    initialQueryRan.current = true;
    if (initialQuery.trim().length >= 3) {
      void handleAnalyze(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-8">
      {/* Editorial Masthead Intro + Search Box */}
      <section className="space-y-4 border-b border-stone-300/80 pb-6 dark:border-stone-800">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <h1
              id="ask-heading"
              className="text-2xl font-bold tracking-tight text-stone-900 sm:text-4xl dark:text-stone-50"
            >
              IPL &amp; PSL Matchup Stats – Ask Any Cricket Question
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-stone-700 sm:text-base dark:text-stone-300">
              Ball-by-ball player rivalries, phase splits, and qualified league
              leaderboards computed directly from Cricsheet scorecards under
              standard T20 scoring rules.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F4C3A] dark:border-stone-700 dark:bg-[#141B18] dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Zero LLM Math · PostgreSQL Totals</span>
          </div>
        </div>

        <QueryBar
          query={query}
          onQueryChange={setQuery}
          onSubmit={handleAnalyze}
          isLoading={isLoading}
          externalError={errorMsg}
        />
      </section>

      {/* Two-Stage Skeleton Loader (Task 8) */}
      {isLoading && (
        <section
          role="status"
          aria-live="polite"
          className="space-y-4 rounded-xl border border-stone-300 bg-white p-5 dark:border-stone-800 dark:bg-[#141B18]"
        >
          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-stone-700 dark:text-stone-300">
            <span className="text-[#0F4C3A] dark:text-emerald-400">
              1. Finding players…
            </span>
            <span className={loadingStage >= 2 ? "text-[#0F4C3A] dark:text-emerald-400" : "opacity-50"}>
              2. Querying {site.deliveryCount.toLocaleString()} balls…
            </span>
            <span className="opacity-50">3. Writing summary…</span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[1, 2, 3].map((k) => (
              <div
                key={k}
                className="h-20 animate-pulse rounded-lg border border-stone-200 bg-stone-100 dark:border-stone-800 dark:bg-stone-900"
              />
            ))}
          </div>
        </section>
      )}

      {/* Live-announced Results Section */}
      <div aria-live="polite" className="space-y-6">
        {response && (
          <>
            <PipelineStepper
              steps={response.queryTrace.steps}
              totalLatencyMs={response.queryTrace.latencyMs}
            />

            <TacticalBrief response={response} isSummarizing={isSummarizing} />

            {response.canonicalPath && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Link
                  href={response.canonicalPath}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#0F4C3A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#14614B] dark:bg-emerald-500 dark:text-stone-950"
                >
                  <span>{canonicalLabel(response.canonicalPath, response)}</span>
                </Link>
                <Link
                  href={`/contact?page=${encodeURIComponent(response.canonicalPath)}`}
                  className="inline-flex min-h-11 items-center text-xs font-medium text-stone-600 underline-offset-4 hover:underline dark:text-stone-400"
                >
                  Spotted an error? Report it
                </Link>
              </div>
            )}

            {response.data && <StatsDashboard aggregation={response.data} />}

            <QueryTraceDrawer queryTrace={response.queryTrace} />
          </>
        )}
      </div>

      {/* Latest Hot News & Data Desk */}
      <section aria-labelledby="news-desk-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-300 pb-2 dark:border-stone-800">
          <h2
            id="news-desk-heading"
            className="text-xl font-bold text-stone-900 dark:text-stone-50"
          >
            Cricket News &amp; Data Desk
          </h2>
          <Link
            href="/insights"
            className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
          >
            All 19 news &amp; data stories
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {HOT_NEWS_LINKS.map((story) => (
            <Link
              key={story.href}
              href={story.href}
              className="group flex flex-col justify-between rounded-xl border border-stone-300 bg-white p-4 transition hover:border-[#0F4C3A] dark:border-stone-800 dark:bg-[#141B18] dark:hover:border-emerald-500"
            >
              <div>
                <span className="inline-block rounded bg-[#9E2A2B]/10 px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-[#9E2A2B] dark:bg-rose-500/15 dark:text-rose-300">
                  {story.tag}
                </span>
                <h3 className="font-editorial mt-2 text-base font-bold leading-snug text-stone-900 group-hover:text-[#0F4C3A] dark:text-stone-100 dark:group-hover:text-emerald-300">
                  {story.title}
                </h3>
              </div>
              <span className="mt-3 text-xs font-semibold text-stone-600 dark:text-stone-400">
                Read report &amp; Cricsheet numbers →
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Direct Stats Directory */}
      <section
        aria-labelledby="featured-pages-heading"
        className="rounded-xl border border-stone-300 bg-white p-5 dark:border-stone-800 dark:bg-[#141B18]"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3 dark:border-stone-800">
          <div>
            <h2
              id="featured-pages-heading"
              className="text-lg font-bold text-stone-900 dark:text-stone-100"
            >
              Permanent IPL &amp; PSL Reference Pages
            </h2>
            <p className="text-xs text-stone-600 dark:text-stone-400">
              {site.matchCount.toLocaleString()} matches ({site.deliveryCount.toLocaleString()} balls) through {site.dataThrough}.
            </p>
          </div>
          <Link
            href="/methodology"
            className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
          >
            Scoring &amp; methodology
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURED_LINKS.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="flex min-h-11 items-center justify-between rounded-lg border border-stone-200 bg-[#FAF8F4] px-3.5 py-2 text-xs font-semibold text-stone-800 transition hover:border-[#0F4C3A] hover:text-[#0F4C3A] dark:border-stone-800 dark:bg-[#0D1210] dark:text-stone-200 dark:hover:text-emerald-400"
              >
                <span className="truncate">{item.label}</span>
                <ArrowRight className="ml-2 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Plain Almanac Capabilities Ledger */}
      <section className="grid grid-cols-1 gap-4 border-t border-stone-300/80 pt-6 md:grid-cols-3 dark:border-stone-800">
        <div className="flex items-start gap-3">
          <Swords className="mt-0.5 h-5 w-5 shrink-0 text-[#0F4C3A] dark:text-emerald-400" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
              Batter vs Bowler Matchups
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
              1,892 head-to-head pages (30+ legal balls) showing runs, dismissals,
              phase splits, and year-by-year breakdowns.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <TrendingUp className="mt-0.5 h-5 w-5 shrink-0 text-[#0F4C3A] dark:text-emerald-400" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
              Pace, Spin &amp; Match Phases
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
              Powerplay (1–6), Middle (7–15), and Death (16–20) breakdowns
              paired with left- and right-arm pace/spin splits.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-[#0F4C3A] dark:text-emerald-400" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
              Standard T20 Scoring Rules
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
              Wides excluded from balls faced, no-balls credited to batters only,
              and run-outs excluded from bowler wickets.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
