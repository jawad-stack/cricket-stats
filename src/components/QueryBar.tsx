"use client";

import React, { useState } from "react";
import { Search, Sparkles, Loader2, X, Flame } from "lucide-react";

export const POPULAR_QUESTIONS: Array<{ league: "IPL" | "PSL"; text: string }> = [
  { league: "IPL", text: "Best batter overall in IPL min 20 matches" },
  { league: "IPL", text: "Virat Kohli vs Jasprit Bumrah in IPL" },
  {
    league: "IPL",
    text: "How does Rohit Sharma perform against left-arm pace in IPL?",
  },
  {
    league: "PSL",
    text: "Best average of batter in overall PSL who played at least 20 matches",
  },
  {
    league: "PSL",
    text: "How does Babar Azam play against Shaheen Shah Afridi in last 3 years?",
  },
  {
    league: "IPL",
    text: "Top 5 bowlers with lowest economy in death overs in IPL min 120 balls",
  },
];

interface QueryBarProps {
  query: string;
  onQueryChange: (value: string) => void;
  onSubmit: (queryToRun: string) => void | Promise<void>;
  isLoading: boolean;
  externalError?: string | null;
}

export function QueryBar({
  query,
  onQueryChange,
  onSubmit,
  isLoading,
  externalError,
}: QueryBarProps) {
  const [validationError, setValidationError] = useState<string>("");

  function submitText(text: string) {
    const trimmed = text.trim();
    if (trimmed.length < 3) {
      setValidationError("Type a question of at least 3 characters.");
      return;
    }
    setValidationError("");
    onQueryChange(trimmed);
    void onSubmit(trimmed);
  }

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    submitText(query);
  };

  const activeError = validationError || externalError || "";

  return (
    <section
      aria-labelledby="ask-heading"
      className="rounded-2xl border border-slate-200 bg-white/95 p-5 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/85 dark:shadow-xl"
    >
      <form
        onSubmit={handleFormSubmit}
        role="search"
        className="flex flex-col gap-3 sm:flex-row"
      >
        <div className="relative flex-1">
          <label htmlFor="ask-input" className="sr-only">
            Your cricket question
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400 dark:text-slate-500"
          />
          <input
            id="ask-input"
            name="q"
            type="search"
            value={query}
            maxLength={300}
            onChange={(e) => {
              onQueryChange(e.target.value);
              if (validationError && e.target.value.trim().length >= 3) {
                setValidationError("");
              }
            }}
            placeholder="Ask about any IPL or PSL player, head-to-head battle, phase, or leaderboard..."
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-slate-50 py-3 pl-12 pr-12 text-base text-slate-900 placeholder-slate-400 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950/90 dark:text-slate-100 dark:placeholder-slate-500 dark:focus:bg-slate-950"
            aria-describedby={activeError ? "ask-error" : undefined}
            disabled={isLoading}
          />
          {query && !isLoading && (
            <button
              type="button"
              onClick={() => {
                onQueryChange("");
                setValidationError("");
              }}
              aria-label="Clear question"
              className="absolute right-1.5 top-1/2 flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Calculating…
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Get Insights
            </>
          )}
        </button>
      </form>

      {activeError && (
        <p
          id="ask-error"
          role="alert"
          className="mt-2.5 text-sm font-medium text-rose-600 dark:text-rose-400"
        >
          {activeError}
        </p>
      )}

      <div className="mt-4">
        <p
          id="try-label"
          className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400"
        >
          <Flame className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
          Try asking:
        </p>
        <ul aria-labelledby="try-label" className="flex flex-wrap gap-2">
          {POPULAR_QUESTIONS.map((item) => (
            <li key={item.text}>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => submitText(item.text)}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-xs text-slate-700 transition hover:border-emerald-500/60 hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-50 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-emerald-500/60 dark:hover:bg-slate-800 dark:hover:text-emerald-300"
              >
                <span
                  className={`rounded px-1.5 py-0.5 text-xs font-bold ${
                    item.league === "IPL"
                      ? "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300"
                      : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                  }`}
                >
                  {item.league}
                </span>
                <span>{item.text}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
