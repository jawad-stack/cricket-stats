"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, X } from "lucide-react";
import { CricketMark } from "@/components/CricketMark";
import { ThemeToggle } from "@/components/ThemeProvider";

interface SiteNavClientProps {
  siteName: string;
  tagline: string;
  matchCount: number;
  deliveryCount: number;
  updatedThrough: string;
}

const PRIMARY_LINKS = [
  { href: "/", label: "Search", exact: true },
  { href: "/ipl", label: "IPL", matchPrefix: "/ipl", excludePrefixes: ["/ipl/players", "/ipl/leaderboards"] },
  { href: "/psl", label: "PSL", matchPrefix: "/psl", excludePrefixes: ["/psl/players", "/psl/leaderboards"] },
  { href: "/ipl/players", label: "Players", matchAnyPrefix: ["/ipl/players", "/psl/players"] },
  { href: "/ipl/leaderboards", label: "Leaderboards", matchAnyPrefix: ["/ipl/leaderboards", "/psl/leaderboards"] },
  { href: "/insights", label: "News & Stories", matchPrefix: "/insights" },
  { href: "/methodology", label: "Methodology", matchPrefix: "/methodology" },
];

const DRAWER_STATS_LINKS = [
  { href: "/", label: "Ask a Question (Search)" },
  { href: "/ipl", label: "IPL Hub" },
  { href: "/psl", label: "PSL Hub" },
  { href: "/ipl/players", label: "IPL Players A–Z" },
  { href: "/psl/players", label: "PSL Players A–Z" },
  { href: "/ipl/leaderboards", label: "IPL Leaderboards" },
  { href: "/psl/leaderboards", label: "PSL Leaderboards" },
  { href: "/insights", label: "Cricket News & Studies" },
];

const DRAWER_TRUST_LINKS = [
  { href: "/methodology", label: "Methodology & Rules" },
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact & Corrections" },
  { href: "/privacy", label: "Privacy & Cookies" },
];

function isNavActive(
  pathname: string,
  item: (typeof PRIMARY_LINKS)[number]
): boolean {
  if (item.exact) return pathname === item.href;
  if (item.matchAnyPrefix) {
    return item.matchAnyPrefix.some((p) => pathname.startsWith(p));
  }
  if (item.matchPrefix) {
    if (!pathname.startsWith(item.matchPrefix)) return false;
    if (item.excludePrefixes?.some((ex) => pathname.startsWith(ex))) {
      return false;
    }
    return true;
  }
  return false;
}

