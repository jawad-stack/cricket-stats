import Link from "next/link";
import { site } from "@/lib/site";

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
  { href: "/insights", label: "Insights" },
  { href: "/contact", label: "Contact" },
  { href: "/privacy", label: "Privacy" },
];

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white/80 dark:border-slate-800 dark:bg-slate-950/80">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {site.name}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {site.description}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Explore Stats
            </p>
            <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
              {EXPLORE_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-11 items-center text-slate-600 underline-offset-4 hover:text-emerald-700 hover:underline dark:text-slate-400 dark:hover:text-emerald-400"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Project &amp; Trust
            </p>
            <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
              {TRUST_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-11 items-center text-slate-600 underline-offset-4 hover:text-emerald-700 hover:underline dark:text-slate-400 dark:hover:text-emerald-400"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <a
                  href="https://github.com/jawad-stack/cricket-stats"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center text-slate-600 underline-offset-4 hover:text-emerald-700 hover:underline dark:text-slate-400 dark:hover:text-emerald-400"
                >
                  GitHub
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-200 pt-5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-400">
          <p>
            Ball-by-ball data from{" "}
            <a
              href={site.dataSource.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-emerald-700 underline underline-offset-4 dark:text-emerald-400"
            >
              {site.dataSource.name}
            </a>
            . Data up to {site.dataThrough}.
          </p>
          <p className="mt-1">
            {site.name} is an independent project and is not affiliated with or
            endorsed by the IPL, BCCI, PSL or PCB.
          </p>
        </div>
      </div>
    </footer>
  );
}
