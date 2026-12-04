import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { collectLocalRecap, usageJsonToPersonaData } from "../../src/collector/index.js";
import { PAYLOAD_SCHEMA_VERSION, type RewindPayload } from "../../src/contracts/payload.js";
import { createCollectorFixture } from "../collector/fixtures.js";

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(TEST_DIR, "../../..");
const CLI_PATH = path.join(REPO_ROOT, "dist/src/cli.js");

function assertRecord(value: unknown, label: string): Record<string, unknown> {
  assert.equal(typeof value, "object", `${label} must be an object`);
  assert.notEqual(value, null, `${label} must not be null`);
  assert.equal(Array.isArray(value), false, `${label} must not be an array`);
  return value as Record<string, unknown>;
}

function assertString(value: unknown, label: string): void {
  assert.equal(typeof value, "string", `${label} must be a string`);
}

function assertFiniteNumber(value: unknown, label: string): void {
  assert.equal(typeof value, "number", `${label} must be a number`);
  assert.ok(Number.isFinite(value), `${label} must be finite`);
}

function assertStringArray(value: unknown, label: string): void {
  assert.ok(Array.isArray(value), `${label} must be an array`);
  value.forEach((item, idx) => assertString(item, `${label}[${idx}]`));
}

function assertFixedNumberArray(value: unknown, expectedLength: number, label: string): void {
  assert.ok(Array.isArray(value), `${label} must be an array`);
  assert.equal(value.length, expectedLength, `${label} must have length ${expectedLength}`);
  value.forEach((item, idx) => assertFiniteNumber(item, `${label}[${idx}]`));
}

function assertPromptEcho(value: unknown, label: string): void {
  const rec = assertRecord(value, label);
  for (const key of ["date", "time", "source", "text", "session_id", "project"]) {
    assertString(rec[key], `${label}.${key}`);
  }
}

