import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

import type { TransportMode } from "../types";

export interface CliResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
}

export interface ServerHandle {
  baseUrl: string;
  port: number;
  stop: () => Promise<void>;
  getLogs: () => { stdout: string; stderr: string };
}

export interface InProcessTarget {
  dbPath?: string;
  googleApiKey?: string;
}

export class SkippedTestError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "SkippedTestError";
  }
}

let activeTransportMode: TransportMode = "http";
let nextInProcessId = 1;
const inProcessTargets = new Map<string, InProcessTarget>();

export function setTransportMode(mode: TransportMode): void {
  activeTransportMode = mode;
}

export function getTransportMode(): TransportMode {
  return activeTransportMode;
}

export function registerInProcessTarget(baseUrl: string, target: InProcessTarget): void {
  inProcessTargets.set(baseUrl, target);
}

export function getInProcessTarget(baseUrl: string): InProcessTarget | undefined {
  return inProcessTargets.get(baseUrl);
}

export function getProjectRoot(): string {
  return path.resolve(__dirname, "..", "..", "..");
}

export function hasNextBuild(projectRoot = getProjectRoot()): boolean {
  const buildIdPath = path.join(projectRoot, ".next", "BUILD_ID");
  return fs.existsSync(buildIdPath);
}

export function findBrowserBinary(): string | null {
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

export async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        server.close(() => reject(new Error("Failed to acquire ephemeral port")));
        return;
      }
      const { port } = addr;
      server.close((err) => {
        if (err) reject(err);
        else resolve(port);
      });
    });
  });
}

export function createTempWorkspace(prefix = "tse-e2e-"): {
  dir: string;
  dbPath: string;
  cleanup: () => void;
} {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const dbPath = path.join(dir, "test-tactical-stats.db");
  const cleanup = () => {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // Best-effort temp cleanup on Windows file locks
    }
  };
  return { dir, dbPath, cleanup };
}

export function runCommand(
  command: string,
  args: string[],
  options: {
    cwd?: string;
    env?: Record<string, string | undefined>;
    timeoutMs?: number;
  } = {}
): Promise<CliResult> {
  return new Promise((resolve, reject) => {
    const mergedEnv: NodeJS.ProcessEnv = { ...process.env };
    if (options.env) {
      for (const [k, v] of Object.entries(options.env)) {
        if (v === undefined) {
          delete mergedEnv[k];
        } else {
          mergedEnv[k] = v;
        }
      }
    }

    const useShell = process.platform === "win32" && command.toLowerCase().endsWith(".cmd");
    const child = spawn(command, args, {
      cwd: options.cwd ?? getProjectRoot(),
      env: mergedEnv,
      shell: useShell,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let settled = false;

    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        killProcessTree(child);
        reject(
          new Error(
            `Command timed out after ${options.timeoutMs ?? 60_000}ms: ${command} ${args.join(" ")}\nSTDOUT:\n${stdout}\nSTDERR:\n${stderr}`
          )
        );
      }
    }, options.timeoutMs ?? 60_000);

    child.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf-8");
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf-8");
    });

    child.on("error", (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        reject(err);
      }
    });

    child.on("close", (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        resolve({ exitCode: code, stdout, stderr });
      }
    });
  });
}

export function runIngestCli(options: {
  args: string[];
  dbPath: string;
  cwd?: string;
  projectRoot?: string;
  timeoutMs?: number;
}): Promise<CliResult> {
  const root = options.projectRoot ?? getProjectRoot();
  const tsxBin = path.join(
    root,
    "node_modules",
    ".bin",
    process.platform === "win32" ? "tsx.cmd" : "tsx"
  );
  const tsconfigPath = path.join(root, "tsconfig.json");
  const scriptPath = path.join(root, "scripts", "ingest-cricsheet.ts");

  return runCommand(
    tsxBin,
    ["--tsconfig", tsconfigPath, scriptPath, ...options.args],
    {
      cwd: options.cwd ?? root,
      env: {
        SQLITE_DB_PATH: options.dbPath,
        GOOGLE_API_KEY: undefined,
      },
      timeoutMs: options.timeoutMs ?? 45_000,
    }
  );
}

