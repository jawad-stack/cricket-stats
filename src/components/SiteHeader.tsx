import Link from "next/link";
import { CricketMark } from "@/components/CricketMark";
import { ThemeToggle } from "@/components/ThemeProvider";
import { site } from "@/lib/site";

const NAV_LINKS = [
  { href: "/ipl", label: "IPL" },
  { href: "/psl", label: "PSL" },
  { href: "/ipl/players", label: "Players" },
  { href: "/ipl/leaderboards", label: "Leaderboards" },
  { href: "/insights", label: "News & Stories" },
  { href: "/methodology", label: "Methodology" },
];

export function SiteHeader({ dataThrough }: { dataThrough?: string }) {
  const updatedThrough = dataThrough || site.dataThrough;

  return (
    <header className="sticky top-0 z-20 border-b border-stone-300/80 bg-[#FAF8F4]/95 backdrop-blur-sm dark:border-stone-800 dark:bg-[#0D1210]/95">
      {/* Editorial Top Strip */}
      <div className="border-b border-stone-200/80 bg-[#0F3D2E] px-4 py-1 text-xs text-stone-100 sm:px-6 dark:border-stone-800 dark:bg-[#0A261D]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <span>
            IPL &amp; PSL Ball-by-Ball Almanac ·{" "}
            {site.matchCount.toLocaleString()} matches ·{" "}
            {site.deliveryCount.toLocaleString()} deliveries
          </span>
          <span className="text-stone-200">
            Data through {updatedThrough} · Source: Cricsheet
          </span>
        </div>
      </div>

      {/* Main Masthead */}
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-5">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2.5 pr-2 text-stone-900 transition hover:opacity-85 dark:text-stone-50"
          >
            <CricketMark className="h-9 w-9 shrink-0 text-[#0F4C3A] dark:text-emerald-400" />
            <span>
              <span className="font-editorial block text-lg font-bold tracking-tight">
                {site.name}
              </span>
              <span className="block text-xs text-stone-600 dark:text-stone-400">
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
                    className="inline-flex min-h-11 items-center rounded-md px-3 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-200/70 hover:text-[#0F4C3A] dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-emerald-300"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <ThemeToggle />
      </div>

      {/* Mobile navigation strip */}
      <nav
        aria-label="Mobile navigation"
        className="border-t border-stone-200/80 bg-stone-100/80 px-4 md:hidden dark:border-stone-800 dark:bg-stone-900/70"
      >
        <ul className="flex items-center gap-1 overflow-x-auto py-1">
          {NAV_LINKS.map((item) => (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                className="inline-flex min-h-11 items-center rounded-md px-3 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-200 dark:text-stone-300 dark:hover:bg-stone-800"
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
