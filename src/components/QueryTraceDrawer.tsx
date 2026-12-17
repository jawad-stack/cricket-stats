"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronRight, SlidersHorizontal, Copy, Check, BookOpenCheck } from "lucide-react";
import type { QueryTrace } from "@/types/cricket";

interface QueryTraceDrawerProps {
  queryTrace: QueryTrace;
}

const ANALYSIS_TYPE_LABELS: Record<string, string> = {
  get_batter_tactical_profile: "Batting Breakdown",
  get_bowler_tactical_profile: "Bowling Breakdown",
  get_matchup_stats: "Head-to-Head Matchup",
  get_tactical_leaderboard: "League Leaderboard",
  none: "Topic Check",
};

export function QueryTraceDrawer({ queryTrace }: QueryTraceDrawerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const filterRows: Array<{ label: string; value: string }> = [];
  const e = queryTrace.resolvedEntities;
  if (e.competition) filterRows.push({ label: "League", value: e.competition });
  if (e.batter) filterRows.push({ label: "Batter", value: e.batter });
  if (e.bowler) filterRows.push({ label: "Bowler", value: e.bowler });
  if (e.bowlerArm) filterRows.push({ label: "Bowling Arm", value: `${e.bowlerArm}-arm` });
  if (e.bowlerStyle) filterRows.push({ label: "Bowling Style", value: e.bowlerStyle });
  if (e.phase) filterRows.push({ label: "Match Phase", value: e.phase });
  if (e.format) filterRows.push({ label: "Format", value: e.format });
  if (e.venue) filterRows.push({ label: "Venue", value: e.venue });
  if (e.dateFrom || e.dateTo) {
    filterRows.push({
      label: "Date Range",
      value: `${e.dateFrom ?? "Start"} to ${e.dateTo ?? "Latest"}`,
    });
  }
  if (e.minMatches) filterRows.push({ label: "Minimum Matches", value: `${e.minMatches}+` });
  if (e.minBalls) filterRows.push({ label: "Minimum Balls", value: `${e.minBalls}+` });

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(
          {
            analysisType: ANALYSIS_TYPE_LABELS[queryTrace.toolName] ?? queryTrace.toolName,
            filtersApplied: queryTrace.matchFilter,
            stats: queryTrace.rawMetrics,
          },
          null,
          2
        )
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white/95 shadow-xs dark:border-slate-800 dark:bg-slate-900/75">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex w-full items-center justify-between rounded-2xl px-5 py-3.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
      >
        <div className="flex items-center gap-2.5">
          {isOpen ? (
            <ChevronDown className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <ChevronRight className="h-4 w-4 text-slate-400" />
          )}
          <SlidersHorizontal className="h-4 w-4 text-sky-600 dark:text-cyan-400" />
          <span className="text-xs font-semibold tracking-wide text-slate-800 dark:text-slate-200">
            Filters Applied &amp; Cricket Scoring Rules
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-sky-700 dark:bg-slate-950 dark:text-cyan-300">
            {ANALYSIS_TYPE_LABELS[queryTrace.toolName] ?? "Analysis"}
          </span>
          <span className="tabular-nums">
            {queryTrace.latencyMs >= 1000
              ? `${(queryTrace.latencyMs / 1000).toFixed(2)}s`
              : `${queryTrace.latencyMs}ms`}
          </span>
        </div>
      </button>

      {isOpen && (
        <div className="space-y-4 border-t border-slate-200 p-5 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Every statistic above is computed directly from official ball-by-ball scorecards using the filters below.
            </p>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-white"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Copied Summary
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Stats Report
                </>
              )}
            </button>
          </div>

          {filterRows.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
              {filterRows.map((row) => (
                <div
                  key={row.label}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/70"
                >
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {row.label}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold capitalize text-slate-900 dark:text-slate-100">
                    {row.value}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3.5 dark:border-emerald-500/20 dark:bg-emerald-950/15">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <BookOpenCheck className="h-4 w-4" />
              Official Cricket Scoring Rules Applied
            </div>
            <ul className="mt-2 grid grid-cols-1 gap-1.5 text-xs text-slate-600 sm:grid-cols-3 dark:text-slate-300">
              <li>• <strong>Wides:</strong> Excluded from batter balls faced &amp; bowler overs.</li>
              <li>• <strong>No-Balls:</strong> Counted as balls faced by batter, excluded from bowler overs.</li>
              <li>• <strong>Run-Outs:</strong> Counted as batter dismissals, never credited as bowler wickets.</li>
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
