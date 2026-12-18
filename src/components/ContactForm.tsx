"use client";

import React, { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setStatus(null);

    try {
      const res = await fetch("/api/public/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setStatus({
          ok: false,
          text: data.message || "Could not send message. Please check your details.",
        });
      } else {
        setStatus({
          ok: true,
          text: data.message || "Thanks! Your message has been saved.",
        });
        setName("");
        setEmail("");
        setMessage("");
      }
    } catch {
      setStatus({ ok: false, text: "Network error. Please try again." });
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="contact-name"
            className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300"
          >
            Your name
          </label>
          <input
            id="contact-name"
            type="text"
            required
            minLength={2}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-stone-300 bg-[#FAF8F4] px-3.5 py-2 text-sm text-stone-900 outline-none focus:border-[#0F4C3A] focus:bg-white dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-100"
          />
        </div>

        <div>
          <label
            htmlFor="contact-email"
            className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300"
          >
            Email address
          </label>
          <input
            id="contact-email"
            type="email"
            required
            maxLength={120}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-stone-300 bg-[#FAF8F4] px-3.5 py-2 text-sm text-stone-900 outline-none focus:border-[#0F4C3A] focus:bg-white dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-100"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="contact-message"
          className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-300"
        >
          Message
        </label>
        <textarea
          id="contact-message"
          required
          minLength={10}
          maxLength={2000}
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Ask a question, suggest a tactical feature, or reach the editorial desk..."
          className="w-full rounded-lg border border-stone-300 bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-[#0F4C3A] focus:bg-white dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-100"
        />
      </div>

      {status && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-sm ${
            status.ok
              ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"
              : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{status.text}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-stone-300 bg-white px-5 py-2.5 text-sm font-semibold text-stone-900 transition hover:bg-stone-100 disabled:opacity-60 dark:border-stone-700 dark:bg-[#0D1210] dark:text-stone-100 dark:hover:bg-stone-800"
      >
        {pending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Send className="h-4 w-4" />
        )}
        Send general message
      </button>
    </form>
  );
}
