"use client";

import React from "react";
import { CheckCircle2, XCircle, SkipForward, Clock, Sparkles } from "lucide-react";
import type { TraceStep } from "@/types/cricket";

interface PipelineStepperProps {
  steps: TraceStep[];
  totalLatencyMs: number;
}

const FRIENDLY_LABELS: Record<string, string> = {
  classify_intent: "Question Understood",
  resolve_entities: "Players & Filters Matched",
  execute_aggregation: "Ball-by-Ball Count",
  synthesize_brief: "Scouting Summary",
};

function formatFriendlyDetail(step: TraceStep): string {
  if (step.stage === "classify_intent") {
    return step.status === "failed"
      ? "Outside cricket match coverage."
      : "Identified the matchup, league, and stat focus.";
  }
  if (step.stage === "resolve_entities") {
    if (step.status === "failed") return step.detail;
    if (step.status === "skipped") return "Skipped after topic check.";
    return "Matched official scorecard player & league records.";
  }
  if (step.stage === "execute_aggregation") {
    if (step.status === "skipped") return "No scorecard calculation required.";
    const match = step.detail.match(/Aggregated\s+(\d+)\s+deliveries/i);
    return match
      ? `Analyzed ${Number(match[1]).toLocaleString()} official ball-by-ball records.`
      : "Calculated exact totals across legal deliveries.";
  }
  if (step.stage === "synthesize_brief") {
    if (step.status === "skipped") return "Returned safe guidance message.";
    return "Summarized directly from verified scorecard totals.";
  }
  return step.detail;
}

export function PipelineStepper({
  steps,
  totalLatencyMs,
}: PipelineStepperProps) {
  if (!steps || steps.length === 0) return null;

  const formattedSeconds =
    totalLatencyMs >= 1000
      ? `${(totalLatencyMs / 1000).toFixed(2)}s`
      : `${totalLatencyMs} ms`;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/75">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <h2 className="text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
            How This Insight Was Built
          </h2>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          <Clock className="h-3.5 w-3.5" />
          Completed in {formattedSeconds}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step, index) => {
          const isCompleted = step.status === "completed";
          const isFailed = step.status === "failed";

          const cardTone = isCompleted
            ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/30 dark:bg-emerald-950/20"
            : isFailed
            ? "border-rose-200 bg-rose-50/70 dark:border-rose-500/40 dark:bg-rose-950/20"
            : "border-slate-200 bg-slate-50/80 opacity-80 dark:border-slate-800 dark:bg-slate-950/50";

          return (
            <div
              key={`${step.stage}-${index}`}
              className={`flex flex-col justify-between rounded-xl border p-3 ${cardTone}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {isCompleted ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : isFailed ? (
                    <XCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  ) : (
                    <SkipForward className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
                  )}
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {index + 1}. {FRIENDLY_LABELS[step.stage] ?? step.label}
                  </span>
                </div>
                <span className="rounded bg-white/80 px-1.5 py-0.5 text-[11px] font-medium text-slate-500 tabular-nums dark:bg-slate-900 dark:text-slate-400">
                  {step.latencyMs}ms
                </span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                {formatFriendlyDetail(step)}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
