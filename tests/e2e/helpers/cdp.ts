import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  findBrowserBinary,
  getFreePort,
  getTransportMode,
  killProcessTree,
  SkippedTestError,
} from "./env";

interface CdpTargetInfo {
  id: string;
  type: string;
  title: string;
  url: string;
  webSocketDebuggerUrl?: string;
}

interface CdpPending {
  resolve: (value: unknown) => void;
  reject: (reason: Error) => void;
}

interface CdpConsoleEvent {
  type: string;
  args?: Array<{ value?: unknown; description?: string }>;
}

interface CdpExceptionEvent {
  exceptionDetails?: {
    text?: string;
    exception?: { description?: string; value?: unknown };
  };
}

interface CdpLogEvent {
  entry?: {
    level?: string;
    text?: string;
    source?: string;
  };
}

export class HeadlessBrowserSession {
  private proc: ChildProcess;
  private userDataDir: string;
  private ws: WebSocket;
  private nextId = 1;
  private pending = new Map<number, CdpPending>();

  public consoleErrors: string[] = [];
  public pageExceptions: string[] = [];
  public logErrors: string[] = [];

  private constructor(proc: ChildProcess, userDataDir: string, ws: WebSocket) {
    this.proc = proc;
    this.userDataDir = userDataDir;
    this.ws = ws;

    this.ws.addEventListener("message", (event: MessageEvent) => {
      const raw = typeof event.data === "string" ? event.data : String(event.data);
      const msg = JSON.parse(raw) as {
        id?: number;
        result?: unknown;
        error?: { message?: string; code?: number };
        method?: string;
        params?: unknown;
      };

      if (typeof msg.id === "number") {
        const handler = this.pending.get(msg.id);
        if (handler) {
          this.pending.delete(msg.id);
          if (msg.error) {
            handler.reject(new Error(`CDP error: ${msg.error.message ?? JSON.stringify(msg.error)}`));
          } else {
            handler.resolve(msg.result);
          }
        }
        return;
      }

      if (msg.method === "Runtime.consoleAPICalled") {
        const params = msg.params as CdpConsoleEvent;
        if (params.type === "error") {
          const text = (params.args ?? [])
            .map((a) => a.description ?? (a.value !== undefined ? String(a.value) : ""))
            .join(" ");
          this.consoleErrors.push(text);
        }
      } else if (msg.method === "Runtime.exceptionThrown") {
        const params = msg.params as CdpExceptionEvent;
        const details = params.exceptionDetails;
        const msgText =
          details?.exception?.description ??
          details?.text ??
          "Unknown runtime exception";
        this.pageExceptions.push(msgText);
      } else if (msg.method === "Log.entryAdded") {
        const params = msg.params as CdpLogEvent;
        if (params.entry?.level === "error") {
          this.logErrors.push(
            `${params.entry.source ?? "browser"}: ${params.entry.text ?? "error"}`
          );
        }
      }
    });
  }

