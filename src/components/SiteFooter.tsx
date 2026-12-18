"use client";

import Link from "next/link";
import { openCookiePreferences } from "@/components/CookieConsent";
import { CricketMark } from "@/components/CricketMark";
import { owner, site } from "@/lib/site";

const EXPLORE_LINKS = [
  { href: "/ipl", label: "IPL Hub" },
  { href: "/psl", label: "PSL Hub" },
  { href: "/ipl/players", label: "IPL Players" },
  { href: "/psl/players", label: "PSL Players" },
  { href: "/ipl/leaderboards", label: "IPL Leaderboards" },
  { href: "/psl/leaderboards", label: "PSL Leaderboards" },
];

const TRUST_LINKS = [
  { href: "/about", label: "About" },
  { href: "/methodology", label: "Methodology" },
  { href: "/insights", label: "News & Stories" },
  { href: "/contact", label: "Contact" },
  { href: "/privacy", label: "Privacy Policy" },
];

export function SiteFooter({ dataThrough }: { dataThrough?: string }) {
  const updatedThrough = dataThrough || site.dataThrough;

  return (
    <footer className="mt-16 border-t border-stone-300/90 bg-white/90 dark:border-stone-800 dark:bg-[#111714]">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-9 sm:px-6">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-3">
          <div>
            <div className="flex items-center gap-2">
              <CricketMark className="h-6 w-6 text-[#0F4C3A] dark:text-emerald-400" />
              <p className="font-editorial text-base font-bold text-stone-900 dark:text-stone-100">
                {site.name}
              </p>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
              {site.description}
            </p>
            <p className="mt-2 text-xs text-stone-600 dark:text-stone-400">
              Edited by{" "}
              <Link
                href="/about"
                className="font-semibold text-[#0F4C3A] underline-offset-4 hover:underline dark:text-emerald-400"
              >
                {owner.name}
              </Link>
              .
            </p>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300">
              Explore Stats
            </p>
            <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
              {EXPLORE_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-11 items-center text-stone-600 underline-offset-4 hover:text-[#0F4C3A] hover:underline dark:text-stone-400 dark:hover:text-emerald-400"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300">
              Editorial &amp; Privacy
            </p>
            <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
              {TRUST_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-11 items-center text-stone-600 underline-offset-4 hover:text-[#0F4C3A] hover:underline dark:text-stone-400 dark:hover:text-emerald-400"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={openCookiePreferences}
                  className="inline-flex min-h-11 items-center text-left text-stone-600 underline-offset-4 hover:text-[#0F4C3A] hover:underline dark:text-stone-400 dark:hover:text-emerald-400"
                >
                  Cookie settings
                </button>
              </li>
              <li>
                <a
                  href="https://github.com/jawad-stack/cricket-stats"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center text-stone-600 underline-offset-4 hover:text-[#0F4C3A] hover:underline dark:text-stone-400 dark:hover:text-emerald-400"
                >
                  GitHub
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-stone-200 pt-5 text-xs leading-relaxed text-stone-600 sm:flex-row sm:items-end sm:justify-between dark:border-stone-800 dark:text-stone-400">
          <div>
            <p>
              Ball-by-ball data from{" "}
              <a
                href={site.dataSource.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#0F4C3A] underline underline-offset-4 dark:text-emerald-400"
              >
                {site.dataSource.name}
              </a>
              . Data up to {updatedThrough}.
            </p>
            <p className="mt-1">
              {site.name} is an independent project and is not affiliated with or
              endorsed by the IPL, BCCI, PSL or PCB.
            </p>
          </div>
          <a
            href="#main-content"
            className="inline-flex min-h-11 shrink-0 items-center self-start rounded-lg border border-stone-300 bg-[#FAF8F4] px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:border-[#0F4C3A] hover:text-[#0F4C3A] sm:self-auto dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-300"
          >
            Back to top ↑
          </a>
        </div>
      </div>
    </footer>
  );
}