export function killProcessTree(proc: ChildProcess): void {
  if (!proc.pid) return;
  try {
    if (process.platform === "win32") {
      spawn("taskkill", ["/pid", String(proc.pid), "/T", "/F"], {
        windowsHide: true,
        stdio: "ignore",
      });
    } else {
      proc.kill("SIGKILL");
    }
  } catch {
    // Ignore kill errors if process already exited
  }
}

export async function startNextServer(options: {
  projectRoot?: string;
  dbPath?: string;
  googleApiKey?: string;
  timeoutMs?: number;
} = {}): Promise<ServerHandle> {
  if (activeTransportMode === "in-process") {
    const id = nextInProcessId++;
    const baseUrl = `in-process://server-${id}`;
    registerInProcessTarget(baseUrl, {
      dbPath: options.dbPath,
      googleApiKey: options.googleApiKey,
    });
    return {
      baseUrl,
      port: 0,
      getLogs: () => ({ stdout: "", stderr: "" }),
      stop: async () => {
        inProcessTargets.delete(baseUrl);
        const { closeDb } = await import("../../../src/lib/db");
        const { invalidatePlayerCache } = await import("../../../src/lib/players");
        await closeDb();
        invalidatePlayerCache();
      },
    };
  }

  const root = options.projectRoot ?? getProjectRoot();
  if (!hasNextBuild(root)) {
    throw new Error(
      `Next.js production build (.next/BUILD_ID) not found in ${root}. Run "npm.cmd run build" before running E2E server tests.`
    );
  }

  const port = await getFreePort();
  const nextBin = path.join(
    root,
    "node_modules",
    ".bin",
    process.platform === "win32" ? "next.cmd" : "next"
  );

  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PORT: String(port),
    HOSTNAME: "127.0.0.1",
  };

  if (options.dbPath !== undefined) {
    env.SQLITE_DB_PATH = options.dbPath;
  }
  if (options.googleApiKey !== undefined) {
    env.GOOGLE_API_KEY = options.googleApiKey;
  } else {
    delete env.GOOGLE_API_KEY;
  }

  const useShell = process.platform === "win32" && nextBin.toLowerCase().endsWith(".cmd");
  const proc = spawn(nextBin, ["start", "-H", "127.0.0.1", "-p", String(port)], {
    cwd: root,
    env,
    shell: useShell,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });

  let stdout = "";
  let stderr = "";
  proc.stdout?.on("data", (chunk: Buffer) => {
    stdout += chunk.toString("utf-8");
  });
  proc.stderr?.on("data", (chunk: Buffer) => {
    stderr += chunk.toString("utf-8");
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + (options.timeoutMs ?? 25_000);
  let exitedEarly = false;
  let exitCode: number | null = null;
  proc.once("close", (code) => {
    exitedEarly = true;
    exitCode = code;
  });

  while (Date.now() < deadline) {
    if (exitedEarly) {
      throw new Error(
        `Next.js server exited prematurely with code ${exitCode}.\nSTDOUT:\n${stdout}\nSTDERR:\n${stderr}`
      );
    }
    try {
      const res = await fetch(`${baseUrl}/api/health`, {
        signal: AbortSignal.timeout(1500),
      });
      // Either 200 (connected) or 503 (intentionally disconnected DB test) means HTTP server is listening!
      if (res.status === 200 || res.status === 503) {
        return {
          baseUrl,
          port,
          getLogs: () => ({ stdout, stderr }),
          stop: async () => {
            killProcessTree(proc);
            await new Promise((r) => setTimeout(r, 300));
          },
        };
      }
    } catch {
      // Server still booting
    }
    await new Promise((r) => setTimeout(r, 250));
  }

  killProcessTree(proc);
  throw new Error(
    `Timed out waiting for Next.js server at ${baseUrl}.\nSTDOUT:\n${stdout}\nSTDERR:\n${stderr}`
  );
}
