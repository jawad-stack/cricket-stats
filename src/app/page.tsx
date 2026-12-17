"use client";

import React, { useEffect, useState } from "react";
import { Activity, Database, ShieldAlert, Target } from "lucide-react";
import { QueryBar } from "@/components/QueryBar";
import { PipelineStepper } from "@/components/PipelineStepper";
import { StatsDashboard } from "@/components/StatsDashboard";
import { TacticalBrief } from "@/components/TacticalBrief";
import { QueryTraceDrawer } from "@/components/QueryTraceDrawer";
import type { AnalyzeResponse, HealthResponse } from "@/types/cricket";

export default function HomePage() {
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [response, setResponse] = useState<AnalyzeResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/health")
      .then((res) => res.json())
      .then((data: HealthResponse) => {
        if (active) setHealth(data);
      })
      .catch(() => {
        if (active) setHealth(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAnalyze = async (overrideQuery?: string) => {
    const targetQuery = (overrideQuery ?? query).trim();
    if (!targetQuery) return;

    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: targetQuery }),
      });

      const payload: AnalyzeResponse = await res.json();
      setResponse(payload);

      if (!res.ok && payload.error) {
        setErrorMsg(payload.error);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to reach analysis API."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const activeDatasetSource =
    response?.datasetSource ?? health?.datasetSource ?? "Uninitialized";

  const isSampleDataset = activeDatasetSource === "Sample Seed Dataset";
  const isCricsheetDataset = activeDatasetSource === "Cricsheet Match Data";

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-8 flex flex-col justify-between gap-4 border-b border-slate-800/80 pb-6 md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Target className="h-5 w-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
              Cricket Tactical Stats Engine
            </h1>
          </div>
          <p className="mt-1.5 text-xs text-slate-400 sm:text-sm">
            Guardrailed Text-to-Aggregation • LangGraph + PostgreSQL + Gemini • Zero LLM Math
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
              health?.status === "connected"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-rose-500/30 bg-rose-500/10 text-rose-300"
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            {health
              ? health.status === "connected"
                ? `PostgreSQL Live (${health.deliveryCount.toLocaleString()} balls)`
                : "PostgreSQL Disconnected"
              : "Checking DB..."}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
              isCricsheetDataset
                ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-300"
                : isSampleDataset
                ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                : "border-slate-700 bg-slate-900 text-slate-400"
            }`}
          >
            <Database className="h-3.5 w-3.5" />
            Dataset: {activeDatasetSource}
          </span>
        </div>
      </header>

      <div className="space-y-6">
        <QueryBar
          query={query}
          onQueryChange={setQuery}
          onSubmit={handleAnalyze}
          isLoading={isLoading}
        />

        {errorMsg && (
          <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-950/20 px-4 py-3 text-sm text-rose-200">
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {response ? (
          <div className="space-y-5">
            <PipelineStepper
              steps={response.queryTrace.steps}
              totalLatencyMs={response.queryTrace.latencyMs}
            />

            <TacticalBrief response={response} />

            {response.data && response.data.summary.totalDeliveries > 0 && (
              <StatsDashboard data={response.data} />
            )}

            <QueryTraceDrawer queryTrace={response.queryTrace} />
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-800/80 bg-slate-900/40 p-6 md:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <h3 className="text-sm font-semibold text-emerald-400">
                1. Batter vs Bowling Archetype
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Query batters against left-arm or right-arm pace/spin across
                powerplay, middle, and death phases.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <h3 className="text-sm font-semibold text-cyan-400">
                2. Head-to-Head Matchups
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Exact batter-vs-bowler battle metrics with wides excluded from
                balls faced and run-outs excluded from bowler wickets.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <h3 className="text-sm font-semibold text-amber-400">
                3. Full Query Auditability
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Inspect every resolved entity, exact parameterized PostgreSQL
                filter, pipeline stage latency, and raw aggregated numbers.
              </p>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
