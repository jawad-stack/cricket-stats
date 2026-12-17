"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronRight, Code2, Copy, Check } from "lucide-react";
import type { QueryTrace } from "@/types/cricket";

interface QueryTraceDrawerProps {
  queryTrace: QueryTrace;
}

export function QueryTraceDrawer({ queryTrace }: QueryTraceDrawerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const tracePayload = {
    toolName: queryTrace.toolName,
    resolvedEntities: queryTrace.resolvedEntities,
    matchFilter: queryTrace.matchFilter,
    latencyMs: queryTrace.latencyMs,
    llmMode: queryTrace.llmMode,
    rawMetrics: queryTrace.rawMetrics,
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(tracePayload, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/70">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex w-full items-center justify-between px-5 py-3.5 text-left transition hover:bg-slate-800/40"
      >
        <div className="flex items-center gap-2.5">
          {isOpen ? (
            <ChevronDown className="h-4 w-4 text-emerald-400" />
          ) : (
            <ChevronRight className="h-4 w-4 text-slate-400" />
          )}
          <Code2 className="h-4 w-4 text-cyan-400" />
          <span className="text-xs font-semibold tracking-wider text-slate-200">
            Audit Query Trace &amp; Parameterized Filter
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs text-slate-400">
          <span className="rounded bg-slate-950 px-2 py-0.5 text-cyan-300">
            {queryTrace.toolName}
          </span>
          <span>{queryTrace.latencyMs}ms</span>
        </div>
      </button>

      {isOpen && (
        <div className="border-t border-slate-800 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs text-slate-400">
              Exact parameterized PostgreSQL filter &amp; verified raw metrics
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-300 transition hover:border-slate-600 hover:text-white"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy JSON
                </>
              )}
            </button>
          </div>
          <pre className="max-h-96 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-emerald-300">
            {JSON.stringify(tracePayload, null, 2)}
          </pre>
        </div>
      )}
    </section>
  );
}
