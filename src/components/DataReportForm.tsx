"use client";

import React, { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Flag } from "lucide-react";

export function DataReportForm() {
  const searchParams = useSearchParams();
  const initialPage = searchParams.get("page") || "";

  const [page, setPage] = useState(initialPage);
  const [issue, setIssue] = useState("");
  const [expected, setExpected] = useState("");
  const [source, setSource] = useState("");
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (initialPage) setPage(initialPage);
  }, [initialPage]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setStatus(null);

    try {
      const res = await fetch("/api/public/data-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ page, issue, expected, source, email }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setStatus({
          ok: false,
          text: data.message || "Could not submit report. Please check required fields.",
        });
      } else {
        setStatus({
          ok: true,
          text:
            data.message ||
            "Thank you — your correction report has been logged for SQL verification.",
        });
        setIssue("");
        setExpected("");
        setSource("");
        setEmail("");
      }
    } catch {
      setStatus({ ok: false, text: "Network error. Please try again." });
    } finally {
      setPending(false);
    }
  }

  return (
    <form id="report-data-error" onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label
          htmlFor="report-page"
          className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300"
        >
          Page URL or path <span className="text-[#9E2A2B] dark:text-rose-400">*</span>
        </label>
        <input
          id="report-page"
          type="text"
          required
          minLength={1}
          maxLength={200}
          placeholder="/ipl/players/virat-kohli or /psl/matchups/..."
          value={page}
          onChange={(e) => setPage(e.target.value)}
          className="min-h-11 w-full rounded-lg border border-stone-300 bg-[#FAF8F4] px-3.5 py-2 font-mono text-sm text-stone-900 outline-none focus:border-[#0F4C3A] focus:bg-white dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-100"
        />
      </div>

      <div>
        <label
          htmlFor="report-issue"
          className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300"
        >
          What looks wrong? <span className="text-[#9E2A2B] dark:text-rose-400">*</span>
        </label>
        <textarea
          id="report-issue"
          required
          minLength={8}
          maxLength={1000}
          rows={3}
          placeholder="Example: A player total differs from the scorecard, or an alias resolved to the wrong batter."
          value={issue}
          onChange={(e) => setIssue(e.target.value)}
          className="w-full rounded-lg border border-stone-300 bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-[#0F4C3A] focus:bg-white dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-100"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="report-expected"
            className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300"
          >
            Expected figure (optional)
          </label>
          <input
            id="report-expected"
            type="text"
            maxLength={300}
            placeholder="e.g., 8,004 runs in 252 matches"
            value={expected}
            onChange={(e) => setExpected(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-stone-300 bg-[#FAF8F4] px-3.5 py-2 text-sm text-stone-900 outline-none focus:border-[#0F4C3A] focus:bg-white dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-100"
          />
        </div>

        <div>
          <label
            htmlFor="report-source"
            className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300"
          >
            Reference scorecard link (optional)
          </label>
          <input
            id="report-source"
            type="text"
            maxLength={300}
            placeholder="Cricsheet match ID or ESPNcricinfo URL"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-stone-300 bg-[#FAF8F4] px-3.5 py-2 text-sm text-stone-900 outline-none focus:border-[#0F4C3A] focus:bg-white dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-100"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="report-email"
          className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300"
        >
          Email for follow-up (optional)
        </label>
        <input
          id="report-email"
          type="email"
          maxLength={120}
          placeholder="Optional — only used if we need clarification"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="min-h-11 w-full rounded-lg border border-stone-300 bg-[#FAF8F4] px-3.5 py-2 text-sm text-stone-900 outline-none focus:border-[#0F4C3A] focus:bg-white dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-100"
        />
      </div>

      {status && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-sm ${
            status.ok
              ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"
              : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
          }`}
        >
          {status.ok ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{status.text}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#0F4C3A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b392b] disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
      >
        {pending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Flag className="h-4 w-4" />
        )}
        Submit correction report
      </button>
    </form>
  );
}
