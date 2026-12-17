"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Activity,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  ShieldAlert,
  Sparkles,
  Swords,
  Target,
  TrendingUp,
} from "lucide-react";
import { PipelineStepper } from "@/components/PipelineStepper";
import { QueryBar } from "@/components/QueryBar";
import { QueryTraceDrawer } from "@/components/QueryTraceDrawer";
import { StatsDashboard } from "@/components/StatsDashboard";
import { TacticalBrief } from "@/components/TacticalBrief";
import { ThemeToggle } from "@/components/ThemeProvider";
import type { AnalyzeResponse, HealthResponse } from "@/types/cricket";

const BAKED_COVERAGE = {
  matchCount: 1600,
  deliveryCount: 379531,
};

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
    sampleQuestion: "How has Babar Azam played against Shaheen Shah Afridi?",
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
      "How does Virat Kohli perform against left-arm spin in the IPL?",
    icon: Compass,
  },
  {
    badge: "League Leaderboards",
    badgeColor:
      "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25",
    title: "Qualified Top Performers",
    description:
      "Rank batters or bowlers with minimum match and ball thresholds so small cameos never distort league leaders.",
    sampleQuestion:
      "Best batters overall in IPL based on strike rate min 30 matches played",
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
      "Best bowlers in IPL death overs with minimum 20 matches played",
    icon: TrendingUp,
  },
];

export default function HomePage() {
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [response, setResponse] = useState<AnalyzeResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const initialQueryChecked = useRef(false);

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

  // Defer optional live health ping until browser is idle (does not block initial render)
  useEffect(() => {
    let active = true;
    const runHealthCheck = () => {
      fetch("/api/health")
        .then((res) => res.json())
        .then((data: HealthResponse) => {
          if (active) setHealth(data);
        })
        .catch(() => {
          // Baked dataset stats remain visible if ping is skipped
        });
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === "function") {
      const idleId = win.requestIdleCallback(runHealthCheck, { timeout: 2500 });
      return () => {
        active = false;
        win.cancelIdleCallback?.(idleId);
      };
    }

    const timer = window.setTimeout(runHealthCheck, 1500);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  // Support shareable /?q= URLs on initial load
  useEffect(() => {
    if (initialQueryChecked.current) return;
    initialQueryChecked.current = true;
    const params = new URLSearchParams(window.location.search);
    const initialQ = params.get("q")?.trim();
    if (initialQ && initialQ.length >= 3) {
      void handleAnalyze(initialQ);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const matchCount = health?.ok && health.matchCount ? health.matchCount : BAKED_COVERAGE.matchCount;
  const deliveryCount =
    health?.ok && health.deliveryCount ? health.deliveryCount : BAKED_COVERAGE.deliveryCount;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      {/* Subtle Ambient Background Accents */}
      <div className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-96 bg-gradient-to-b from-emerald-500/10 via-sky-500/5 to-transparent dark:from-emerald-500/10 dark:via-sky-500/5" />

      {/* Top Navigation & Theme Controls */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm shadow-emerald-600/20">
              <Target className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg dark:text-slate-50">
                Cricket Insights Studio
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ball-by-ball scouting for the IPL &amp; PSL
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Static-first Dataset Coverage Pill (never blocks initial paint) */}
            <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-100/80 px-3 py-1.5 text-xs text-slate-700 sm:inline-flex dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <span
                className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]"
                aria-hidden="true"
              />
              <span>
                {matchCount.toLocaleString()} Matches •{" "}
                {deliveryCount.toLocaleString()} Balls • IPL &amp; PSL
              </span>
            </div>

            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Hero Search Card */}
        <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900/75">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="ask-heading"
                className="text-lg font-semibold text-slate-900 sm:text-xl dark:text-slate-50"
              >
                Ask any cricket matchup, phase, or leaderboard question
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                Every figure is calculated from ball-by-ball match data using
                standard T20 scoring rules.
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

              {response.data && <StatsDashboard aggregation={response.data} />}

              <QueryTraceDrawer queryTrace={response.queryTrace} />
            </>
          )}
        </div>

        {/* Rich Customer Landing / Discovery Guide */}
        {!response && !isLoading && (
          <div className="space-y-6">
            {/* 4 Feature Discovery Cards */}
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
                      <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
                        {card.title}
                      </h3>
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

            {/* Archive Coverage & Scoring Rules Strip */}
            <section className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm lg:grid-cols-3 dark:border-slate-800 dark:bg-slate-900/75">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Two Premier T20 Leagues
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Covers {matchCount.toLocaleString()} IPL &amp; PSL matches
                    across Powerplay, Middle, and Death overs on Cricsheet data.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    True Cricket Scorecard Logic
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Wides never inflate balls faced, no-balls count for batters
                    only, and run-outs are never credited to bowlers.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Sample-Size Guardrails
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Low-volume matchups under 30 balls are flagged automatically
                    so fluke streaks are never overstated.
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
