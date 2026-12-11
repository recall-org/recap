#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { getAsset, isSea } from "node:sea";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  RecallCommandError,
  RecallNotFoundError,
  collectLocalRecap
} from "./collector/index.js";
import type { RewindPayload } from "./contracts/payload.js";
import { openBrowserUrl, startPreviewServer } from "./server.js";
import { renderHtmlBundle } from "./web/bundle.js";
import { buildDemoPayload } from "./web/demo-personas.js";

export type CliLang = "zh" | "en";

export interface ParsedCliOptions {
  year: number;
  port: number;
  open: boolean;
  sync: boolean;
  outPath: string | null;
  json: boolean;
  lang: CliLang;
  demo: boolean;
  help: boolean;
  version: boolean;
  extensionManifest: boolean;
}

export class CliUsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CliUsageError";
  }
}

export function readPackageVersion(): string {
  if (isSea()) {
    return (JSON.parse(getAsset("package.json", "utf8")) as { version: string }).version;
  }
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(here, "../../package.json"),
    path.resolve(here, "../package.json")
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        const parsed = JSON.parse(fs.readFileSync(candidate, "utf8")) as { version?: unknown };
        if (typeof parsed.version === "string" && parsed.version.trim().length > 0) {
          return parsed.version.trim();
        }
      }
    } catch {
    }
  }
  return "0.0.0";
}

export function formatHelpText(): string {
  return [
    "Usage: recall-recap [options]",
    "",
    "Generate a local-first AI coding year-in-review story deck, web report, and X share card.",
    "",
    "Options:",
    "  --year <YYYY>    Calendar year to summarize (default: current year)",
    "  --port <N>       Loopback port on 127.0.0.1 (default: 0 for ephemeral)",
    "  --no-open        Do not open the preview URL in a browser",
    "  --sync           Run Recall incremental sync before collecting sessions",
    "  --out <path>     Write a self-contained HTML file to <path> and exit",
    "  --json           Write the RewindPayload JSON to stdout and exit",
    "  --lang <zh|en>   Initial interface language (default: zh)",
    "  --demo           Use synthetic showcase personas without calling recall",
    "  -h, --help       Show this help text",
    "  -v, --version    Show the package version",
    ""
  ].join("\n");
}

function parseStrictInt(raw: string, flagName: string, min: number, max: number): number {
  if (!/^\d+$/.test(raw.trim())) {
    throw new CliUsageError(`Invalid value "${raw}" for ${flagName}. Expected an integer between ${min} and ${max}.`);
  }
  const value = Number.parseInt(raw.trim(), 10);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new CliUsageError(`Value ${value} for ${flagName} is out of range (${min}-${max}).`);
  }
  return value;
}

