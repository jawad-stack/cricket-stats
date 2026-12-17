"use client";

import React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import type { AggregationResult } from "@/types/cricket";

interface StatsDashboardProps {
  data: AggregationResult;
}

const PHASE_LABELS: Record<string, string> = {
  powerplay: "Powerplay",
  middle: "Middle Overs",
  death: "Death Overs",
};

export function StatsDashboard({ data }: StatsDashboardProps) {
  const { summary, phaseBreakdown, mode, leaderboard, leaderboardMeta } = data;
  const isLeaderboard = mode === "leaderboard" && Array.isArray(leaderboard) && leaderboard.length > 0;
  const isBowler =
    mode === "bowler_profile" || (isLeaderboard && leaderboardMeta?.role === "bowler");

  const kpis = isBowler
    ? [
        {
          label: "Wickets",
          value: String(summary.bowlerWickets),
          sub: `Avg: ${summary.bowlingAverage !== null ? summary.bowlingAverage.toFixed(2) : "N/A"} • Run-outs excluded`,
          accent: "text-emerald-400",
        },
        {
          label: "Economy Rate",
          value: summary.bowlingEconomy.toFixed(2),
          sub: `${summary.overs} overs (${summary.legalBowlerBalls} legal balls)`,
          accent: "text-cyan-400",
        },
        {
          label: "Runs Conceded",
          value: String(summary.runs),
          sub: `${summary.wides}W • ${summary.noballs}NB`,
          accent: "text-slate-100",
        },
        {
          label: "Bowling SR",
          value:
            summary.bowlingStrikeRate !== null
              ? summary.bowlingStrikeRate.toFixed(1)
              : "N/A",
          sub: `Balls per bowler wicket`,
          accent: "text-amber-400",
        },
        {
          label: "Dot Ball %",
          value: `${summary.dotBallPct.toFixed(1)}%`,
          sub: `${summary.dotBalls} dot balls`,
          accent: "text-violet-400",
        },
      ]
    : [
        {
          label: "Runs Scored",
          value: String(summary.runs),
          sub: `${summary.fours}×4s • ${summary.sixes}×6s`,
          accent: "text-emerald-400",
        },
        {
          label: "Balls Faced",
          value: String(summary.ballsFaced),
          sub: `Wides excluded (${summary.wides}W, ${summary.noballs}NB)`,
          accent: "text-slate-100",
        },
        {
          label: "Strike Rate",
          value: summary.battingStrikeRate.toFixed(2),
          sub: `Boundary %: ${summary.boundaryPct.toFixed(1)}%`,
          accent: "text-cyan-400",
        },
        {
          label: "Average",
          value:
            summary.battingAverage !== null
              ? summary.battingAverage.toFixed(2)
              : "Not Out",
          sub: `${summary.dismissals} dismissal${summary.dismissals === 1 ? "" : "s"}`,
          accent: "text-amber-400",
        },
        {
          label: "Dot Ball %",
          value: `${summary.dotBallPct.toFixed(1)}%`,
          sub: `${summary.dotBalls} dot balls`,
          accent: "text-violet-400",
        },
      ];

  const chartData = isLeaderboard
    ? leaderboard.map((row) => ({
        label: row.player,
        primary:
          leaderboardMeta?.metric === "average"
            ? row.average ?? 0
            : leaderboardMeta?.metric === "strike_rate"
            ? row.strikeRate
            : leaderboardMeta?.metric === "economy"
            ? row.economy
            : leaderboardMeta?.metric === "wickets"
            ? row.dismissals
            : leaderboardMeta?.metric === "dot_ball_pct"
            ? row.dotBallPct
            : leaderboardMeta?.metric === "sixes"
            ? row.sixes
            : leaderboardMeta?.metric === "fours"
            ? row.fours
            : row.runs,
        secondary: isBowler ? row.economy : row.strikeRate,
      }))
    : phaseBreakdown.map((row) => ({
        phase: PHASE_LABELS[row.phase] ?? row.phase,
        runs: row.runs,
        balls: row.balls,
        rate: isBowler ? row.economy : row.strikeRate,
        dismissals: row.dismissals,
      }));

  const metricLabel = (leaderboardMeta?.metric ?? "runs").replace(/_/g, " ");

  return (
    <section className="space-y-4">
      {isLeaderboard && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-950/15 px-4 py-2.5 text-xs text-emerald-300">
          <span>
            Showing #1 ranked {leaderboardMeta?.role ?? "player"} KPIs:{" "}
            <strong className="text-white">{leaderboard[0].player}</strong> (
            {leaderboard[0].matches} matches)
          </span>
          <span className="font-mono text-slate-400">
            Top {leaderboard.length} by {metricLabel}
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-sm"
          >
            <p className="text-xs font-medium tracking-wider text-slate-400">
              {kpi.label}
            </p>
            <p
              className={`mt-2 font-mono text-2xl font-bold tabular-nums ${kpi.accent}`}
            >
              {kpi.value}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {isLeaderboard && (
        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-5 py-3.5">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Ranked Leaderboard ({leaderboardMeta?.role === "bowler" ? "Bowlers" : "Batters"} by {metricLabel})
              </h3>
              <p className="text-xs text-slate-400">
                Computed directly in PostgreSQL with zero-division guards
              </p>
            </div>
            <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono text-xs text-cyan-300">
              {leaderboard.length} qualifying players
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-950/60 text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 font-medium">#</th>
                  <th className="px-4 py-2.5 font-medium">Player</th>
                  <th className="px-4 py-2.5 text-right font-medium">Matches</th>
                  <th className="px-4 py-2.5 text-right font-medium">
                    {isBowler ? "Wickets" : "Runs"}
                  </th>
                  <th className="px-4 py-2.5 text-right font-medium">
                    {isBowler ? "Overs" : "Balls"}
                  </th>
                  <th className="px-4 py-2.5 text-right font-medium">Avg</th>
                  <th className="px-4 py-2.5 text-right font-medium">
                    {isBowler ? "Econ" : "SR"}
                  </th>
                  <th className="px-4 py-2.5 text-right font-medium">4s / 6s</th>
                  <th className="px-4 py-2.5 text-right font-medium">Dot %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                {leaderboard.map((row) => (
                  <tr
                    key={row.player}
                    className={
                      row.rank === 1
                        ? "bg-emerald-950/20 text-slate-100"
                        : "text-slate-300 hover:bg-slate-800/30"
                    }
                  >
                    <td className="px-4 py-2.5 text-emerald-400">#{row.rank}</td>
                    <td className="px-4 py-2.5 font-sans font-medium text-white">
                      {row.player}
                    </td>
                    <td className="px-4 py-2.5 text-right">{row.matches}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-emerald-300">
                      {isBowler ? row.dismissals : row.runs}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-400">
                      {isBowler ? row.overs : row.balls}
                    </td>
                    <td className="px-4 py-2.5 text-right text-amber-300">
                      {row.average !== null ? row.average.toFixed(2) : "N/A"}
                    </td>
                    <td className="px-4 py-2.5 text-right text-cyan-300">
                      {isBowler ? row.economy.toFixed(2) : row.strikeRate.toFixed(2)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-400">
                      {row.fours} / {row.sixes}
                    </td>
                    <td className="px-4 py-2.5 text-right text-violet-300">
                      {row.dotBallPct.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              {isLeaderboard
                ? `Leaderboard Comparison (${metricLabel} vs ${isBowler ? "Economy" : "Strike Rate"})`
                : `Phase Breakdown (${isBowler ? "Runs Conceded vs Economy" : "Runs Scored vs Strike Rate"})`}
            </h3>
            <p className="text-xs text-slate-400">
              Aggregated directly from PostgreSQL delivery records
            </p>
          </div>
          <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono text-xs text-slate-300">
            {summary.totalDeliveries} deliveries matched
          </span>
        </div>

        {chartData.length > 0 ? (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey={isLeaderboard ? "label" : "phase"}
                  stroke="#94a3b8"
                  tick={{ fill: "#cbd5e1", fontSize: 11 }}
                />
                <YAxis
                  yAxisId="left"
                  stroke="#94a3b8"
                  tick={{ fill: "#94a3b8", fontSize: 12 }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  stroke="#22d3ee"
                  tick={{ fill: "#22d3ee", fontSize: 12 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#020617",
                    borderColor: "#334155",
                    borderRadius: "0.75rem",
                    color: "#f8fafc",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px", color: "#cbd5e1" }} />
                <Bar
                  yAxisId="left"
                  dataKey={isLeaderboard ? "primary" : "runs"}
                  name={
                    isLeaderboard
                      ? metricLabel
                      : isBowler
                      ? "Runs Conceded"
                      : "Runs"
                  }
                  fill="#10b981"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  yAxisId="right"
                  dataKey={isLeaderboard ? "secondary" : "rate"}
                  name={isBowler ? "Economy Rate" : "Strike Rate"}
                  fill="#06b6d4"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-800 text-xs text-slate-500">
            No phase-level deliveries available for this filter.
          </div>
        )}
      </div>
    </section>
  );
}
