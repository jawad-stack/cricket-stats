"use client";

import React from "react";
import {
  Award,
  BarChart3,
  Flame,
  Layers,
  Shield,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Zap,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useTheme } from "@/components/ThemeProvider";
import type {
  AggregationResult,
  LeaderboardEntry,
  PhaseBreakdownRow,
} from "@/types/cricket";

interface StatsDashboardProps {
  aggregation: AggregationResult;
}

const PHASE_LABELS: Record<
  PhaseBreakdownRow["phase"],
  { name: string; overs: string; color: string }
> = {
  powerplay: { name: "Powerplay", overs: "Overs 1–6", color: "#10b981" },
  middle: { name: "Middle Overs", overs: "Overs 7–15", color: "#3b82f6" },
  death: { name: "Death Overs", overs: "Overs 16–20", color: "#f59e0b" },
};

function formatNum(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return value.toFixed(digits);
}

function formatInt(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "0";
  }
  return value.toLocaleString();
}

export function StatsDashboard({ aggregation }: StatsDashboardProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const { summary, phaseBreakdown, leaderboard, leaderboardMeta } = aggregation;
  const hasLeaderboard = Boolean(leaderboard && leaderboard.length > 0);
  const isBowlingFocus =
    leaderboardMeta?.role === "bowler" ||
    aggregation.mode.includes("bowler") ||
    (Boolean(aggregation.subject.bowler) && !aggregation.subject.batter);

  const metricLabelMap: Record<string, string> = {
    runs: "Runs",
    strike_rate: "Strike Rate",
    average: "Average",
    economy: "Economy Rate",
    wickets: "Wickets",
    dot_ball_pct: "Dot Ball %",
    boundary_pct: "Boundary %",
    fours: "Fours",
    sixes: "Sixes",
  };

  // Theme-aware chart styling
  const gridStroke = isDark ? "#1e293b" : "#e2e8f0";
  const tickFill = isDark ? "#94a3b8" : "#475569";
  const tooltipStyle: React.CSSProperties = {
    backgroundColor: isDark ? "#0f172a" : "#ffffff",
    borderColor: isDark ? "#334155" : "#cbd5e1",
    borderRadius: "0.75rem",
    color: isDark ? "#f8fafc" : "#0f172a",
    fontSize: "12px",
    boxShadow: isDark
      ? "0 10px 25px -5px rgba(0, 0, 0, 0.5)"
      : "0 10px 25px -5px rgba(15, 23, 42, 0.12)",
  };

  // Scoring mix breakdown (runs from 4s, 6s, and running/extras vs balls dot/scoring)
  const boundaryRuns4 = summary.fours * 4;
  const boundaryRuns6 = summary.sixes * 6;
  const totalBoundaryRuns = boundaryRuns4 + boundaryRuns6;
  const otherRuns = Math.max(0, summary.runs - totalBoundaryRuns);
  const totalRunsSafe = Math.max(1, summary.runs);

  const foursRunShare = Math.round((boundaryRuns4 / totalRunsSafe) * 100);
  const sixesRunShare = Math.round((boundaryRuns6 / totalRunsSafe) * 100);
  const runningRunShare = Math.max(0, 100 - foursRunShare - sixesRunShare);

  const phaseChartData = (phaseBreakdown ?? []).map((row) => ({
    phase: PHASE_LABELS[row.phase].name,
    overs: PHASE_LABELS[row.phase].overs,
    runs: row.runs,
    balls: row.balls,
    dismissals: row.dismissals,
    strikeRate: row.strikeRate ?? 0,
    economy: row.economy ?? 0,
    dotBallPct: row.dotBallPct ?? 0,
    fours: row.fours,
    sixes: row.sixes,
    fill: PHASE_LABELS[row.phase].color,
  }));

  const leaderboardChartData = (leaderboard ?? []).slice(0, 10).map((entry) => ({
    name:
      entry.player.length > 16 ? `${entry.player.slice(0, 15)}…` : entry.player,
    fullName: entry.player,
    runs: entry.runs,
    strikeRate: entry.strikeRate ?? 0,
    average: entry.average ?? 0,
    economy: entry.economy ?? 0,
    wickets: entry.dismissals,
  }));

  const kpiCards = isBowlingFocus
    ? [
        {
          label: "Wickets Taken",
          value: formatInt(summary.bowlerWickets),
          sub: `${formatInt(summary.dismissals)} total outs • ${summary.overs} overs`,
          icon: Trophy,
          accent: "text-emerald-600 dark:text-emerald-400",
          bg: "bg-emerald-500/10 border-emerald-500/20",
        },
        {
          label: "Economy Rate",
          value: formatNum(summary.bowlingEconomy, 2),
          sub: `${formatInt(summary.runs)} runs conceded`,
          icon: Shield,
          accent: "text-sky-600 dark:text-sky-400",
          bg: "bg-sky-500/10 border-sky-500/20",
        },
        {
          label: "Bowling Strike Rate",
          value: formatNum(summary.bowlingStrikeRate, 1),
          sub: "Legal balls per wicket",
          icon: Zap,
          accent: "text-amber-600 dark:text-amber-400",
          bg: "bg-amber-500/10 border-amber-500/20",
        },
        {
          label: "Bowling Average",
          value: formatNum(summary.bowlingAverage, 2),
          sub: "Runs conceded per wicket",
          icon: Target,
          accent: "text-violet-600 dark:text-violet-400",
          bg: "bg-violet-500/10 border-violet-500/20",
        },
        {
          label: "Dot Ball %",
          value: `${formatNum(summary.dotBallPct, 1)}%`,
          sub: `${formatInt(summary.dotBalls)} dot balls bowled`,
          icon: Flame,
          accent: "text-rose-600 dark:text-rose-400",
          bg: "bg-rose-500/10 border-rose-500/20",
        },
        {
          label: "Boundaries & Extras",
          value: `${formatInt(summary.fours)}×4 • ${formatInt(summary.sixes)}×6`,
          sub: `${formatInt(summary.wides)}W • ${formatInt(summary.noballs)}NB • ${formatNum(summary.boundaryPct, 1)}% bdry`,
          icon: Layers,
          accent: "text-teal-600 dark:text-teal-400",
          bg: "bg-teal-500/10 border-teal-500/20",
        },
      ]
    : [
        {
          label: "Total Runs",
          value: formatInt(summary.runs),
          sub: `Off ${formatInt(summary.ballsFaced)} balls (${summary.overs} overs)`,
          icon: TrendingUp,
          accent: "text-emerald-600 dark:text-emerald-400",
          bg: "bg-emerald-500/10 border-emerald-500/20",
        },
        {
          label: "Strike Rate",
          value: formatNum(summary.battingStrikeRate, 1),
          sub: "Runs scored per 100 balls",
          icon: Zap,
          accent: "text-amber-600 dark:text-amber-400",
          bg: "bg-amber-500/10 border-amber-500/20",
        },
        {
          label: "Batting Average",
          value: formatNum(summary.battingAverage, 2),
          sub: `${formatInt(summary.dismissals)} dismissals recorded`,
          icon: Target,
          accent: "text-sky-600 dark:text-sky-400",
          bg: "bg-sky-500/10 border-sky-500/20",
        },
        {
          label: "Boundary Hit Rate",
          value: `${formatNum(summary.boundaryPct, 1)}%`,
          sub: `${formatInt(summary.fours)} fours • ${formatInt(summary.sixes)} sixes`,
          icon: Sparkles,
          accent: "text-violet-600 dark:text-violet-400",
          bg: "bg-violet-500/10 border-violet-500/20",
        },
        {
          label: "Dot Ball %",
          value: `${formatNum(summary.dotBallPct, 1)}%`,
          sub: `${formatInt(summary.dotBalls)} scoreless deliveries`,
          icon: Shield,
          accent: "text-rose-600 dark:text-rose-400",
          bg: "bg-rose-500/10 border-rose-500/20",
        },
        {
          label: "Bowling & Extras Context",
          value: `${formatInt(summary.bowlerWickets)} wkts`,
          sub: `Econ ${formatNum(summary.bowlingEconomy, 2)} • ${formatInt(summary.wides)}W / ${formatInt(summary.noballs)}NB`,
          icon: Layers,
          accent: "text-teal-600 dark:text-teal-400",
          bg: "bg-teal-500/10 border-teal-500/20",
        },
      ];

  return (
    <div className="space-y-6">
      {/* 1. Primary 6-card KPI Summary */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm transition-all hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/80 dark:hover:border-slate-700"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {card.label}
                  </p>
                  <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                    {card.value}
                  </p>
                </div>
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${card.bg}`}
                >
                  <Icon className={`h-4 w-4 ${card.accent}`} />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {card.sub}
              </p>
            </div>
          );
        })}
      </section>

      {/* 2. Scoring Mix & Ball Breakdown Strip */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Run Composition & Delivery Breakdown
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              How runs were scored across{" "}
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {formatInt(summary.totalDeliveries)} total balls
              </span>{" "}
              ({formatInt(summary.ballsFaced)} batter balls •{" "}
              {formatInt(summary.legalBowlerBalls)} legal bowler balls)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              4s: {formatInt(boundaryRuns4)} runs ({foursRunShare}%)
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              6s: {formatInt(boundaryRuns6)} runs ({sixesRunShare}%)
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
              Singles/Running/Other: {formatInt(otherRuns)} runs ({runningRunShare}%)
            </span>
          </div>
        </div>

        <div className="mt-3.5 flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          {foursRunShare > 0 && (
            <div
              className="bg-emerald-500 transition-all"
              style={{ width: `${foursRunShare}%` }}
              title={`Fours: ${boundaryRuns4} runs (${foursRunShare}%)`}
            />
          )}
          {sixesRunShare > 0 && (
            <div
              className="bg-amber-500 transition-all"
              style={{ width: `${sixesRunShare}%` }}
              title={`Sixes: ${boundaryRuns6} runs (${sixesRunShare}%)`}
            />
          )}
          {runningRunShare > 0 && (
            <div
              className="bg-sky-500 transition-all"
              style={{ width: `${runningRunShare}%` }}
              title={`Running / Other: ${otherRuns} runs (${runningRunShare}%)`}
            />
          )}
        </div>
      </section>

      {/* 3. Leaderboard Section (when ranking / qualification query is active) */}
      {hasLeaderboard && leaderboard && (
        <section className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <Award className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Top Ranked Players ({leaderboard.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {leaderboardMeta
                    ? `${
                        leaderboardMeta.minMatches
                          ? `Min ${leaderboardMeta.minMatches} matches`
                          : ""
                      }${
                        leaderboardMeta.minMatches && leaderboardMeta.minBalls
                          ? " • "
                          : ""
                      }${
                        leaderboardMeta.minBalls
                          ? `Min ${leaderboardMeta.minBalls} balls`
                          : ""
                      }${
                        leaderboardMeta.minMatches || leaderboardMeta.minBalls
                          ? " • "
                          : ""
                      }Sorted by ${
                        metricLabelMap[leaderboardMeta.metric] ??
                        leaderboardMeta.metric
                      }`
                    : "Ranked strictly from verified ball-by-ball totals"}
                </p>
              </div>
            </div>
          </div>

          {/* Comparison Bar Chart */}
          {leaderboardChartData.length > 1 && (
            <div className="h-64 w-full rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800/80 dark:bg-slate-950/50">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={leaderboardChartData}
                  margin={{ top: 10, right: 16, left: 0, bottom: 10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: tickFill, fontSize: 11 }}
                    axisLine={{ stroke: gridStroke }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: tickFill, fontSize: 11 }}
                    axisLine={{ stroke: gridStroke }}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  {isBowlingFocus ? (
                    <>
                      <Bar
                        dataKey="wickets"
                        name="Wickets"
                        fill="#10b981"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="economy"
                        name="Economy"
                        fill="#3b82f6"
                        radius={[6, 6, 0, 0]}
                      />
                    </>
                  ) : (
                    <>
                      <Bar
                        dataKey="strikeRate"
                        name="Strike Rate"
                        fill="#10b981"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="average"
                        name="Average"
                        fill="#f59e0b"
                        radius={[6, 6, 0, 0]}
                      />
                    </>
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Full Detailed Leaderboard Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[740px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="px-3.5 py-2.5 font-semibold">Rank</th>
                  <th className="px-3.5 py-2.5 font-semibold">Player</th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">
                    Matches
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">
                    Runs
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">
                    Balls
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">
                    Outs / Wkts
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">
                    Avg
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">
                    SR
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">
                    Econ
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">
                    4s / 6s
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">
                    Dot %
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {leaderboard.map((entry: LeaderboardEntry) => {
                  const medal =
                    entry.rank === 1
                      ? "bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/30"
                      : entry.rank === 2
                        ? "bg-slate-300/40 text-slate-700 dark:bg-slate-700/60 dark:text-slate-200 border-slate-400/30"
                        : entry.rank === 3
                          ? "bg-orange-500/20 text-orange-700 dark:text-orange-300 border-orange-500/30"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border-slate-200 dark:border-slate-700";
                  return (
                    <tr
                      key={`${entry.rank}-${entry.player}`}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-3.5 py-2.5">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-bold ${medal}`}
                        >
                          {entry.rank}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-slate-100">
                        {entry.player}
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-slate-600 dark:text-slate-300">
                        {formatInt(entry.matches)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-semibold text-slate-900 dark:text-slate-100">
                        {formatInt(entry.runs)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-slate-600 dark:text-slate-300">
                        {formatInt(entry.balls)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-slate-600 dark:text-slate-300">
                        {formatInt(entry.dismissals)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-medium text-sky-600 dark:text-sky-400">
                        {formatNum(entry.average, 2)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-medium text-emerald-600 dark:text-emerald-400">
                        {formatNum(entry.strikeRate, 1)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-slate-600 dark:text-slate-300">
                        {formatNum(entry.economy, 2)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-slate-600 dark:text-slate-300">
                        {formatInt(entry.fours)} / {formatInt(entry.sixes)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-slate-600 dark:text-slate-300">
                        {formatNum(entry.dotBallPct, 1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 4. Phase-by-Phase Tactical Chart + Full Table */}
      {phaseChartData.length > 0 && (
        <section className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <BarChart3 className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Match Phase Breakdown
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Performance splits across Powerplay (1–6), Middle Overs
                  (7–15), and Death Overs (16–20)
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Scoring Tempo / Economy Chart */}
            <div className="h-64 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800/80 dark:bg-slate-950/50">
              <p className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                {isBowlingFocus
                  ? "Economy Rate & Dot Ball % by Phase"
                  : "Strike Rate & Dot Ball % by Phase"}
              </p>
              <ResponsiveContainer width="100%" height="90%">
                <BarChart
                  data={phaseChartData}
                  margin={{ top: 8, right: 12, left: -8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis
                    dataKey="phase"
                    tick={{ fill: tickFill, fontSize: 11 }}
                    axisLine={{ stroke: gridStroke }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: tickFill, fontSize: 11 }}
                    axisLine={{ stroke: gridStroke }}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar
                    dataKey={isBowlingFocus ? "economy" : "strikeRate"}
                    name={isBowlingFocus ? "Economy" : "Strike Rate"}
                    radius={[6, 6, 0, 0]}
                  >
                    {phaseChartData.map((entry) => (
                      <Cell key={entry.phase} fill={entry.fill} />
                    ))}
                  </Bar>
                  <Bar
                    dataKey="dotBallPct"
                    name="Dot Ball %"
                    fill="#64748b"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Runs Volume Chart */}
            <div className="h-64 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800/80 dark:bg-slate-950/50">
              <p className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                Runs & Balls Volume by Phase
              </p>
              <ResponsiveContainer width="100%" height="90%">
                <BarChart
                  data={phaseChartData}
                  margin={{ top: 8, right: 12, left: -8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis
                    dataKey="phase"
                    tick={{ fill: tickFill, fontSize: 11 }}
                    axisLine={{ stroke: gridStroke }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: tickFill, fontSize: 11 }}
                    axisLine={{ stroke: gridStroke }}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar
                    dataKey="runs"
                    name="Runs"
                    fill="#10b981"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="balls"
                    name="Balls"
                    fill="#3b82f6"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Full Phase Breakdown Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="px-3.5 py-2.5 font-semibold">Phase</th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">
                    Runs
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">
                    Balls
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">
                    Dismissals
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">
                    Average
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">
                    Strike Rate
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">
                    Economy
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">
                    4s / 6s
                  </th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">
                    Dot Ball %
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {phaseBreakdown.map((row) => {
                  const meta = PHASE_LABELS[row.phase];
                  return (
                    <tr
                      key={row.phase}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-3.5 py-2.5">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: meta.color }}
                          />
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {meta.name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {meta.overs}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-semibold text-slate-900 dark:text-slate-100">
                        {formatInt(row.runs)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-slate-600 dark:text-slate-300">
                        {formatInt(row.balls)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-slate-600 dark:text-slate-300">
                        {formatInt(row.dismissals)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-sky-600 dark:text-sky-400 font-medium">
                        {formatNum(row.average, 2)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-emerald-600 dark:text-emerald-400 font-medium">
                        {formatNum(row.strikeRate, 1)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-slate-600 dark:text-slate-300">
                        {formatNum(row.economy, 2)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-slate-600 dark:text-slate-300">
                        {formatInt(row.fours)} / {formatInt(row.sixes)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-slate-600 dark:text-slate-300">
                        {formatNum(row.dotBallPct, 1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