export function parseCliArgs(argv: string[], now = new Date()): ParsedCliOptions {
  let parsed: ReturnType<typeof parseArgs>;
  try {
    parsed = parseArgs({
      args: argv,
      strict: true,
      allowPositionals: false,
      options: {
        year: { type: "string" },
        port: { type: "string" },
        "no-open": { type: "boolean", default: false },
        sync: { type: "boolean", default: false },
        out: { type: "string" },
        json: { type: "boolean", default: false },
        lang: { type: "string" },
        demo: { type: "boolean", default: false },
        help: { type: "boolean", short: "h", default: false },
        version: { type: "boolean", short: "v", default: false },
        "recall-extension-manifest": { type: "boolean", default: false }
      }
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new CliUsageError(message);
  }

  const values = parsed.values;
  const year =
    typeof values.year === "string"
      ? parseStrictInt(values.year, "--year", 2000, 2100)
      : now.getFullYear();
  const port =
    typeof values.port === "string" ? parseStrictInt(values.port, "--port", 0, 65535) : 0;

  let lang: CliLang = "zh";
  if (typeof values.lang === "string") {
    const normalized = values.lang.trim().toLowerCase();
    if (normalized !== "zh" && normalized !== "en") {
      throw new CliUsageError(`Invalid value "${values.lang}" for --lang. Expected "zh" or "en".`);
    }
    lang = normalized;
  }

  let outPath: string | null = null;
  if (typeof values.out === "string") {
    const trimmed = values.out.trim();
    if (trimmed.length === 0) {
      throw new CliUsageError("Invalid empty path for --out.");
    }
    outPath = trimmed;
  }

  return {
    year,
    port,
    open: values["no-open"] !== true,
    sync: values.sync === true,
    outPath,
    json: values.json === true,
    lang,
    demo: values.demo === true,
    help: values.help === true,
    version: values.version === true,
    extensionManifest: values["recall-extension-manifest"] === true
  };
}

function formatMissingRecallMessage(): string {
  return [
    "Recall CLI was not found on PATH.",
    "Install Recall and index your local sessions first:",
    "  brew install samzong/tap/recall && recall sync --project all",
    "Or preview the showcase without Recall using:",
    "  npx @recall-org/recap --demo",
    ""
  ].join("\n");
}

export interface CliStreams {
  stdout: NodeJS.WritableStream;
  stderr: NodeJS.WritableStream;
}

export async function runCli(
  argv: string[],
  streams: CliStreams = { stdout: process.stdout, stderr: process.stderr }
): Promise<number> {
  let opts: ParsedCliOptions;
  try {
    opts = parseCliArgs(argv);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    streams.stderr.write(`Error: ${msg}\nRun with --help to see supported options.\n`);
    return 2;
  }

  if (opts.extensionManifest) {
    streams.stdout.write(`${JSON.stringify({
      name: "recap",
      version: readPackageVersion(),
      protocol: 2,
      min_recall: "1.0.0"
    })}\n`);
    return 0;
  }

  if (opts.help) {
    streams.stdout.write(formatHelpText());
    return 0;
  }

  if (opts.version) {
    streams.stdout.write(`${readPackageVersion()}\n`);
    return 0;
  }

  let payload: RewindPayload;
  if (opts.demo) {
    payload = buildDemoPayload();
  } else {
    try {
      payload = await collectLocalRecap({
        year: opts.year,
        sync: opts.sync
      });
    } catch (err) {
      if (err instanceof RecallNotFoundError) {
        streams.stderr.write(formatMissingRecallMessage());
        return 1;
      }
      if (err instanceof RecallCommandError) {
        const detail = err.stderr.trim();
        streams.stderr.write(
          `Error: ${err.message}${detail.length > 0 ? `\n${detail}` : ""}\n`
        );
        return 1;
      }
      const message = err instanceof Error ? err.message : String(err);
      streams.stderr.write(`Error: Failed to collect Recall data: ${message}\n`);
      return 1;
    }
  }

  if (opts.json) {
    streams.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    return 0;
  }

  const html = renderHtmlBundle(payload, { defaultLang: opts.lang });

  if (opts.outPath !== null) {
    const resolvedOut = path.resolve(opts.outPath);
    fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
    fs.writeFileSync(resolvedOut, html, "utf8");
    streams.stdout.write(`Wrote recap bundle to ${resolvedOut}\n`);
    return 0;
  }

  const server = await startPreviewServer({ html, port: opts.port });
  streams.stdout.write(`Recall Recap preview ready at ${server.url}\n`);
  streams.stderr.write("Serving strictly on 127.0.0.1. Press Ctrl+C to stop.\n");

  if (opts.open) {
    openBrowserUrl(server.url);
  }

  await new Promise<void>((resolve) => {
    let closing = false;
    const shutdown = () => {
      if (closing) {
        return;
      }
      closing = true;
      process.removeListener("SIGINT", shutdown);
      process.removeListener("SIGTERM", shutdown);
      server.close().then(
        () => resolve(),
        () => resolve()
      );
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  });

  return 0;
}

function isDirectCliExecution(): boolean {
  const entry = process.argv[1];
  if (!entry) {
    return false;
  }
  try {
    return fs.realpathSync(entry) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return path.resolve(entry) === fileURLToPath(import.meta.url);
  }
}

if (isDirectCliExecution()) {
  runCli(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (err) => {
      const message = err instanceof Error ? err.message : String(err);
      process.stderr.write(`Error: ${message}\n`);
      process.exitCode = 1;
    }
  );
}