export function SiteNavClient({
  siteName,
  tagline,
  matchCount,
  deliveryCount,
  updatedThrough,
}: SiteNavClientProps) {
  const pathname = usePathname() || "/";
  const [menuOpen, setMenuOpen] = useState(false);

  // Close mobile menu on route transition
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Close mobile menu on Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-stone-300/80 bg-[#FAF8F4]/95 backdrop-blur-sm dark:border-stone-800 dark:bg-[#0D1210]/95">
        {/* Editorial Top Strip (hidden on narrow mobile to keep sticky header compact) */}
        <div className="hidden border-b border-stone-200/80 bg-[#0F3D2E] px-4 py-1 text-xs text-stone-100 sm:block sm:px-6 dark:border-stone-800 dark:bg-[#0A261D]">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <span>
              IPL &amp; PSL Ball-by-Ball Almanac ·{" "}
              {matchCount.toLocaleString()} matches ·{" "}
              {deliveryCount.toLocaleString()} deliveries
            </span>
            <span className="text-stone-200">
              Data through {updatedThrough} · Source: Cricsheet
            </span>
          </div>
        </div>

        {/* Main Masthead */}
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2 sm:px-6 sm:py-2.5">
          <div className="flex min-w-0 items-center gap-4 lg:gap-6">
            <Link
              href="/"
              className="inline-flex min-h-11 min-w-0 items-center gap-2 pr-1 text-stone-900 transition hover:opacity-85 dark:text-stone-50"
            >
              <CricketMark className="h-8 w-8 shrink-0 text-[#0F4C3A] sm:h-9 sm:w-9 dark:text-emerald-400" />
              <span className="min-w-0">
                <span className="font-editorial block truncate text-base font-bold tracking-tight sm:text-lg">
                  {siteName}
                </span>
                <span className="hidden truncate text-xs text-stone-600 sm:block dark:text-stone-400">
                  {tagline}
                </span>
              </span>
            </Link>

            <nav aria-label="Primary navigation" className="hidden lg:block">
              <ul className="flex items-center gap-0.5">
                {PRIMARY_LINKS.map((item) => {
                  const active = isNavActive(pathname, item);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`inline-flex min-h-11 items-center rounded-md px-3 py-2 text-xs font-semibold transition ${
                          active
                            ? "bg-[#0F4C3A]/10 text-[#0F4C3A] underline decoration-2 underline-offset-4 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : "text-stone-700 hover:bg-stone-200/70 hover:text-[#0F4C3A] dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-emerald-300"
                        }`}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ThemeToggle />
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              onClick={() => setMenuOpen((prev) => !prev)}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-semibold text-stone-800 transition hover:border-[#0F4C3A] lg:hidden dark:border-stone-700 dark:bg-[#141B18] dark:text-stone-200"
            >
              {menuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
              <span className="ml-1.5 hidden xs:inline sm:inline">Menu</span>
            </button>
          </div>
        </div>

        {/* Slide-down Mobile/Tablet Navigation Drawer */}
        {menuOpen && (
          <nav
            id="mobile-nav-drawer"
            aria-label="Mobile full navigation"
            className="border-t border-stone-200 bg-[#FAF8F4] px-4 py-4 shadow-lg lg:hidden dark:border-stone-800 dark:bg-[#0D1210]"
          >
            <div className="mx-auto max-w-6xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs text-stone-600 dark:border-stone-800 dark:bg-[#141B18] dark:text-stone-400">
                <span>
                  {matchCount.toLocaleString()} matches · {deliveryCount.toLocaleString()} balls
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#0F4C3A] dark:text-emerald-400">
                  Through {updatedThrough}
                </span>
              </div>

              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  Stats &amp; Coverage
                </p>
                <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {DRAWER_STATS_LINKS.map((item) => {
                    const active =
                      item.href === "/" ? pathname === "/" : pathname === item.href;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          className={`flex min-h-11 items-center justify-between rounded-lg border px-3.5 py-2 text-sm font-semibold transition ${
                            active
                              ? "border-[#0F4C3A] bg-[#0F4C3A] text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-stone-950"
                              : "border-stone-200 bg-white text-stone-800 hover:border-[#0F4C3A] dark:border-stone-800 dark:bg-[#141B18] dark:text-stone-200"
                          }`}
                        >
                          <span>{item.label}</span>
                          {item.href === "/" && (
                            <Search className="h-4 w-4 opacity-80" aria-hidden="true" />
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  Methodology &amp; Trust
                </p>
                <ul className="grid grid-cols-2 gap-1.5">
                  {DRAWER_TRUST_LINKS.map((item) => {
                    const active = pathname === item.href;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          className={`flex min-h-11 items-center rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                            active
                              ? "border-[#0F4C3A] bg-[#0F4C3A]/10 text-[#0F4C3A] dark:border-emerald-500 dark:text-emerald-300"
                              : "border-stone-200 bg-white text-stone-700 hover:border-[#0F4C3A] dark:border-stone-800 dark:bg-[#141B18] dark:text-stone-300"
                          }`}
                        >
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </nav>
        )}
      </header>

      {/* Non-sticky Mobile Quick-Jump Strip: fast 1-tap navigation without shrinking mobile viewport */}
      <nav
        aria-label="Quick navigation"
        className="border-b border-stone-200/80 bg-stone-100/75 px-3 lg:hidden dark:border-stone-800 dark:bg-[#111714]"
      >
        <ul className="scrollbar-none mx-auto flex max-w-6xl items-center gap-1.5 overflow-x-auto py-1.5">
          {PRIMARY_LINKS.map((item) => {
            const active = isNavActive(pathname, item);
            return (
              <li key={item.href} className="shrink-0">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-10 items-center rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-[#0F4C3A] bg-[#0F4C3A] text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-stone-950"
                      : "border-stone-300/80 bg-white text-stone-700 hover:border-[#0F4C3A] dark:border-stone-700 dark:bg-[#141B18] dark:text-stone-200"
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