function assertV1PersonaContract(raw: unknown, mode: "local" | "demo", label: string): void {
  const persona = assertRecord(raw, label);

  for (const key of ["label", "date_window"]) {
    assertString(persona[key], `${label}.${key}`);
  }
  assert.ok(
    persona.coverage_warning === null || typeof persona.coverage_warning === "string",
    `${label}.coverage_warning must be string or null`
  );
  for (const key of [
    "year",
    "total_sessions",
    "active_days",
    "longest_streak",
    "agents_count",
    "hosts_count",
    "parent_links",
    "night_share_pct",
    "cache_reuse_pct",
    "total_tokens",
    "core_skills",
    "occasional_skills"
  ]) {
    assertFiniteNumber(persona[key], `${label}.${key}`);
  }

  const tb = assertRecord(persona.token_breakdown, `${label}.token_breakdown`);
  for (const key of [
    "total_tokens",
    "input_tokens",
    "output_tokens",
    "cache_read_tokens",
    "cache_write_tokens",
    "reasoning_tokens",
    "models_count"
  ]) {
    assertFiniteNumber(tb[key], `${label}.token_breakdown.${key}`);
  }

  assert.ok(Array.isArray(persona.top_sources), `${label}.top_sources must be an array`);
  persona.top_sources.forEach((entry, idx) => {
    const rec = assertRecord(entry, `${label}.top_sources[${idx}]`);
    assertString(rec.source, `${label}.top_sources[${idx}].source`);
    for (const key of ["sessions", "messages", "tokens", "input_tokens", "output_tokens", "cache_read_tokens"]) {
      assertFiniteNumber(rec[key], `${label}.top_sources[${idx}].${key}`);
    }
  });

  assert.ok(Array.isArray(persona.favorite_models), `${label}.favorite_models must be an array`);
  persona.favorite_models.forEach((entry, idx) => {
    const rec = assertRecord(entry, `${label}.favorite_models[${idx}]`);
    assertString(rec.model, `${label}.favorite_models[${idx}].model`);
    assertString(rec.provider, `${label}.favorite_models[${idx}].provider`);
    for (const key of ["tokens", "input_tokens", "output_tokens", "cache_read_tokens", "sessions", "events"]) {
      assertFiniteNumber(rec[key], `${label}.favorite_models[${idx}].${key}`);
    }
    assertStringArray(rec.sources, `${label}.favorite_models[${idx}].sources`);
  });

  assert.ok(Array.isArray(persona.quarterly_mix), `${label}.quarterly_mix must be an array`);
  if (mode === "local") {
    assert.equal(persona.quarterly_mix.length, 4, `${label}.quarterly_mix must have 4 quarters`);
  }
  persona.quarterly_mix.forEach((entry, idx) => {
    const rec = assertRecord(entry, `${label}.quarterly_mix[${idx}]`);
    assertString(rec.quarter, `${label}.quarterly_mix[${idx}].quarter`);
    assert.ok((rec.quarter as string).length > 0, `${label}.quarterly_mix[${idx}].quarter must be non-empty`);
    if (mode === "local") {
      assert.equal(rec.quarter, `Q${idx + 1}`, `${label}.quarterly_mix[${idx}].quarter`);
    }
    assertFiniteNumber(rec.total_sessions, `${label}.quarterly_mix[${idx}].total_sessions`);
    assert.ok(Array.isArray(rec.top), `${label}.quarterly_mix[${idx}].top must be an array`);
    rec.top.forEach((share, sIdx) => {
      const sRec = assertRecord(share, `${label}.quarterly_mix[${idx}].top[${sIdx}]`);
      assertString(sRec.source, `${label}.quarterly_mix[${idx}].top[${sIdx}].source`);
      assertFiniteNumber(sRec.sessions, `${label}.quarterly_mix[${idx}].top[${sIdx}].sessions`);
      assertFiniteNumber(sRec.pct, `${label}.quarterly_mix[${idx}].top[${sIdx}].pct`);
    });
  });

  assertPromptEcho(persona.first_prompt, `${label}.first_prompt`);
  assertPromptEcho(persona.latest_prompt, `${label}.latest_prompt`);

  assert.ok(Array.isArray(persona.prompt_compression), `${label}.prompt_compression must be an array`);
  if (mode === "local") {
    assert.equal(persona.prompt_compression.length, 4, `${label}.prompt_compression must have 4 quarters`);
  }
  persona.prompt_compression.forEach((entry, idx) => {
    const rec = assertRecord(entry, `${label}.prompt_compression[${idx}]`);
    assertString(rec.quarter, `${label}.prompt_compression[${idx}].quarter`);
    assert.ok((rec.quarter as string).length > 0, `${label}.prompt_compression[${idx}].quarter must be non-empty`);
    if (mode === "local") {
      assert.equal(rec.quarter, `Q${idx + 1}`, `${label}.prompt_compression[${idx}].quarter`);
    }
    assertFiniteNumber(rec.median_chars, `${label}.prompt_compression[${idx}].median_chars`);
    assertFiniteNumber(rec.samples, `${label}.prompt_compression[${idx}].samples`);
  });

  assert.ok(Array.isArray(persona.top_catchphrases), `${label}.top_catchphrases must be an array`);
  persona.top_catchphrases.forEach((entry, idx) => {
    const rec = assertRecord(entry, `${label}.top_catchphrases[${idx}]`);
    assertString(rec.text, `${label}.top_catchphrases[${idx}].text`);
    assertString(rec.top_source, `${label}.top_catchphrases[${idx}].top_source`);
    for (const key of ["count", "top_source_pct", "night_count"]) {
      assertFiniteNumber(rec[key], `${label}.top_catchphrases[${idx}].${key}`);
    }
  });

  assert.ok(Array.isArray(persona.night_catchphrases), `${label}.night_catchphrases must be an array`);
  persona.night_catchphrases.forEach((entry, idx) => {
    const rec = assertRecord(entry, `${label}.night_catchphrases[${idx}]`);
    assertString(rec.text, `${label}.night_catchphrases[${idx}].text`);
    assertString(rec.top_source, `${label}.night_catchphrases[${idx}].top_source`);
    assertFiniteNumber(rec.count, `${label}.night_catchphrases[${idx}].count`);
    assertFiniteNumber(rec.total_count, `${label}.night_catchphrases[${idx}].total_count`);
  });

  const night = assertRecord(persona.longest_night, `${label}.longest_night`);
  for (const key of ["date", "window", "duration_label", "project"]) {
    assertString(night[key], `${label}.longest_night.${key}`);
  }
  for (const key of ["duration_min", "sessions", "messages"]) {
    assertFiniteNumber(night[key], `${label}.longest_night.${key}`);
  }
  assertStringArray(night.agents, `${label}.longest_night.agents`);
  assert.ok(Array.isArray(night.beats), `${label}.longest_night.beats must be an array`);
  night.beats.forEach((beat, idx) => {
    const bRec = assertRecord(beat, `${label}.longest_night.beats[${idx}]`);
    for (const key of ["time", "source", "snippet", "session_id"]) {
      assertString(bRec[key], `${label}.longest_night.beats[${idx}].${key}`);
    }
    assertFiniteNumber(bRec.events, `${label}.longest_night.beats[${idx}].events`);
  });

  assert.ok(Array.isArray(persona.lost_prototypes), `${label}.lost_prototypes must be an array`);
  persona.lost_prototypes.forEach((entry, idx) => {
    const rec = assertRecord(entry, `${label}.lost_prototypes[${idx}]`);
    for (const key of ["project", "date_range", "opening_prompt", "last_session_id"]) {
      assertString(rec[key], `${label}.lost_prototypes[${idx}].${key}`);
    }
    for (const key of ["days_dormant", "sessions", "messages"]) {
      assertFiniteNumber(rec[key], `${label}.lost_prototypes[${idx}].${key}`);
    }
    assertStringArray(rec.sources, `${label}.lost_prototypes[${idx}].sources`);
  });

  assert.ok(Array.isArray(persona.operator_corrections), `${label}.operator_corrections must be an array`);
  persona.operator_corrections.forEach((entry, idx) => {
    const rec = assertRecord(entry, `${label}.operator_corrections[${idx}]`);
    for (const key of ["id", "text", "source", "date", "session_id"]) {
      assertString(rec[key], `${label}.operator_corrections[${idx}].${key}`);
    }
    assertFiniteNumber(rec.seq, `${label}.operator_corrections[${idx}].seq`);
  });

  assert.ok(Array.isArray(persona.unfinished_q4), `${label}.unfinished_q4 must be an array`);
  persona.unfinished_q4.forEach((entry, idx) => {
    const rec = assertRecord(entry, `${label}.unfinished_q4[${idx}]`);
    for (const key of ["project", "date", "source", "title", "session_id"]) {
      assertString(rec[key], `${label}.unfinished_q4[${idx}].${key}`);
    }
    assertFiniteNumber(rec.messages, `${label}.unfinished_q4[${idx}].messages`);
  });

  const hardest = assertRecord(persona.hardest_file, `${label}.hardest_file`);
  for (const key of ["repo", "file", "ext", "span"]) {
    assertString(hardest[key], `${label}.hardest_file.${key}`);
  }
  assertFiniteNumber(hardest.agents, `${label}.hardest_file.agents`);
  assertFiniteNumber(hardest.sessions, `${label}.hardest_file.sessions`);

  assertFixedNumberArray(persona.monthly_sessions, 12, `${label}.monthly_sessions`);
  assertFixedNumberArray(persona.monthly_tokens, 12, `${label}.monthly_tokens`);
  assertFixedNumberArray(persona.hourly_sessions, 24, `${label}.hourly_sessions`);

  const heatmap = assertRecord(persona.daily_heatmap, `${label}.daily_heatmap`);
  for (const [day, pair] of Object.entries(heatmap)) {
    assert.match(day, /^\d{4}-\d{2}-\d{2}$/, `${label}.daily_heatmap key must be YYYY-MM-DD`);
    assertFixedNumberArray(pair, 2, `${label}.daily_heatmap[${day}]`);
  }

  assert.ok(Array.isArray(persona.top_repos), `${label}.top_repos must be an array`);
  persona.top_repos.forEach((entry, idx) => {
    const rec = assertRecord(entry, `${label}.top_repos[${idx}]`);
    assertString(rec.repo, `${label}.top_repos[${idx}].repo`);
    assertFiniteNumber(rec.sessions, `${label}.top_repos[${idx}].sessions`);
    assertFiniteNumber(rec.agents, `${label}.top_repos[${idx}].agents`);
  });

  const commitNight = assertRecord(persona.commit_night_stat, `${label}.commit_night_stat`);
  for (const key of ["night", "total", "pct"]) {
    assertFiniteNumber(commitNight[key], `${label}.commit_night_stat.${key}`);
  }
}

