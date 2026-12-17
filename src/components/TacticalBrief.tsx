"use client";

import React from "react";
import { AlertTriangle, ShieldCheck, Info } from "lucide-react";
import type { AnalyzeResponse } from "@/types/cricket";

interface TacticalBriefProps {
  response: AnalyzeResponse;
}

const PHASE_NAMES: Record<string, string> = {
  powerplay: "Powerplay (Overs 1–6)",
  middle: "Middle Overs (Overs 7–15)",
  death: "Death Overs (Overs 16–20)",
};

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
  if (resolved.competition) activeChips.push(`League: ${resolved.competition}`);
  if (resolved.leaderboardRole) {
    activeChips.push(
      `Ranking: ${resolved.leaderboardRole === "bowler" ? "Bowlers" : "Batters"}`
    );
  }
  if (resolved.metric) {
    activeChips.push(`Ranked By: ${resolved.metric.replace(/_/g, " ")}`);
  }
  if (resolved.minMatches) activeChips.push(`Min Matches: ${resolved.minMatches}`);
  if (resolved.minBalls) activeChips.push(`Min Balls: ${resolved.minBalls}`);
  if (resolved.batter) activeChips.push(`Batter: ${resolved.batter}`);
  if (resolved.bowler) activeChips.push(`Bowler: ${resolved.bowler}`);
  if (resolved.bowlerArm || resolved.bowlerStyle) {
    activeChips.push(
      `Facing: ${[resolved.bowlerArm ? `${resolved.bowlerArm}-arm` : null, resolved.bowlerStyle]
        .filter(Boolean)
        .join(" ")}`
    );
  }
  if (resolved.phase) activeChips.push(`Phase: ${PHASE_NAMES[resolved.phase] ?? resolved.phase}`);
  if (resolved.format) activeChips.push(`Format: ${resolved.format}`);
  if (resolved.venue) activeChips.push(`Venue: ${resolved.venue}`);
  if (resolved.dateFrom || resolved.dateTo) {
    activeChips.push(
      `Period: ${resolved.dateFrom ?? "Start"} → ${resolved.dateTo ?? "Latest"}`
    );
  }

  return (
    <section
      className={`rounded-2xl border p-5 shadow-xs ${
        isWarningStatus
          ? "border-amber-300 bg-amber-50/70 dark:border-amber-500/30 dark:bg-amber-950/15"
          : "border-emerald-200 bg-white dark:border-emerald-500/30 dark:bg-slate-900/90"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isWarningStatus ? (
            <Info className="h-5 w-5 text-amber-600 dark:text-amber-400" />
          ) : (
            <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          )}
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Scouting &amp; Matchup Summary
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSmallSample && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              Small Sample Notice ({sampleBalls} balls &lt; 30)
            </span>
          )}
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 border border-slate-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300">
            Scorecard totals from ball-by-ball data
          </span>
        </div>
      </div>

      {activeChips.length > 0 && !isWarningStatus && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {activeChips.map((chip) => (
            <span
              key={chip}
              className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-800 dark:border-cyan-500/30 dark:bg-slate-950/90 dark:text-cyan-300"
            >
              {chip}
            </span>
          ))}
        </div>
      )}

      <p className="mt-3.5 text-sm leading-relaxed text-slate-700 sm:text-[15px] dark:text-slate-200">
        {response.brief}
      </p>
    </section>
  );
}
