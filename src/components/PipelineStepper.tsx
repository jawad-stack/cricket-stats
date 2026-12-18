"use client";

import React from "react";
import { CheckCircle2, Clock, SkipForward, XCircle } from "lucide-react";
import type { TraceStep } from "@/types/cricket";

interface PipelineStepperProps {
  steps: TraceStep[];
  totalLatencyMs: number;
}

const FRIENDLY_LABELS: Record<string, string> = {
  classify_intent: "Question Parsed",
  resolve_entities: "Players Matched",
  execute_aggregation: "Database Calculation",
  synthesize_brief: "Written Summary",
};

function formatFriendlyDetail(step: TraceStep): string {
  if (step.stage === "classify_intent") {
    return step.status === "failed"
      ? "Outside cricket dataset scope."
      : "Identified player, league & stat filters.";
  }
  if (step.stage === "resolve_entities") {
    if (step.status === "failed") return step.detail;
    if (step.status === "skipped") return "Skipped after topic check.";
    return "Matched Cricsheet player & league records.";
  }
  if (step.stage === "execute_aggregation") {
    if (step.status === "skipped") return "No scorecard query needed.";
    const match = step.detail.match(/Aggregated\s+(\d+)\s+deliveries/i);
    return match
      ? `Counted ${Number(match[1]).toLocaleString()} deliveries in PostgreSQL.`
      : "Computed scorecard totals.";
  }
  if (step.stage === "synthesize_brief") {
    if (step.status === "skipped") return "Returned safe guidance note.";
    return "Summarized directly from returned figures.";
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
    <section className="rounded-xl border border-stone-300 bg-white p-4 shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-2.5 dark:border-stone-800">
        <h2 className="text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300">
          Calculation Ledger
        </h2>
        <span className="font-mono-num inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C3A] dark:text-emerald-400">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          {formattedSeconds}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step, index) => {
          const isCompleted = step.status === "completed";
          const isFailed = step.status === "failed";

          return (
            <div
              key={`${step.stage}-${index}`}
              className="flex flex-col justify-between rounded-lg border border-stone-200 bg-[#FAF8F4] p-3 dark:border-stone-800 dark:bg-[#0D1210]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {isCompleted ? (
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-[#0F4C3A] dark:text-emerald-400"
                      aria-hidden="true"
                    />
                  ) : isFailed ? (
                    <XCircle
                      className="h-4 w-4 shrink-0 text-[#9E2A2B] dark:text-rose-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <SkipForward
                      className="h-4 w-4 shrink-0 text-stone-400"
                      aria-hidden="true"
                    />
                  )}
                  <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                    {index + 1}. {FRIENDLY_LABELS[step.stage] ?? step.label}
                  </span>
                </div>
                <span className="font-mono-num text-xs text-stone-500 dark:text-stone-400">
                  {step.latencyMs}ms
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                {formatFriendlyDetail(step)}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
