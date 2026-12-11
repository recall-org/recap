import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const recall = fs.realpathSync(process.argv[2]);
const binaryName = process.platform === "win32" ? "recall-recap.exe" : "recall-recap";
const binary = path.resolve(process.argv[3] ?? path.join(root, "dist/extension", binaryName));
const version = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version;
const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "recap-extension-"));
const env = {
  HOME: sandbox,
  USERPROFILE: sandbox,
  APPDATA: path.join(sandbox, "roaming"),
  LOCALAPPDATA: path.join(sandbox, "local"),
  XDG_DATA_HOME: path.join(sandbox, "data"),
  XDG_CONFIG_HOME: path.join(sandbox, "config"),
  XDG_CACHE_HOME: path.join(sandbox, "cache"),
  PATH: "",
  ...(process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {})
};

function run(command, args) {
  const result = spawnSync(command, args, { cwd: sandbox, env, encoding: "utf8", timeout: 30_000, maxBuffer: 8 * 1024 * 1024 });
  assert.equal(result.status, 0, `${command}: ${result.error ?? result.stderr}`);
  return result.stdout;
}

let server;
let windowsJunction;
try {
  const manifest = JSON.parse(run(binary, ["--recall-extension-manifest"]));
  assert.deepEqual(manifest, { name: "recap", version, protocol: 2, min_recall: "1.0.0" });
  assert.equal(run(binary, ["--version"]).trim(), version);
  assert.equal(JSON.parse(run(binary, ["--demo", "--json"])).mode, "demo");
  assert.deepEqual(fs.readdirSync(sandbox), [], "Manifest, version, and demo JSON commands must not write files");

  if (process.platform === "win32") {
    assert.equal(process.env.GITHUB_ACTIONS, "true", "Windows host verification runs only on a disposable GitHub-hosted runner");
    assert.equal(process.env.RUNNER_ENVIRONMENT, "github-hosted", "Windows host verification requires a disposable GitHub-hosted runner");
    const powershell = path.join(process.env.SystemRoot, "System32/WindowsPowerShell/v1.0/powershell.exe");
    const folder = spawnSync(powershell, ["-NoProfile", "-Command",
      "[Console]::OutputEncoding = [Text.Encoding]::UTF8\n[Environment]::GetFolderPath('ApplicationData')"
    ], { cwd: sandbox, env, encoding: "utf8", timeout: 30_000 });
    assert.equal(folder.status, 0, folder.error?.message ?? folder.stderr);
    const roaming = folder.stdout.trim();
    assert.ok(path.isAbsolute(roaming), "Windows must report its roaming data directory");
    const hostDirectory = path.join(roaming, "recall");
    const isolatedDirectory = path.join(env.APPDATA, "recall");
    if (hostDirectory.toLowerCase() !== isolatedDirectory.toLowerCase()) {
      assert.equal(fs.lstatSync(hostDirectory, { throwIfNoEntry: false }), undefined,
        "Windows host verification requires a fresh profile without an existing Recall directory");
      fs.mkdirSync(isolatedDirectory, { recursive: true });
      fs.symlinkSync(isolatedDirectory, hostDirectory, "junction");
      windowsJunction = hostDirectory;
      assert.equal(fs.realpathSync(hostDirectory), fs.realpathSync(isolatedDirectory));
    }
  }

  const info = JSON.parse(run(recall, ["info", "--format", "json"]));
  assert.equal(info.protocol_version, 2);
  const dataDirectory = process.platform === "darwin" ? path.join(sandbox, "Library/Application Support")
    : process.platform === "win32" ? env.APPDATA : env.XDG_DATA_HOME;
  const database = path.join(dataDirectory, "recall/recall.db");
  assert.ok(fs.existsSync(database), "Recall must use the isolated database");
  const extensionRoot = path.join(path.dirname(database), "extensions");
  const packageDir = path.join(extensionRoot, "packages/recap", version);
  fs.mkdirSync(packageDir, { recursive: true });
  fs.copyFileSync(binary, path.join(packageDir, binaryName));
  fs.chmodSync(path.join(packageDir, binaryName), 0o755);
  fs.mkdirSync(path.join(extensionRoot, "bin"), { recursive: true });
  fs.copyFileSync(binary, path.join(extensionRoot, "bin", binaryName));
  fs.chmodSync(path.join(extensionRoot, "bin", binaryName), 0o755);
  fs.writeFileSync(path.join(packageDir, "manifest.json"), JSON.stringify(manifest));
  fs.writeFileSync(path.join(extensionRoot, "installed.json"), JSON.stringify({
    schema: 1, extensions: { recap: { version, description: "Local AI coding year-in-review" } }
  }));
  assert.match(run(recall, ["--help"]), /recap/);
  assert.equal(run(recall, ["recap", "--version"]).trim(), version);

  const fixture = path.join(sandbox, "session.jsonl");
  const timestamp = Date.UTC(2026, 4, 15, 12);
  fs.writeFileSync(fixture, `${JSON.stringify({
    schema_version: 7,
    record_type: "session",
    session: {
      source: "codex", source_id: "recap-extension-fixture", title: "Recap extension fixture",
      repo_slug: "demo-org/recap-fixture", started_at: timestamp, updated_at: timestamp + 60, message_count: 1
    },
    messages: [{ seq: 0, role: "user", timestamp, content: "Build the synthetic recap report" }],
    usage_events: [{
      event_key: "recap-fixture-usage", event_seq: 0, timestamp, model: "demo-model", provider: "demo",
      input_tokens: 120, output_tokens: 30, cache_read_tokens: 0, cache_write_tokens: 0,
      reasoning_tokens: 0, token_source: "observed"
    }]
  })}\n`);
  run(recall, ["import", fixture]);
  const before = fs.readFileSync(database);
  const payload = JSON.parse(run(recall, ["recap", "--year", "2026", "--json"]));
  const persona = payload.personas[payload.default_persona];
  assert.equal(payload.schema_version, 1);
  assert.equal(payload.mode, "local");
  assert.equal(persona.year, 2026);
  assert.equal(persona.total_sessions, 1);
  assert.equal(persona.total_tokens, 150);
  assert.equal(persona.monthly_tokens.length, 12);
  assert.equal(persona.hourly_sessions.length, 24);
  assert.deepEqual(fs.readFileSync(database), before, "Recap must not change the Recall database");
  const html = path.join(sandbox, "report.html");
  run(recall, ["recap", "--year", "2026", "--out", html, "--lang", "en"]);
  assert.match(fs.readFileSync(html, "utf8"), /<html lang="en"/);

  server = spawn(binary, ["--demo", "--no-open"], { cwd: sandbox, env, stdio: ["ignore", "pipe", "pipe"] });
  const url = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Preview did not start")), 20_000);
    let output = "";
    server.on("error", reject);
    server.on("exit", (code) => { clearTimeout(timer); reject(new Error(`Preview exited: ${code}`)); });
    server.stdout.on("data", (chunk) => {
      output += chunk;
      const match = output.match(/http:\/\/127\.0\.0\.1:\d+\//);
      if (match) { clearTimeout(timer); resolve(match[0]); }
    });
  });
  const response = await fetch(url);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /id="recap-shell"/);
  process.stdout.write("Extension proof: manifest, standalone demo, managed Recall dispatch, 1 session / 150 tokens, read-only database, HTML export, and loopback preview passed with empty PATH.\n");
} finally {
  if (server && server.exitCode === null) {
    const exited = once(server, "exit");
    server.kill();
    await exited;
  }
  if (windowsJunction) {
    fs.unlinkSync(windowsJunction);
  }
  fs.rmSync(sandbox, { recursive: true, force: true });
}