function assertV1RewindPayloadContract(raw: unknown): RewindPayload {
  const payload = assertRecord(raw, "payload");
  assert.equal(PAYLOAD_SCHEMA_VERSION, 1, "PAYLOAD_SCHEMA_VERSION must equal 1");
  assert.equal(payload.schema_version, 1, "payload.schema_version must equal 1");
  assert.ok(payload.mode === "local" || payload.mode === "demo", "payload.mode must be local or demo");
  assertString(payload.default_persona, "payload.default_persona");
  assert.ok((payload.default_persona as string).length > 0, "payload.default_persona must be non-empty");
  assertFiniteNumber(payload.extracted_seconds, "payload.extracted_seconds");
  assert.ok((payload.extracted_seconds as number) >= 0, "payload.extracted_seconds must be non-negative");

  const personas = assertRecord(payload.personas, "payload.personas");
  const defaultKey = payload.default_persona as string;
  assert.ok(
    Object.prototype.hasOwnProperty.call(personas, defaultKey),
    `payload.personas must contain default_persona "${defaultKey}"`
  );
  const mode = payload.mode as "local" | "demo";
  for (const [key, persona] of Object.entries(personas)) {
    assertV1PersonaContract(persona, mode, `payload.personas.${key}`);
  }

  return raw as RewindPayload;
}

