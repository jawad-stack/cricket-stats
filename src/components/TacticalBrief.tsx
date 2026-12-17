"use client";

import React from "react";
import { AlertTriangle, ShieldCheck, Info } from "lucide-react";
import type { AnalyzeResponse } from "@/types/cricket";

interface TacticalBriefProps {
  response: AnalyzeResponse;
}

export function TacticalBrief({ response }: TacticalBriefProps) {
  const isWarningStatus =
    response.status === "out_of_scope" ||
    response.status === "entity_not_found" ||
    response.status === "no_data" ||
    response.status === "error";

  const isSmallSample = Boolean(response.data?.isSmallSample);
  const sampleBalls =
    response.data?.mode === "bowler_profile"
      ? response.data.summary.legalBowlerBalls
      : response.data?.summary.ballsFaced ?? 0;

  const resolved = response.queryTrace.resolvedEntities;
  const activeChips: string[] = [];
  if (resolved.leaderboardRole) activeChips.push(`Role: ${resolved.leaderboardRole}`);
  if (resolved.metric) activeChips.push(`Metric: ${resolved.metric.replace(/_/g, " ")}`);
  if (resolved.minMatches) activeChips.push(`Min Matches: ${resolved.minMatches}`);
  if (resolved.minBalls) activeChips.push(`Min Balls: ${resolved.minBalls}`);
  if (resolved.batter) activeChips.push(`Batter: ${resolved.batter}`);
  if (resolved.bowler) activeChips.push(`Bowler: ${resolved.bowler}`);
  if (resolved.bowlerArm || resolved.bowlerStyle) {
    activeChips.push(
      `vs ${[resolved.bowlerArm ? `${resolved.bowlerArm}-arm` : null, resolved.bowlerStyle]
        .filter(Boolean)
        .join(" ")}`
    );
  }
  if (resolved.phase) activeChips.push(`Phase: ${resolved.phase}`);
  if (resolved.format) activeChips.push(`Format: ${resolved.format}`);
  if (resolved.venue) activeChips.push(`Venue: ${resolved.venue}`);
  if (resolved.dateFrom || resolved.dateTo) {
    activeChips.push(
      `Dates: ${resolved.dateFrom ?? "start"} → ${resolved.dateTo ?? "latest"}`
    );
  }

  return (
    <section
      className={`rounded-2xl border p-5 ${
        isWarningStatus
          ? "border-amber-500/30 bg-amber-950/15"
          : "border-emerald-500/30 bg-slate-900/85"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isWarningStatus ? (
            <Info className="h-5 w-5 text-amber-400" />
          ) : (
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
          )}
          <h2 className="text-sm font-semibold text-slate-100">
            Tactical Intelligence Brief
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSmallSample && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              Small Sample Warning ({sampleBalls} balls &lt; 30)
            </span>
          )}
          <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-300">
            {response.queryTrace.llmMode === "gemini"
              ? "Gemini Grounded • Zero LLM Math"
              : "Deterministic Grounded Brief"}
          </span>
        </div>
      </div>

      {activeChips.length > 0 && !isWarningStatus && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {activeChips.map((chip) => (
            <span
              key={chip}
              className="rounded-md border border-slate-700/80 bg-slate-950/80 px-2 py-0.5 font-mono text-[11px] text-cyan-300"
            >
              {chip}
            </span>
          ))}
        </div>
      )}

      <p className="mt-3 text-sm leading-relaxed text-slate-200">
        {response.brief}
      </p>
    </section>
  );
}
