import { spawn } from "node:child_process";

import type { UsageJsonPayload } from "./usage-json.js";

export interface RecallCliOptions {
  recallBin?: string;
}

export interface RecallSessionListOptions extends RecallCliOptions {
  sync?: boolean;
}

export interface RecallSessionShowOptions extends RecallCliOptions {
  maxChars?: number;
}

export interface RecallInfoSource {
  id?: string;
  label?: string;
  sessions?: number;
  messages?: number;
  range?: unknown;
  error?: string | null;
}

export interface RecallInfoPayload {
  protocol_version?: number;
  db_path?: string;
  database_path?: string;
  paths?: {
    database?: string;
  };
  database?: {
    path?: string;
  };
  remote?: {
    host?: {
      id?: string;
      name?: string;
      revision?: string | number;
    };
  };
  schemas?: {
    database?: number;
    export_record?: number;
  };
  settings?: {
    enabled_sources?: string[];
    time_scope?: string;
  };
  sources?: RecallInfoSource[];
}

export interface RecallSessionLocation {
  directory?: string;
  host?: {
    id?: string;
    name?: string;
  };
  observed_at?: number | string;
}

export interface RecallSessionParent {
  relation?: string;
  source?: string;
  source_id?: string;
  session_id?: string;
}

export interface RecallSessionRecord {
  id: string;
  source: string;
  source_id?: string;
  source_label?: string;
  title?: string;
  custom_title?: string;
  summary?: string;
  snippet?: string;
  project?: string;
  directory?: string;
  repo_name?: string;
  repo_remote?: string;
  repo_slug?: string;
  started_at?: number | string | null;
  updated_at?: number | string | null;
  message_count?: number;
  duration_minutes?: number;
  entrypoint?: string | null;
  locations?: RecallSessionLocation[];
  topology?: {
    parents?: RecallSessionParent[];
    thread_role?: string;
  };
}

export interface RecallSessionMessage {
  role?: string;
  content?: string;
  seq?: number;
  timestamp?: number | string | null;
  origin?: string;
  source_kind?: string | null;
}

export interface RecallSessionShowPayload {
  session?: RecallSessionRecord;
  messages?: RecallSessionMessage[];
}

export class RecallNotFoundError extends Error {
  readonly binary: string;

  constructor(binary: string) {
    super(
      `Recall CLI binary "${binary}" was not found. Install Recall (https:\x2f\x2fgithub.com\x2fsamzong\x2fRecall) or pass --recall-bin / RECALL_BIN.`
    );
    this.name = "RecallNotFoundError";
    this.binary = binary;
  }
}

export class RecallCommandError extends Error {
  readonly command: string;
  readonly exitCode: number | null;
  readonly stderr: string;

  constructor(command: string, exitCode: number | null, stderr: string, detail?: string) {
    const trimmedStderr = stderr.trim();
    const parts = [
      `Recall command failed: ${command}`,
      exitCode !== null ? `(exit code ${exitCode})` : "(spawn/parse error)"
    ];
    if (detail) {
      parts.push(`- ${detail}`);
    }
    if (trimmedStderr.length > 0) {
      parts.push(`- ${trimmedStderr.slice(0, 600)}`);
    }
    super(parts.join(" "));
    this.name = "RecallCommandError";
    this.command = command;
    this.exitCode = exitCode;
    this.stderr = trimmedStderr;
  }
}

export function resolveRecallBin(explicitBin?: string): string {
  const candidate = explicitBin ?? process.env.RECALL_BIN ?? "recall";
  const trimmed = candidate.trim();
  return trimmed.length > 0 ? trimmed : "recall";
}

export function normalizeTimestampMs(value: unknown): number | null {
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value <= 0) {
      return null;
    }
    return value >= 1e12 ? Math.trunc(value) : Math.trunc(value * 1000);
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      return null;
    }
    if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
      const numeric = Number(trimmed);
      if (!Number.isFinite(numeric) || numeric <= 0) {
        return null;
      }
      return numeric >= 1e12 ? Math.trunc(numeric) : Math.trunc(numeric * 1000);
    }
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

const MAX_STDERR_BYTES = 64 * 1024;

function runCommandStdout(bin: string, args: string[]): Promise<string> {
  const commandDisplay = `${bin} ${args.join(" ")}`;
  return new Promise<string>((resolve, reject) => {
    const child = spawn(bin, args, {
      stdio: ["ignore", "pipe", "pipe"]
    });
    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let stderrBytes = 0;
    let settled = false;

    const finishReject = (err: Error): void => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    };

    child.stdout.on("data", (chunk: Buffer) => {
      stdoutChunks.push(chunk);
    });

    child.stderr.on("data", (chunk: Buffer) => {
      if (stderrBytes < MAX_STDERR_BYTES) {
        const remaining = MAX_STDERR_BYTES - stderrBytes;
        stderrChunks.push(chunk.length > remaining ? chunk.subarray(0, remaining) : chunk);
        stderrBytes += chunk.length;
      }
    });

    child.on("error", (err: NodeJS.ErrnoException) => {
      if (err.code === "ENOENT") {
        finishReject(new RecallNotFoundError(bin));
        return;
      }
      finishReject(new RecallCommandError(commandDisplay, null, "", err.message));
    });

    child.on("close", (code) => {
      if (settled) {
        return;
      }
      const stderrText = Buffer.concat(stderrChunks).toString("utf8");
      if (code !== 0) {
        finishReject(new RecallCommandError(commandDisplay, code, stderrText));
        return;
      }
      settled = true;
      resolve(Buffer.concat(stdoutChunks).toString("utf8"));
    });
  });
}

