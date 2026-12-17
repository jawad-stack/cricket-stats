"use client";

import React from "react";
import { Search, Sparkles, Loader2, X, Flame } from "lucide-react";

const POPULAR_QUESTIONS: Array<{ league: "IPL" | "PSL"; text: string }> = [
  { league: "IPL", text: "Best batter overall in IPL min 20 matches" },
  { league: "IPL", text: "Virat Kohli vs Jasprit Bumrah in IPL" },
  { league: "IPL", text: "How does Rohit Sharma perform against left-arm pace in IPL?" },
  { league: "PSL", text: "Best average of batter in overall PSL who played at least 20 matches" },
  { league: "PSL", text: "How does Babar Azam play against Shaheen Shah Afridi in last 3 years?" },
  { league: "IPL", text: "Top 5 bowlers with lowest economy in death overs in IPL min 120 balls" },
];

interface QueryBarProps {
  query: string;
  onQueryChange: (value: string) => void;
  onSubmit: (queryToRun?: string) => void;
  isLoading: boolean;
}

export function QueryBar({
  query,
  onQueryChange,
  onSubmit,
  isLoading,
}: QueryBarProps) {
  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || isLoading) return;
    onSubmit();
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white/95 p-5 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/85 dark:shadow-xl">
      <form onSubmit={handleFormSubmit} className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Ask about any IPL or PSL player, head-to-head battle, phase, or leaderboard..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50 py-3.5 pl-12 pr-10 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950/90 dark:text-slate-100 dark:placeholder-slate-500 dark:focus:bg-slate-950"
            disabled={isLoading}
          />
          {query && !isLoading && (
            <button
              type="button"
              onClick={() => onQueryChange("")}
              aria-label="Clear question"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={isLoading || !query.trim()}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Get Insights
            </>
          )}
        </button>
      </form>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="mr-1 inline-flex items-center gap-1 text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
          <Flame className="h-3.5 w-3.5 text-amber-500" />
          Try asking:
        </span>
        {POPULAR_QUESTIONS.map((item) => (
          <button
            key={item.text}
            type="button"
            disabled={isLoading}
            onClick={() => {
              onQueryChange(item.text);
              onSubmit(item.text);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 transition hover:border-emerald-500/60 hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-50 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-emerald-500/60 dark:hover:bg-slate-800 dark:hover:text-emerald-300"
          >
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                item.league === "IPL"
                  ? "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300"
                  : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
              }`}
            >
              {item.league}
            </span>
            <span>{item.text}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
