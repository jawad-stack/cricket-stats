"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";

const CONSENT_KEY = "cricket-insights-consent";

export type ConsentChoice = "all" | "essential";

export function openCookiePreferences() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("cricket-open-cookie-consent"));
  }
}

export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={openCookiePreferences}
      className={
        className ??
        "inline-flex min-h-10 items-center rounded-lg border border-stone-300 bg-[#FAF8F4] px-3.5 py-2 text-xs font-semibold text-stone-800 transition hover:bg-stone-200 dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-200 dark:hover:bg-stone-800"
      }
    >
      Manage Cookie Settings
    </button>
  );
}

export function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CONSENT_KEY);
      if (saved !== "all" && saved !== "essential") {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }

    const handleReopen = () => setVisible(true);
    window.addEventListener("cricket-open-cookie-consent", handleReopen);
    return () =>
      window.removeEventListener("cricket-open-cookie-consent", handleReopen);
  }, []);

  function saveChoice(choice: ConsentChoice) {
    try {
      window.localStorage.setItem(CONSENT_KEY, choice);
      window.localStorage.setItem(
        "cricket-insights-consent-updated",
        new Date().toISOString()
      );
      window.dispatchEvent(new Event("cricket-consent-updated"));
    } catch {
      // Storage unavailable
    }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <aside
      role="dialog"
      aria-label="Cookie and local storage preferences"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-300 bg-[#FAF8F4]/98 p-4 shadow-lg backdrop-blur-sm dark:border-emerald-950/60 dark:bg-[#111714]/98"
    >
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-3.5 pb-[env(safe-area-inset-bottom)] sm:flex-row sm:items-center sm:gap-4">
        <div className="flex items-start gap-3 text-xs leading-relaxed text-stone-700 dark:text-stone-300">
          <ShieldCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-[#0F4C3A] dark:text-emerald-400"
            aria-hidden="true"
          />
          <p>
            <strong>Privacy &amp; cookies notice:</strong> We use essential
            browser storage to remember your theme (`Light` / `Dark` / `System`)
            and your privacy preference. Choosing &ldquo;Accept all&rdquo; also
            permits anonymized search quality measurement. Read our{" "}
            <Link
              href="/privacy"
              className="font-semibold text-[#0F4C3A] underline underline-offset-4 dark:text-emerald-400"
            >
              Privacy &amp; Cookies Policy
            </Link>
            .
          </p>
        </div>

        <div className="grid shrink-0 grid-cols-2 gap-2.5 sm:flex sm:items-center">
          <button
            type="button"
            onClick={() => saveChoice("essential")}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 transition hover:bg-stone-100 sm:w-auto dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            Essential only
          </button>
          <button
            type="button"
            onClick={() => saveChoice("all")}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#0F4C3A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#14614B] sm:w-auto dark:bg-emerald-500 dark:text-stone-950 dark:hover:bg-emerald-400"
          >
            Accept all
          </button>
        </div>
      </div>
    </aside>
  );
}
