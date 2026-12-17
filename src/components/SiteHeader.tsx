import Link from "next/link";
import { Target } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeProvider";
import { site } from "@/lib/site";

const NAV_LINKS = [
  { href: "/ipl", label: "IPL" },
  { href: "/psl", label: "PSL" },
  { href: "/ipl/players", label: "Players" },
  { href: "/ipl/leaderboards", label: "Leaderboards" },
  { href: "/insights", label: "Insights" },
  { href: "/methodology", label: "Methodology" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/90">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2.5 rounded-xl pr-2 text-slate-900 transition hover:opacity-90 dark:text-slate-50"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-sm shadow-emerald-700/20">
              <Target className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-base font-bold tracking-tight">
                {site.name}
              </span>
              <span className="block text-xs text-slate-600 dark:text-slate-400">
                {site.tagline}
              </span>
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:block">
            <ul className="flex items-center gap-1">
              {NAV_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-100/80 px-3 py-1.5 text-xs text-slate-700 lg:inline-flex dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            <span
              className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]"
              aria-hidden="true"
            />
            <span>
              {site.matchCount.toLocaleString()} Matches •{" "}
              {site.deliveryCount.toLocaleString()} Balls • IPL &amp; PSL
            </span>
          </div>

          <ThemeToggle />
        </div>
      </div>

      {/* Mobile horizontal navigation bar */}
      <nav
        aria-label="Mobile navigation"
        className="border-t border-slate-200/70 bg-slate-50/70 px-4 md:hidden dark:border-slate-800/70 dark:bg-slate-950/70"
      >
        <ul className="flex items-center gap-1 overflow-x-auto py-1">
          {NAV_LINKS.map((item) => (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                className="inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