function parseJsonOutput<T>(raw: string, commandDisplay: string): T {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    throw new RecallCommandError(commandDisplay, 0, "", "Empty JSON output");
  }
  try {
    return JSON.parse(trimmed) as T;
  } catch (err) {
    const detail = err instanceof Error ? err.message : "Malformed JSON";
    throw new RecallCommandError(commandDisplay, 0, "", `Invalid JSON output: ${detail}`);
  }
}

export async function runRecallInfo(options?: RecallCliOptions): Promise<RecallInfoPayload> {
  const bin = resolveRecallBin(options?.recallBin);
  const args = ["info", "--format", "json"];
  const raw = await runCommandStdout(bin, args);
  return parseJsonOutput<RecallInfoPayload>(raw, `${bin} ${args.join(" ")}`);
}

export async function runRecallUsage(options?: RecallCliOptions): Promise<UsageJsonPayload> {
  const bin = resolveRecallBin(options?.recallBin);
  const args = ["usage", "--json", "--project", "all", "--time", "all"];
  const raw = await runCommandStdout(bin, args);
  return parseJsonOutput<UsageJsonPayload>(raw, `${bin} ${args.join(" ")}`);
}

export function runRecallSessionList(
  options?: RecallSessionListOptions
): Promise<RecallSessionRecord[]> {
  const bin = resolveRecallBin(options?.recallBin);
  const args = ["session", "list", "--project", "all", "--all", "--format", "jsonl"];
  if (options?.sync === true) {
    args.push("--sync");
  }
  const commandDisplay = `${bin} ${args.join(" ")}`;

  return new Promise<RecallSessionRecord[]>((resolve, reject) => {
    const child = spawn(bin, args, {
      stdio: ["ignore", "pipe", "pipe"]
    });
    const records: RecallSessionRecord[] = [];
    const stderrChunks: Buffer[] = [];
    let stderrBytes = 0;
    let remainder = "";
    let parseError: string | null = null;
    let settled = false;

    const finishReject = (err: Error): void => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    };

    const consumeLine = (line: string): void => {
      const trimmed = line.trim();
      if (trimmed.length === 0 || parseError !== null) {
        return;
      }
      try {
        const parsed = JSON.parse(trimmed) as unknown;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          records.push(parsed as RecallSessionRecord);
        }
      } catch (err) {
        parseError = err instanceof Error ? err.message : "Malformed JSONL row";
      }
    };

    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      remainder += chunk;
      let newlineIndex = remainder.indexOf("\n");
      while (newlineIndex !== -1) {
        const line = remainder.slice(0, newlineIndex);
        remainder = remainder.slice(newlineIndex + 1);
        consumeLine(line);
        newlineIndex = remainder.indexOf("\n");
      }
    });

    child.stderr.on("data", (chunk: Buffer) => {
      if (stderrBytes < MAX_STDERR_BYTES) {
        const remaining = MAX_STDERR_BYTES - stderrBytes;
        stderrChunks.push(chunk.length > remaining ? chunk.subarray(0, remaining) : chunk);
        stderrBytes += chunk.length;
      }
    });

    child.on("error", (err: NodeJS.ErrnoException) => {
      if (err.code === "ENOENT") {
        finishReject(new RecallNotFoundError(bin));
        return;
      }
      finishReject(new RecallCommandError(commandDisplay, null, "", err.message));
    });

    child.on("close", (code) => {
      if (settled) {
        return;
      }
      const stderrText = Buffer.concat(stderrChunks).toString("utf8");
      if (code !== 0) {
        finishReject(new RecallCommandError(commandDisplay, code, stderrText));
        return;
      }
      if (remainder.trim().length > 0) {
        consumeLine(remainder);
      }
      if (parseError !== null) {
        finishReject(
          new RecallCommandError(commandDisplay, code, stderrText, `Invalid JSONL output: ${parseError}`)
        );
        return;
      }
      settled = true;
      resolve(records);
    });
  });
}

export async function runRecallSessionShow(
  id: string,
  options?: RecallSessionShowOptions
): Promise<RecallSessionShowPayload> {
  const bin = resolveRecallBin(options?.recallBin);
  const maxChars = options?.maxChars ?? 2000;
  const args = [
    "session",
    "show",
    "--id",
    id,
    "--format",
    "json",
    "--messages",
    "--max-chars",
    String(maxChars)
  ];
  const raw = await runCommandStdout(bin, args);
  return parseJsonOutput<RecallSessionShowPayload>(raw, `${bin} ${args.join(" ")}`);
}

export async function runRecallSync(options?: RecallCliOptions): Promise<void> {
  const bin = resolveRecallBin(options?.recallBin);
  await runCommandStdout(bin, ["sync"]);
}