  public static async launch(browserPathOverride?: string | null): Promise<HeadlessBrowserSession> {
    if (getTransportMode() === "in-process") {
      throw new SkippedTestError("sandbox blocks TCP loopback for CDP");
    }

    const browserPath = browserPathOverride ?? findBrowserBinary();
    if (!browserPath) {
      throw new Error(
        "No headless Chromium/Edge binary found (expected chrome.exe or msedge.exe)."
      );
    }

    const cdpPort = await getFreePort();
    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "tse-cdp-profile-"));

    const proc = spawn(
      browserPath,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-extensions",
        "--disable-background-networking",
        `--remote-debugging-port=${cdpPort}`,
        `--user-data-dir=${userDataDir}`,
        "--window-size=1440,900",
        "about:blank",
      ],
      {
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
      }
    );

    const deadline = Date.now() + 15_000;
    let pageWsUrl: string | undefined;

    while (Date.now() < deadline) {
      try {
        const listRes = await fetch(`http://127.0.0.1:${cdpPort}/json/list`, {
          signal: AbortSignal.timeout(1500),
        });
        if (listRes.ok) {
          const targets = (await listRes.json()) as CdpTargetInfo[];
          const pageTarget = targets.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
          if (pageTarget?.webSocketDebuggerUrl) {
            pageWsUrl = pageTarget.webSocketDebuggerUrl;
            break;
          }
        }
      } catch {
        // Browser still starting
      }
      await new Promise((r) => setTimeout(r, 150));
    }

    if (!pageWsUrl) {
      killProcessTree(proc);
      fs.rmSync(userDataDir, { recursive: true, force: true });
      throw new Error(`Timed out waiting for CDP WebSocket on port ${cdpPort}`);
    }

    const ws = new WebSocket(pageWsUrl);
    await new Promise<void>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("CDP WebSocket open timeout")), 10_000);
      ws.addEventListener("open", () => {
        clearTimeout(t);
        resolve();
      });
      ws.addEventListener("error", () => {
        clearTimeout(t);
        reject(new Error("CDP WebSocket connection error"));
      });
    });

    const session = new HeadlessBrowserSession(proc, userDataDir, ws);
    await session.send("Page.enable");
    await session.send("Runtime.enable");
    await session.send("Log.enable");
    await session.send("DOM.enable");
    return session;
  }

  public send(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`CDP command timed out: ${method}`));
        }
      }, 15_000);

      this.pending.set(id, {
        resolve: (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });

      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  public async evaluate<T>(expression: string): Promise<T> {
    const raw = (await this.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    })) as {
      result?: { value?: T; type?: string };
      exceptionDetails?: { text?: string; exception?: { description?: string } };
    };

    if (raw.exceptionDetails) {
      throw new Error(
        `Browser evaluate exception: ${
          raw.exceptionDetails.exception?.description ?? raw.exceptionDetails.text ?? "unknown"
        }`
      );
    }
    return raw.result?.value as T;
  }

  public async navigate(url: string): Promise<void> {
    await this.send("Page.navigate", { url });
    await this.waitFor(`document.readyState === "complete"`, 15_000);
    // Allow React hydration + initial /api/health fetch to settle
    await this.waitFor(
      `!document.body.innerText.includes("Checking DB...")`,
      12_000
    ).catch(() => undefined);
  }

  public async waitFor(predicateExpr: string, timeoutMs = 15_000): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const ok = await this.evaluate<boolean>(`Boolean(${predicateExpr})`);
      if (ok) return;
      await new Promise((r) => setTimeout(r, 120));
    }
    const textSnapshot = await this.evaluate<string>(`document.body?.innerText?.slice(0, 600) ?? ""`).catch(
      () => ""
    );
    throw new Error(
      `Timed out after ${timeoutMs}ms waiting for browser condition: ${predicateExpr}\nPage text snapshot:\n${textSnapshot}`
    );
  }

  public async getBodyText(): Promise<string> {
    return this.evaluate<string>(`document.body.innerText`);
  }

  public async setControlledInput(selector: string, value: string): Promise<void> {
    const ok = await this.evaluate<boolean>(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
      setter.call(el, ${JSON.stringify(value)});
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`);
    if (!ok) {
      throw new Error(`Input not found for selector: ${selector}`);
    }
  }

  public async clickButtonContaining(textSubstring: string): Promise<void> {
    const clicked = await this.evaluate<boolean>(`(() => {
      const buttons = Array.from(document.querySelectorAll("button"));
      const target = buttons.find((b) => (b.innerText || b.textContent || "").includes(${JSON.stringify(textSubstring)}));
      if (!target) return false;
      target.click();
      return true;
    })()`);
    if (!clicked) {
      throw new Error(`Button containing "${textSubstring}" not found`);
    }
  }

  public clearErrors(): void {
    this.consoleErrors = [];
    this.pageExceptions = [];
    this.logErrors = [];
  }

  public getAllErrors(): string[] {
    return [...this.consoleErrors, ...this.pageExceptions, ...this.logErrors];
  }

  public async close(): Promise<void> {
    try {
      this.ws.close();
    } catch {
      // Ignore
    }
    killProcessTree(this.proc);
    await new Promise((r) => setTimeout(r, 250));
    try {
      fs.rmSync(this.userDataDir, { recursive: true, force: true });
    } catch {
      // Ignore temp cleanup failure
    }
  }
}
