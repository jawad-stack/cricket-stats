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
    <section className="rounded-xl border border-stone-300 bg-white shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex min-h-11 w-full flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-left transition hover:bg-[#FAF8F4] sm:px-5 dark:hover:bg-[#0D1210]"
      >
        <div className="flex items-center gap-2.5">
          {isOpen ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-[#0F4C3A] dark:text-emerald-400" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
          )}
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#0F4C3A] dark:text-emerald-400" aria-hidden="true" />
          <span className="text-xs font-semibold tracking-wide text-stone-800 dark:text-stone-200">
            Filters Applied &amp; Cricket Scoring Rules
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-400">
          <span className="rounded-md border border-stone-200 bg-[#FAF8F4] px-2.5 py-0.5 font-medium text-[#0F4C3A] dark:border-stone-700 dark:bg-[#0D1210] dark:text-emerald-300">
            {ANALYSIS_TYPE_LABELS[queryTrace.toolName] ?? "Analysis"}
          </span>
          <span className="font-mono-num">
            {queryTrace.latencyMs >= 1000
              ? `${(queryTrace.latencyMs / 1000).toFixed(2)}s`
              : `${queryTrace.latencyMs}ms`}
          </span>
        </div>
      </button>

      {isOpen && (
        <div className="space-y-4 border-t border-stone-200 p-4 sm:p-5 dark:border-stone-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-stone-600 dark:text-stone-400">
              Every statistic above is computed directly from Cricsheet ball-by-ball data using the filters below.
            </p>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-stone-300 bg-[#FAF8F4] px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-200 dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-300 dark:hover:border-stone-600 dark:hover:text-white"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#0F4C3A] dark:text-emerald-400" aria-hidden="true" />
                  Copied Summary
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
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
                  className="rounded-lg border border-stone-200 bg-[#FAF8F4] px-3 py-2 dark:border-stone-800 dark:bg-[#0D1210]"
                >
                  <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    {row.label}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold capitalize text-stone-900 dark:text-stone-100">
                    {row.value}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-lg border border-[#0F4C3A]/25 bg-[#0F4C3A]/5 p-3.5 dark:border-emerald-500/25 dark:bg-emerald-950/20">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F4C3A] dark:text-emerald-300">
              <BookOpenCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              Standard T20 Scoring Rules Applied
            </div>
            <ul className="mt-2 grid grid-cols-1 gap-1.5 text-xs text-stone-700 sm:grid-cols-3 dark:text-stone-300">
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
