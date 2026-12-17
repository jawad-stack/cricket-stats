"use client";

import React from "react";
import { CheckCircle2, XCircle, SkipForward, Clock } from "lucide-react";
import type { TraceStep } from "@/types/cricket";

interface PipelineStepperProps {
  steps: TraceStep[];
  totalLatencyMs: number;
}

export function PipelineStepper({
  steps,
  totalLatencyMs,
}: PipelineStepperProps) {
  if (!steps || steps.length === 0) return null;

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xs font-semibold tracking-wider text-slate-400">
          LangGraph Execution Pipeline
        </h2>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono text-xs text-emerald-400">
          <Clock className="h-3.5 w-3.5" />
          Total: {totalLatencyMs} ms
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step, index) => {
          const isCompleted = step.status === "completed";
          const isFailed = step.status === "failed";

          const borderColor = isCompleted
            ? "border-emerald-500/30 bg-emerald-950/20"
            : isFailed
            ? "border-rose-500/40 bg-rose-950/20"
            : "border-slate-800 bg-slate-950/50 opacity-75";

          return (
            <div
              key={`${step.stage}-${index}`}
              className={`flex flex-col justify-between rounded-xl border p-3 ${borderColor}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {isCompleted ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  ) : isFailed ? (
                    <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                  ) : (
                    <SkipForward className="h-4 w-4 shrink-0 text-slate-500" />
                  )}
                  <span className="text-xs font-semibold text-slate-200">
                    {index + 1}. {step.label}
                  </span>
                </div>
                <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[11px] text-slate-400">
                  {step.latencyMs}ms
                </span>
              </div>
              <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                {step.detail}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