test("CLI --demo --json emits pure stdout conforming to v1 RewindPayload contract", () => {
  const res = spawnSync(process.execPath, [CLI_PATH, "--demo", "--json"], { encoding: "utf8" });
  assert.equal(res.status, 0, res.stderr);
  assert.equal(res.stderr, "");
  const parsed = JSON.parse(res.stdout) as unknown;
  const payload = assertV1RewindPayloadContract(parsed);
  assert.equal(payload.mode, "demo");
  assert.ok(Object.keys(payload.personas).length >= 1);
});

test("CLI --sync --json keeps stdout pure and scrubs secrets across full local pipeline", async () => {
  const fx = await createCollectorFixture();
  const shimPath = path.join(fx.dir, "noisy-recall.mjs");
  const syncMarkerPath = path.join(fx.dir, "sync-invoked.marker");
  const shimScript = `#!/usr/bin/env node
import fs from "node:fs";
import { spawnSync } from "node:child_process";
const args = process.argv.slice(2);
if (args.includes("--sync")) {
  fs.writeFileSync(${JSON.stringify(syncMarkerPath)}, "1");
  process.stderr.write("Syncing 42 local sessions...\\n");
}
const child = spawnSync(${JSON.stringify(fx.binPath)}, args, { stdio: "inherit" });
process.exit(child.status ?? 1);
`;
  fs.writeFileSync(shimPath, shimScript, { mode: 0o755 });
  fs.chmodSync(shimPath, 0o755);

  try {
    const res = spawnSync(process.execPath, [CLI_PATH, "--year", "2026", "--sync", "--json"], {
      encoding: "utf8",
      env: { ...process.env, RECALL_BIN: shimPath, RECALL_DB_PATH: fx.dbPath }
    });
    assert.equal(res.status, 0, res.stderr);
    assert.equal(fs.existsSync(syncMarkerPath), true, "Expected --sync to reach recall binary");
    assert.equal(res.stdout.includes("Syncing 42"), false);
    const parsed = JSON.parse(res.stdout) as unknown;
    const payload = assertV1RewindPayloadContract(parsed);
    assert.equal(payload.mode, "local");
    assert.equal(payload.default_persona, "local");
    for (const secret of fx.sampleSecrets) {
      assert.equal(res.stdout.includes(secret), false, `Expected secret ${secret} to be scrubbed from --json stdout`);
    }
    assert.equal(/\/Users\/alice\b/i.test(res.stdout), false, "Expected home username to be scrubbed from --json stdout");
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test("empty-year local collection and usage.json fallback preserve non-null v1 sentinels", async () => {
  const fx = await createCollectorFixture();
  try {
    const emptyYearPayload = await collectLocalRecap({
      year: 2020,
      recallBin: fx.binPath,
      disableSqlite: true
    });
    const validatedEmpty = assertV1RewindPayloadContract(emptyYearPayload);
    const emptyPersona = validatedEmpty.personas[validatedEmpty.default_persona];
    assert.equal(emptyPersona.total_sessions, 0);
    assert.equal(emptyPersona.longest_night.sessions, 0);
    assert.equal(emptyPersona.hardest_file.file, "");
    assert.equal(emptyPersona.first_prompt.text, "");
    assert.equal(emptyPersona.latest_prompt.text, "");
    assert.equal(emptyPersona.commit_night_stat.total, 0);
    assert.equal(emptyPersona.top_catchphrases.length, 0);

    const usagePersona = usageJsonToPersonaData(
      { summary: { sessions: 0, tokens: { total_tokens: 0 } }, daily: [], monthly: [] },
      { year: 2026 }
    );
    assertV1RewindPayloadContract({
      schema_version: PAYLOAD_SCHEMA_VERSION,
      mode: "local",
      default_persona: "local-upload",
      extracted_seconds: 0,
      personas: { "local-upload": usagePersona }
    });
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});
