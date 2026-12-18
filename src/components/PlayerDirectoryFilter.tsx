"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";

export interface DirectoryPlayerItem {
  slug: string;
  fullName: string;
  balls: number;
}

export function PlayerDirectoryFilter({
  leagueKey,
  comp,
  players,
}: {
  leagueKey: string;
  comp: string;
  players: DirectoryPlayerItem[];
}) {
  const [search, setSearch] = useState("");
  const needle = search.trim().toLowerCase();

  const filtered = useMemo(() => {
    const sorted = [...players].sort((a, b) =>
      a.fullName.localeCompare(b.fullName)
    );
    if (!needle) return sorted;
    return sorted.filter((p) => p.fullName.toLowerCase().includes(needle));
  }, [players, needle]);

  const grouped = useMemo(() => {
    const map = new Map<string, DirectoryPlayerItem[]>();
    for (const p of filtered) {
      const ch = p.fullName.charAt(0).toUpperCase();
      const bucket = /^[A-Z]$/.test(ch) ? ch : "#";
      const list = map.get(bucket) ?? [];
      list.push(p);
      map.set(bucket, list);
    }
    return map;
  }, [filtered]);

  const letters = useMemo(
    () => Array.from(grouped.keys()).sort(),
    [grouped]
  );

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-stone-300 bg-white p-4 shadow-xs sm:p-5 dark:border-stone-800 dark:bg-[#141B18]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <label htmlFor="player-directory-search" className="sr-only">
              Filter {comp} players by name
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400 dark:text-stone-500"
            />
            <input
              id="player-directory-search"
              type="search"
              enterKeyHint="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${comp} player by name (e.g. Kohli, Bumrah, Babar)...`}
              className="min-h-11 w-full rounded-lg border border-stone-300 bg-[#FAF8F4] py-2.5 pl-10 pr-11 text-sm text-stone-900 placeholder-stone-500 outline-none focus:border-[#0F4C3A] focus:bg-white dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-100 dark:placeholder-stone-500"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear player filter"
                onClick={() => setSearch("")}
                className="absolute right-1 top-1/2 flex min-h-10 min-w-10 -translate-y-1/2 items-center justify-center rounded-md text-stone-500 hover:bg-stone-200 dark:hover:bg-stone-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <p className="shrink-0 font-mono-num text-xs font-medium text-stone-600 dark:text-stone-400">
            Showing {filtered.length.toLocaleString()} of{" "}
            {players.length.toLocaleString()} players
          </p>
        </div>

        {letters.length > 0 && (
          <nav
            aria-label="Jump to letter"
            className="scrollbar-none mt-4 flex items-center gap-1.5 overflow-x-auto pb-1 text-xs sm:flex-wrap sm:overflow-visible sm:pb-0"
          >
            {letters.map((l) => (
              <a
                key={l}
                href={`#letter-${l}`}
                className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-[#FAF8F4] px-2.5 font-semibold text-stone-700 transition hover:border-[#0F4C3A] hover:text-[#0F4C3A] dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-300"
              >
                {l}
              </a>
            ))}
          </nav>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-stone-300 bg-white p-8 text-center shadow-xs dark:border-stone-800 dark:bg-[#141B18]">
          <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
            No {comp} players match &ldquo;{search.trim()}&rdquo;
          </p>
          <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
            Try searching by surname or clear the filter to browse all {comp} players A–Z.
          </p>
          <button
            type="button"
            onClick={() => setSearch("")}
            className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-[#0F4C3A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#14614B] dark:bg-emerald-500 dark:text-stone-950"
          >
            Reset player filter
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {letters.map((letter) => (
            <section
              key={letter}
              id={`letter-${letter}`}
              className="rounded-xl border border-stone-300 bg-white p-4 shadow-xs sm:p-5 dark:border-stone-800 dark:bg-[#141B18]"
            >
              <h2 className="mb-3 text-base font-bold text-stone-900 dark:text-stone-100">
                {letter}
              </h2>
              <ul className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2 lg:grid-cols-3">
                {(grouped.get(letter) ?? []).map((p) => (
                  <li key={p.slug}>
                    <Link
                      href={`/${leagueKey}/players/${p.slug}`}
                      className="flex min-h-11 items-center justify-between rounded-lg border border-stone-200 bg-[#FAF8F4] px-3.5 py-2 font-medium text-stone-800 transition hover:border-[#0F4C3A] hover:text-[#0F4C3A] dark:border-stone-800 dark:bg-[#0D1210] dark:text-stone-200 dark:hover:text-emerald-400"
                    >
                      <span className="truncate">{p.fullName}</span>
                      <span className="font-mono-num ml-2 shrink-0 text-stone-500 dark:text-stone-400">
                        {p.balls.toLocaleString()} balls
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
