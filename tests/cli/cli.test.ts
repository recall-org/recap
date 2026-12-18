import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { PAYLOAD_SCHEMA_VERSION, type RewindPayload } from "../../src/contracts/payload.js";

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(TEST_DIR, "../../..");
const CLI_PATH = path.join(REPO_ROOT, "dist/src/cli.js");
const PKG_VERSION = (
  JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "package.json"), "utf8")) as { version: string }
).version;

function createFakeRecallFixture(): { dir: string; binPath: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "recap-cli-test-"));
  const ts = new Date(2026, 4, 15, 10, 30, 0, 0).getTime();
  const data = {
    info: { protocol_version: 2, sources: [] },
    usage: {
      summary: {
        events: 10,
        sessions: 2,
        sources: 1,
        models: 1,
        tokens: {
          input_tokens: 1000,
          output_tokens: 500,
          cache_read_tokens: 3500,
          cache_write_tokens: 0,
          reasoning_tokens: 0,
          total_tokens: 5000
        }
      },
      by_source: [
        {
          source: "codex",
          sessions: 2,
          events: 10,
          tokens: {
            input_tokens: 1000,
            output_tokens: 500,
            cache_read_tokens: 3500,
            cache_write_tokens: 0,
            reasoning_tokens: 0,
            total_tokens: 5000
          }
        }
      ],
      by_model: [
        {
          source: "codex",
          provider: "openai",
          model: "gpt-5.3-codex",
          sessions: 2,
          events: 10,
          tokens: {
            input_tokens: 1000,
            output_tokens: 500,
            cache_read_tokens: 3500,
            cache_write_tokens: 0,
            reasoning_tokens: 0,
            total_tokens: 5000
          }
        }
      ],
      daily: [
        {
          period: "2026-05-15",
          sessions: 2,
          events: 10,
          tokens: {
            input_tokens: 1000,
            output_tokens: 500,
            cache_read_tokens: 3500,
            cache_write_tokens: 0,
            reasoning_tokens: 0,
            total_tokens: 5000
          }
        }
      ],
      monthly: [
        {
          period: "2026-05",
          sessions: 2,
          events: 10,
          tokens: {
            input_tokens: 1000,
            output_tokens: 500,
            cache_read_tokens: 3500,
            cache_write_tokens: 0,
            reasoning_tokens: 0,
            total_tokens: 5000
          }
        }
      ]
    },
    sessions: [
      {
        id: "cli-s1",
        source: "codex",
        title: "Verify CLI pipeline",
        repo_slug: "demo-org/cli-kit",
        started_at: ts,
        updated_at: ts + 600_000,
        message_count: 8,
        topology: { parents: [], thread_role: "primary" }
      }
    ]
  };
  const dataPath = path.join(dir, "fixture.json");
  fs.writeFileSync(dataPath, JSON.stringify(data));

  const binPath = path.join(dir, "fake-recall.mjs");
  const script = `#!/usr/bin/env node
import fs from "node:fs";
const args = process.argv.slice(2);
const fx = JSON.parse(fs.readFileSync(${JSON.stringify(dataPath)}, "utf8"));
if (args[0] === "info") { process.stdout.write(JSON.stringify(fx.info)); process.exit(0); }
if (args[0] === "export") {
  process.stdout.write(fx.sessions.map(session => JSON.stringify({session, message_previews: [], event_files: [], skills: []})).join("\\n"));
  process.exit(0);
}
if (args[0] === "usage") { process.stdout.write(JSON.stringify(fx.usage)); process.exit(0); }
if (args[0] === "session" && args[1] === "list") {
  process.stdout.write(fx.sessions.map((s) => JSON.stringify(s)).join("\\n") + "\\n");
  process.exit(0);
}
if (args[0] === "session" && args[1] === "show") {
  process.stdout.write(JSON.stringify({ session: fx.sessions[0], messages: [{ role: "user", content: "Ship CLI recap", seq: 1, timestamp: ${ts} }] }));
  process.exit(0);
}
process.exit(2);
`;
  fs.writeFileSync(binPath, script, { mode: 0o755 });
  fs.chmodSync(binPath, 0o755);
  return { dir, binPath };
}

test("CLI --version, --help, and invalid flags behave as documented", () => {
  const ver = spawnSync(process.execPath, [CLI_PATH, "--version"], { encoding: "utf8" });
  assert.equal(ver.status, 0);
  assert.equal(ver.stdout.trim(), PKG_VERSION);

  const help = spawnSync(process.execPath, [CLI_PATH, "--help"], { encoding: "utf8" });
  assert.equal(help.status, 0);
  for (const flag of ["--year", "--port", "--no-open", "--sync", "--out", "--json", "--lang", "--demo"]) {
    assert.ok(help.stdout.includes(flag), `Expected help to list ${flag}`);
  }

  const badLang = spawnSync(process.execPath, [CLI_PATH, "--lang", "fr"], { encoding: "utf8" });
  assert.equal(badLang.status, 2);
  assert.match(badLang.stderr, /--lang/);

  const badYear = spawnSync(process.execPath, [CLI_PATH, "--year", "abc"], { encoding: "utf8" });
  assert.equal(badYear.status, 2);
  assert.match(badYear.stderr, /--year/);
});

