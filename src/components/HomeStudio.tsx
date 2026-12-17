"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  ShieldAlert,
  Sparkles,
  Swords,
  TrendingUp,
} from "lucide-react";
import { PipelineStepper } from "@/components/PipelineStepper";
import { QueryBar } from "@/components/QueryBar";
import { QueryTraceDrawer } from "@/components/QueryTraceDrawer";
import { StatsDashboard } from "@/components/StatsDashboard";
import { TacticalBrief } from "@/components/TacticalBrief";
import { site } from "@/lib/site";
import type { AnalyzeResponse } from "@/types/cricket";

interface DiscoveryCard {
  badge: string;
  badgeColor: string;
  title: string;
  description: string;
  sampleQuestion: string;
  icon: React.ComponentType<{ className?: string }>;
}

const DISCOVERY_CARDS: DiscoveryCard[] = [
  {
    badge: "IPL & PSL Rivalries",
    badgeColor:
      "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
    title: "Player vs Bowler Head-to-Head",
    description:
      "Compare exact runs, balls faced, dot percentage, boundary hit rate, and dismissals between any batter and bowler.",
    sampleQuestion: "Virat Kohli vs Jasprit Bumrah in IPL",
    icon: Swords,
  },
  {
    badge: "Bowling Archetypes",
    badgeColor:
      "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25",
    title: "Pace vs Spin & Left vs Right Arm",
    description:
      "Uncover how batters score against left-arm pace, right-arm spin, or specific bowling attacks across any season range.",
    sampleQuestion:
      "How does Rohit Sharma perform against left-arm pace in IPL?",
    icon: Compass,
  },
  {
    badge: "League Leaderboards",
    badgeColor:
      "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25",
    title: "Qualified Top Performers",
    description:
      "Rank batters or bowlers with minimum match and ball thresholds so small cameos never distort league leaders.",
    sampleQuestion: "Best batter overall in IPL min 20 matches",
    icon: Award,
  },
  {
    badge: "Match Phase Splits",
    badgeColor:
      "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/25",
    title: "Powerplay, Middle & Death Overs",
    description:
      "Break down scoring tempo, wickets lost, and boundary volume across Powerplay (1–6), Middle (7–15), and Death (16–20).",
    sampleQuestion:
      "Top 5 bowlers with lowest economy in death overs in IPL min 120 balls",
    icon: TrendingUp,
  },
];

const FEATURED_LINKS = [
  { href: "/ipl", label: "IPL Stats Hub" },
  { href: "/psl", label: "PSL Stats Hub" },
  { href: "/ipl/matchups/virat-kohli-vs-jasprit-bumrah", label: "Virat Kohli vs Jasprit Bumrah (IPL)" },
  { href: "/psl/matchups/babar-azam-vs-shaheen-shah-afridi", label: "Babar Azam vs Shaheen Afridi (PSL)" },
  { href: "/ipl/leaderboards/death-overs-economy", label: "IPL Death-Over Economy Leaders" },
  { href: "/ipl/leaderboards/best-strike-rate", label: "IPL Best Batting Strike Rates" },
  { href: "/psl/leaderboards/best-average", label: "PSL Best Batting Averages" },
  { href: "/methodology", label: "Methodology & T20 Scoring Rules" },
];

