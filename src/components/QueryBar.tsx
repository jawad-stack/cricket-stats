"use client";

import React from "react";
import { Search, Sparkles, Loader2 } from "lucide-react";

const TACTICAL_CHIPS = [
  "How does Babar Azam perform against left-arm pace?",
  "Babar Azam vs Shaheen Shah Afridi in T20s",
  "Shaheen Shah Afridi economy and wickets in the death overs",
  "How does Fakhar Zaman score against spin in the powerplay?",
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
    <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl backdrop-blur">
      <form onSubmit={handleFormSubmit} className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Ask a tactical cricket question (e.g., Babar vs left-arm pace in powerplay)..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950/90 py-3.5 pl-12 pr-4 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            disabled={isLoading}
          />
        </div>
        <button
          type="submit"
          disabled={isLoading || !query.trim()}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Analyzing
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Run Query
            </>
          )}
        </button>
      </form>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs font-medium uppercase tracking-wider text-slate-500">
          Tactical Presets:
        </span>
        {TACTICAL_CHIPS.map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={isLoading}
            onClick={() => {
              onQueryChange(chip);
              onSubmit(chip);
            }}
            className="rounded-full border border-slate-700/80 bg-slate-800/70 px-3 py-1.5 text-xs text-slate-300 transition hover:border-emerald-500/60 hover:bg-slate-800 hover:text-emerald-300 disabled:opacity-50"
          >
            {chip}
          </button>
        ))}
      </div>
    </section>
  );
}
