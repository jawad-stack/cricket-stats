"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Loader2, Search, X } from "lucide-react";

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
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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
      aria-labelledby="search-box-heading"
      className="rounded-xl border border-stone-300 bg-white p-4 shadow-xs sm:p-5 dark:border-stone-800 dark:bg-[#141B18]"
    >
      <h2
        id="search-box-heading"
        className="mb-3 text-base font-bold text-stone-900 dark:text-stone-100"
      >
        Search IPL &amp; PSL matchups, phase splits &amp; leaderboards
      </h2>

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
            className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400 dark:text-stone-500"
          />
          <input
            ref={inputRef}
            id="ask-input"
            name="q"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            value={query}
            maxLength={300}
            onChange={(e) => {
              onQueryChange(e.target.value);
              if (validationError && e.target.value.trim().length >= 3) {
                setValidationError("");
              }
            }}
            placeholder="e.g. Virat Kohli vs Jasprit Bumrah in IPL"
            className="min-h-11 w-full rounded-lg border border-stone-300 bg-[#FAF8F4] py-3 pl-11 pr-12 text-base text-stone-900 placeholder-stone-500 outline-none transition focus:border-[#0F4C3A] focus:bg-white focus:ring-2 focus:ring-[#0F4C3A]/15 sm:pr-16 dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-100 dark:placeholder-stone-500 dark:focus:border-emerald-500"
            aria-describedby={activeError ? "ask-error" : undefined}
            disabled={isLoading}
          />
          {!query && !isLoading && (
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-stone-300 bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-stone-500 sm:inline-flex dark:border-stone-700 dark:bg-stone-900 dark:text-stone-400"
            >
              /
            </kbd>
          )}
          {query && !isLoading && (
            <button
              type="button"
              onClick={() => {
                onQueryChange("");
                setValidationError("");
                inputRef.current?.focus();
              }}
              aria-label="Clear question"
              className="absolute right-1.5 top-1/2 flex min-h-10 min-w-10 -translate-y-1/2 items-center justify-center rounded-md text-stone-500 transition hover:bg-stone-200 hover:text-stone-800 dark:hover:bg-stone-800 dark:hover:text-stone-200"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0F4C3A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#14614B] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto dark:bg-emerald-500 dark:text-stone-950 dark:hover:bg-emerald-400"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Looking up…
            </>
          ) : (
            <>
              Run query
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      {activeError && (
        <p
          id="ask-error"
          role="alert"
          className="mt-2.5 text-sm font-medium text-[#9E2A2B] dark:text-rose-400"
        >
          {activeError}
        </p>
      )}

      <div className="mt-4 border-t border-stone-200 pt-3 dark:border-stone-800">
        <p
          id="try-label"
          className="mb-2 text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400"
        >
          Sample scorecard queries:
        </p>
        <ul aria-labelledby="try-label" className="flex flex-wrap gap-2">
          {POPULAR_QUESTIONS.map((item) => (
            <li key={item.text}>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => submitText(item.text)}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-stone-300 bg-[#FAF8F4] px-3 py-2 text-left text-xs text-stone-800 transition hover:border-[#0F4C3A] hover:bg-white disabled:opacity-50 dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-200 dark:hover:border-emerald-500"
              >
                <span
                  className={`rounded px-1.5 py-0.5 text-xs font-bold ${
                    item.league === "IPL"
                      ? "bg-[#0F4C3A]/10 text-[#0F4C3A] dark:bg-emerald-500/20 dark:text-emerald-300"
                      : "bg-[#9E2A2B]/10 text-[#9E2A2B] dark:bg-amber-500/20 dark:text-amber-300"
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