export function HomeStudio({ initialQuery = "" }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [isLoading, setIsLoading] = useState(false);
  const [response, setResponse] = useState<AnalyzeResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const initialQueryRan = useRef(false);

  async function handleAnalyze(questionText: string) {
    const trimmed = questionText.trim();
    if (trimmed.length < 3 || isLoading) return;

    setQuery(trimmed);
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed }),
      });

      const data = (await res.json()) as AnalyzeResponse;
      if (!res.ok) {
        setResponse(null);
        setErrorMsg(
          data.message ||
            data.brief ||
            "Something went wrong. Try rephrasing the question."
        );
      } else {
        setResponse(data);
        if (typeof window !== "undefined") {
          window.history.replaceState(
            null,
            "",
            `/?q=${encodeURIComponent(trimmed)}`
          );
        }
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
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
    <div className="space-y-6">
      {/* Hero Search Card */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900/75">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1
              id="ask-heading"
              className="text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-50"
            >
              Ask any cricket matchup, phase, or leaderboard question
            </h1>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm dark:text-slate-400">
              Every figure is calculated from ball-by-ball Cricsheet match data
              using standard T20 scoring rules.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Verified Scorecard Math
          </span>
        </div>

        <QueryBar
          query={query}
          onQueryChange={setQuery}
          onSubmit={handleAnalyze}
          isLoading={isLoading}
          externalError={errorMsg}
        />
      </section>

      {/* Loading State */}
      {isLoading && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-50/70 p-4 text-sm text-emerald-800 dark:bg-emerald-950/20 dark:text-emerald-200"
        >
          <Activity
            className="h-5 w-5 animate-pulse text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
          <span>
            Scanning IPL &amp; PSL scorecards and building phase splits and
            comparisons…
          </span>
        </div>
      )}

      {/* Live-announced Results Section */}
      <div aria-live="polite" className="space-y-6">
        {response && (
          <>
            <PipelineStepper
              steps={response.queryTrace.steps}
              totalLatencyMs={response.queryTrace.latencyMs}
            />

            <TacticalBrief response={response} />

            {response.canonicalPath && (
              <div className="flex justify-end">
                <Link
                  href={response.canonicalPath}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50"
                >
                  Open full shareable stats page
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            )}

            {response.data && <StatsDashboard aggregation={response.data} />}

            <QueryTraceDrawer queryTrace={response.queryTrace} />
          </>
        )}
      </div>

      {/* Discovery Grid */}
      {!response && !isLoading && (
        <section
          aria-label="Explore analytics categories"
          className="grid grid-cols-1 gap-4 md:grid-cols-2"
        >
          {DISCOVERY_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.title}
                type="button"
                onClick={() => void handleAnalyze(card.sampleQuestion)}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-emerald-500/50 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/75 dark:hover:border-emerald-500/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${card.badgeColor}`}
                    >
                      {card.badge}
                    </span>
                    <Icon
                      aria-hidden="true"
                      className="h-4 w-4 text-slate-400 transition-colors group-hover:text-emerald-600 dark:group-hover:text-emerald-400"
                    />
                  </div>
                  <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
                    {card.title}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {card.description}
                  </p>
                </div>
                <div className="mt-4 flex min-h-11 items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-700 transition-colors group-hover:border-emerald-500/30 group-hover:bg-emerald-50/50 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300 dark:group-hover:bg-emerald-950/20">
                  <span className="truncate font-medium">
                    &ldquo;{card.sampleQuestion}&rdquo;
                  </span>
                  <span className="ml-2 shrink-0 font-semibold text-emerald-600 dark:text-emerald-400">
                    Explore →
                  </span>
                </div>
              </button>
            );
          })}
        </section>
      )}

      {/* Crawlable Featured Stats Directory + Scoring Rules */}
      <section
        aria-labelledby="featured-pages-heading"
        className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/75"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="featured-pages-heading"
              className="text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
              Browse IPL &amp; PSL Stats Pages
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Covers {site.matchCount.toLocaleString()} matches (
              {site.deliveryCount.toLocaleString()} balls) through{" "}
              {site.dataThrough}.
            </p>
          </div>
          <Link
            href="/insights"
            className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
          >
            Read data stories
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURED_LINKS.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="flex min-h-11 items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:border-emerald-500/50 hover:text-emerald-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300 dark:hover:text-emerald-400"
              >
                <span className="truncate">{item.label}</span>
                <ArrowRight className="ml-2 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Methodology & Guardrail Summary */}
      <section className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm lg:grid-cols-3 dark:border-slate-800 dark:bg-slate-900/75">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Two Premier T20 Leagues
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Covers {site.matchCount.toLocaleString()} IPL &amp; PSL matches
              across Powerplay, Middle, and Death overs on Cricsheet data.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Standard T20 Scorecard Logic
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Wides never inflate balls faced, no-balls count for batters only,
              and run-outs are never credited to bowlers.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Sample-Size Guardrails
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Low-volume matchups under 30 balls are flagged automatically so
              fluke streaks are never overstated.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