test("CLI prints install guidance when recall binary is missing", () => {
  const missingBin = path.join(os.tmpdir(), `missing-recall-${Date.now()}`);
  const res = spawnSync(process.execPath, [CLI_PATH, "--json"], {
    encoding: "utf8",
    env: { ...process.env, RECALL_BIN: missingBin }
  });
  assert.equal(res.status, 1);
  assert.equal(res.stdout, "");
  assert.match(res.stderr, /brew install samzong\/tap\/recall && recall sync --project all/);
});

test("CLI --json and --out work with fake recall CLI and --demo mode", () => {
  const fx = createFakeRecallFixture();
  try {
    const jsonRun = spawnSync(process.execPath, [CLI_PATH, "--year", "2026", "--json"], {
      encoding: "utf8",
      env: { ...process.env, RECALL_BIN: fx.binPath }
    });
    assert.equal(jsonRun.status, 0, jsonRun.stderr);
    const payload = JSON.parse(jsonRun.stdout) as RewindPayload;
    assert.equal(payload.schema_version, PAYLOAD_SCHEMA_VERSION);
    assert.equal(payload.mode, "local");
    assert.equal(payload.personas[payload.default_persona].total_tokens, 5000);

    const outHtmlPath = path.join(fx.dir, "nested", "recap.html");
    const outRun = spawnSync(
      process.execPath,
      [CLI_PATH, "--year", "2026", "--lang", "en", "--out", outHtmlPath],
      {
        encoding: "utf8",
        env: { ...process.env, RECALL_BIN: fx.binPath }
      }
    );
    assert.equal(outRun.status, 0, outRun.stderr);
    const html = fs.readFileSync(outHtmlPath, "utf8");
    assert.ok(html.includes('<html lang="en" data-default-lang="en" data-mode="local">'));
    assert.ok(html.includes("Ship CLI recap"));

    const demoOutPath = path.join(fx.dir, "demo.html");
    const demoRun = spawnSync(
      process.execPath,
      [CLI_PATH, "--demo", "--lang", "en", "--out", demoOutPath],
      {
        encoding: "utf8",
        env: { ...process.env, RECALL_BIN: path.join(fx.dir, "missing") }
      }
    );
    assert.equal(demoRun.status, 0, demoRun.stderr);
    const demoHtml = fs.readFileSync(demoOutPath, "utf8");
    assert.ok(demoHtml.includes('data-mode="demo"'));
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test("CLI preview server binds strictly to 127.0.0.1 and serves /healthz and /index.html", async () => {
  const child = spawn(
    process.execPath,
    [CLI_PATH, "--demo", "--no-open", "--port", "0", "--lang", "en"],
    { stdio: ["ignore", "pipe", "pipe"] }
  );

  let stdoutBuf = "";
  const url = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`Timed out waiting for preview server URL. stdout=${stdoutBuf}`));
    }, 10_000);

    child.stdout.on("data", (chunk: Buffer) => {
      stdoutBuf += chunk.toString("utf8");
      const match = stdoutBuf.match(/(http:\/\/127\.0\.0\.1:\d+\/)/);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`CLI exited prematurely with code ${code}. stdout=${stdoutBuf}`));
    });
  });

  try {
    assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/$/);

    const health = await fetch(`${url}healthz`);
    assert.equal(health.status, 200);
    assert.equal((await health.text()).trim(), "ok");
    assert.equal(health.headers.get("cache-control"), "no-store");

    const indexRes = await fetch(`${url}index.html`);
    assert.equal(indexRes.status, 200);
    assert.equal(indexRes.headers.get("content-type"), "text/html; charset=utf-8");
    assert.equal(indexRes.headers.get("cache-control"), "no-store");
    const body = await indexRes.text();
    assert.ok(body.includes("<!DOCTYPE html>"));
    assert.ok(body.includes('data-mode="demo"'));

    const missingRes = await fetch(`${url}not-found`);
    assert.equal(missingRes.status, 404);

    const methodRes = await fetch(url, { method: "POST" });
    assert.equal(methodRes.status, 405);
  } finally {
    const exitPromise = new Promise<number | null>((resolve) => {
      child.once("exit", (code) => resolve(code));
    });
    child.kill("SIGTERM");
    const exitCode = await exitPromise;
    assert.equal(exitCode, 0);
  }
});
