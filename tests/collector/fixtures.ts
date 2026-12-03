import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export function localEpochMs(
  year: number,
  monthIndex: number,
  day: number,
  hour: number,
  minute: number
): number {
  return new Date(year, monthIndex, day, hour, minute, 0, 0).getTime();
}

export interface CollectorFixture {
  dir: string;
  binPath: string;
  dbPath: string;
  corruptDbPath: string;
  driftDbPath: string;
  missingDbPath: string;
  sampleSecrets: string[];
}

export async function createCollectorFixture(): Promise<CollectorFixture> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "recap-collector-test-"));
  const dbPath = path.join(dir, "recall.db");
  const corruptDbPath = path.join(dir, "corrupt.db");
  const driftDbPath = path.join(dir, "drift.db");
  const missingDbPath = path.join(dir, "does-not-exist.db");

  fs.writeFileSync(corruptDbPath, Buffer.from("not a valid sqlite database payload 1234567890"));

  const sqliteMod = await import("node:sqlite");
  const DatabaseSync = sqliteMod.DatabaseSync;

  const driftDb = new DatabaseSync(driftDbPath);
  driftDb.exec("CREATE TABLE unrelated_future_table (id TEXT PRIMARY KEY, blob TEXT);");
  driftDb.close();

  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE sessions (
      id TEXT PRIMARY KEY,
      source TEXT NOT NULL,
      source_id TEXT NOT NULL,
      title TEXT NOT NULL,
      directory TEXT,
      started_at INTEGER NOT NULL,
      updated_at INTEGER,
      message_count INTEGER NOT NULL DEFAULT 0,
      repo_slug TEXT,
      repo_name TEXT,
      thread_role TEXT
    );
    CREATE TABLE messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      timestamp INTEGER,
      seq INTEGER NOT NULL,
      origin TEXT NOT NULL DEFAULT 'unknown'
    );
    CREATE TABLE session_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      source TEXT NOT NULL,
      timestamp INTEGER,
      kind TEXT NOT NULL,
      actor TEXT NOT NULL
    );
    CREATE TABLE event_files (
      event_id INTEGER NOT NULL,
      position INTEGER NOT NULL,
      path TEXT NOT NULL,
      evidence_json TEXT NOT NULL,
      PRIMARY KEY(event_id, position)
    );
    CREATE TABLE session_skill_usage (
      session_id TEXT NOT NULL,
      source TEXT NOT NULL,
      raw_skill TEXT NOT NULL,
      signal TEXT NOT NULL,
      max_timestamp INTEGER
    );
    CREATE TABLE session_parent_links (
      session_id TEXT NOT NULL,
      relation TEXT NOT NULL,
      parent_source TEXT NOT NULL,
      parent_source_id TEXT NOT NULL
    );
    CREATE TABLE session_locations (
      session_id TEXT NOT NULL,
      host_id TEXT NOT NULL,
      directory TEXT,
      observed_at INTEGER NOT NULL
    );
    CREATE TABLE usage_rollups (
      bucket_ms INTEGER NOT NULL,
      source TEXT NOT NULL,
      provider TEXT NOT NULL,
      model TEXT NOT NULL,
      token_source TEXT NOT NULL,
      session_id TEXT NOT NULL,
      events INTEGER NOT NULL,
      input_tokens INTEGER NOT NULL,
      output_tokens INTEGER NOT NULL,
      cache_read_tokens INTEGER NOT NULL,
      cache_write_tokens INTEGER NOT NULL,
      reasoning_tokens INTEGER NOT NULL
    );
  `);

  const sOldStart = localEpochMs(2025, 11, 20, 14, 0);
  const s1Start = localEpochMs(2026, 0, 12, 9, 30);
  const s2Start = localEpochMs(2026, 2, 18, 1, 10);
  const s3Start = localEpochMs(2026, 2, 18, 3, 25);
  const s4Start = localEpochMs(2026, 5, 14, 15, 0);
  const s5Start = localEpochMs(2026, 9, 28, 22, 40);
  const s6Start = localEpochMs(2026, 10, 5, 11, 15);

  const sampleAnt = ["sk", "ant", "a".repeat(20)].join("-");
  const sampleProj = ["sk", "proj", "b".repeat(24)].join("-");
  const sampleGhp = ["ghp", "c".repeat(24)].join("_");
  const sampleBearer = "d".repeat(22);
  const sampleAws = ["AKIA", "0".repeat(16)].join("");
  const sampleUrlCreds = "alice:" + "e".repeat(10);

  const insertSession = db.prepare(`
    INSERT INTO sessions (id, source, source_id, title, directory, started_at, updated_at, message_count, repo_slug, repo_name, thread_role)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertSession.run("s-2025", "codex", "src-0", "Old 2025 session", "/Users/alice/dev/legacy-kit", sOldStart, sOldStart + 600_000, 8, "demo-org/legacy-kit", "legacy-kit", "primary");
  insertSession.run("s-1", "claude-code", "src-1", `Bootstrap router with ${sampleAnt}`, "/Users/alice/dev/mesh-router", s1Start, s1Start + 1_200_000, 14, "demo-org/mesh-router", "mesh-router", "primary");
  insertSession.run("s-2", "codex", "src-2", "Midnight worker fix", "/Users/alice/dev/mesh-router", s2Start, s2Start + 3_600_000, 18, "demo-org/mesh-router", "mesh-router", "primary");
  insertSession.run("s-3", "cursor", "src-3", "Continue midnight race fix", "/Users/alice/dev/mesh-router", s3Start, s3Start + 3_000_000, 16, "demo-org/mesh-router", "mesh-router", "primary");
  insertSession.run("s-4", "claude-code", "src-4", "Prototype vector cache", "/Users/alice/dev/dormant-proto", s4Start, s4Start + 2_400_000, 15, "demo-org/dormant-proto", "dormant-proto", "primary");
  insertSession.run("s-5", "codex", "src-5", "Prototype vector cache follow-up", "/Users/alice/dev/dormant-proto", s4Start + 86_400_000, s4Start + 88_000_000, 12, "demo-org/dormant-proto", "dormant-proto", "primary");
  insertSession.run("s-6", "opencode", "src-6", "TODO finalize Q4 release pipeline", "/Users/alice/dev/mesh-router", s5Start, s5Start + 1_800_000, 22, "demo-org/mesh-router", "mesh-router", "primary");
  insertSession.run("s-7", "claude-code", "src-7", "Ship final docs", "/Users/alice/dev/mesh-router", s6Start, s6Start + 900_000, 10, "demo-org/mesh-router", "mesh-router", "primary");

  const insertMsg = db.prepare(`
    INSERT INTO messages (session_id, role, content, timestamp, seq, origin)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertMsg.run("s-2025", "user", "ignore 2025 catchphrase", sOldStart, 1, "unknown");
  insertMsg.run("s-2025", "user", "ignore 2025 catchphrase", sOldStart + 1000, 2, "unknown");
  insertMsg.run("s-1", "user", "run tests now", s1Start, 1, "unknown");
  insertMsg.run("s-1", "user", `never use ${sampleGhp} in logs`, s1Start + 60_000, 2, "unknown");
  insertMsg.run("s-1", "user", "automated context noise", s1Start + 90_000, 3, "automation");
  insertMsg.run("s-2", "user", "git commit", s2Start + 120_000, 1, "unknown");
  insertMsg.run("s-2", "user", "run tests now", s2Start + 180_000, 2, "human");
  insertMsg.run("s-2", "user", "check diff", s2Start + 240_000, 3, "unknown");
  insertMsg.run("s-3", "user", "git commit", s3Start + 60_000, 1, "unknown");
  insertMsg.run("s-3", "user", "check diff", s3Start + 120_000, 2, "unknown");
  insertMsg.run("s-4", "user", "run tests now", s4Start + 60_000, 1, "unknown");
  insertMsg.run("s-4", "user", "please don't add comments to source files", s4Start + 120_000, 2, "human");
  insertMsg.run("s-6", "user", "git commit", s5Start + 60_000, 1, "unknown");
  insertMsg.run("s-7", "user", "verify release checklist and export summary", s6Start + 60_000, 1, "unknown");

  const insertEvent = db.prepare(`
    INSERT INTO session_events (session_id, source, timestamp, kind, actor)
    VALUES (?, ?, ?, ?, ?)
  `);
  const insertEventFile = db.prepare(`
    INSERT INTO event_files (event_id, position, path, evidence_json)
    VALUES (?, ?, ?, ?)
  `);
  const e1 = Number(insertEvent.run("s-1", "claude-code", s1Start + 1000, "file_edit", "assistant").lastInsertRowid);
  const e2 = Number(insertEvent.run("s-2", "codex", s2Start + 1000, "file_edit", "assistant").lastInsertRowid);
  const e3 = Number(insertEvent.run("s-3", "cursor", s3Start + 1000, "file_edit", "assistant").lastInsertRowid);
  insertEventFile.run(e1, 0, "/Users/alice/dev/mesh-router/src/core/scheduler.ts", "{}");
  insertEventFile.run(e2, 0, "/Users/alice/dev/mesh-router/src/core/scheduler.ts", "{}");
  insertEventFile.run(e3, 0, "/Users/alice/dev/mesh-router/src/core/scheduler.ts", "{}");

  const insertSkill = db.prepare(`
    INSERT INTO session_skill_usage (session_id, source, raw_skill, signal, max_timestamp)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const sid of ["s-1", "s-2", "s-3", "s-4", "s-6"]) {
    insertSkill.run(sid, "codex", "systematic-debugging", "skill_tool", s2Start);
  }
  insertSkill.run("s-7", "claude-code", "write-english", "read_file", s6Start);

  db.prepare(`
    INSERT INTO session_parent_links (session_id, relation, parent_source, parent_source_id)
    VALUES (?, ?, ?, ?)
  `).run("s-3", "spawn", "codex", "src-2");

  const insertLoc = db.prepare(`
    INSERT INTO session_locations (session_id, host_id, directory, observed_at)
    VALUES (?, ?, ?, ?)
  `);
  insertLoc.run("s-1", "host-a", "/Users/alice/dev/mesh-router", s1Start);
  insertLoc.run("s-2", "host-b", "/Users/alice/dev/mesh-router", s2Start);

  const insertRollup = db.prepare(`
    INSERT INTO usage_rollups (
      bucket_ms, source, provider, model, token_source, session_id,
      events, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, reasoning_tokens
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertRollup.run(sOldStart, "codex", "openai", "gpt-4o", "observed", "s-2025", 5, 999_000, 100_000, 0, 0, 0);
  insertRollup.run(s1Start, "claude-code", "anthropic", "claude-opus-4-6", "observed", "s-1", 10, 10_000, 4_000, 30_000, 2_000, 1_000);
  insertRollup.run(s2Start, "codex", "openai", "gpt-5.3-codex", "observed", "s-2", 14, 15_000, 6_000, 40_000, 1_000, 3_000);
  insertRollup.run(s3Start, "cursor", "anthropic", "claude-opus-4-6", "observed", "s-3", 8, 5_000, 2_000, 10_000, 0, 0);
  insertRollup.run(s6Start, "opencode", "anthropic", "<synthetic>", "derived", "s-6", 3, 1_000, 500, 0, 0, 0);
  db.close();

  const sessionsJsonl = [
    { id: "s-2025", source: "codex", title: "Old 2025 session", repo_slug: "demo-org/legacy-kit", started_at: sOldStart, updated_at: sOldStart + 600_000, message_count: 8, locations: [{ host: { id: "host-old", name: "old-box" }, directory: "/Users/alice/dev/legacy-kit" }], topology: { parents: [], thread_role: "primary" } },
    { id: "s-1", source: "claude-code", title: `Bootstrap router with ${sampleAnt}`, repo_slug: "demo-org/mesh-router", started_at: s1Start, updated_at: s1Start + 1_200_000, message_count: 14, locations: [{ host: { id: "host-a", name: "workstation-1" }, directory: "/Users/alice/dev/mesh-router" }], topology: { parents: [], thread_role: "primary" } },
    { id: "s-2", source: "codex", title: `Midnight worker fix in /Users/alice/dev/mesh-router Bearer ${sampleBearer}`, repo_slug: "demo-org/mesh-router", started_at: s2Start, updated_at: s2Start + 3_600_000, message_count: 18, locations: [{ host: { id: "host-b", name: "workstation-2" }, directory: "/Users/alice/dev/mesh-router" }], topology: { parents: [], thread_role: "primary" } },
    { id: "s-3", source: "cursor", title: "Continue midnight race fix", repo_slug: "demo-org/mesh-router", started_at: s3Start, updated_at: s3Start + 3_000_000, message_count: 16, locations: [{ host: { id: "host-b", name: "workstation-2" }, directory: "/Users/alice/dev/mesh-router" }], topology: { parents: [{ relation: "spawn", source: "codex", source_id: "src-2" }], thread_role: "primary" } },
    { id: "s-4", source: "claude-code", title: "Prototype vector cache", repo_slug: "demo-org/dormant-proto", started_at: s4Start, updated_at: s4Start + 2_400_000, message_count: 15, locations: [{ host: { id: "host-a", name: "workstation-1" }, directory: "/Users/alice/dev/dormant-proto" }], topology: { parents: [], thread_role: "primary" } },
    { id: "s-5", source: "codex", title: "Prototype vector cache follow-up", repo_slug: "demo-org/dormant-proto", started_at: s4Start + 86_400_000, updated_at: s4Start + 88_000_000, message_count: 12, locations: [{ host: { id: "host-a", name: "workstation-1" }, directory: "/Users/alice/dev/dormant-proto" }], topology: { parents: [], thread_role: "primary" } },
    { id: "s-6", source: "opencode", title: `TODO finalize Q4 release pipeline ${sampleAws}`, repo_slug: "demo-org/mesh-router", started_at: s5Start, updated_at: s5Start + 1_800_000, message_count: 22, locations: [{ host: { id: "host-a", name: "workstation-1" }, directory: "/Users/alice/dev/mesh-router" }], topology: { parents: [], thread_role: "primary" } },
    { id: "s-7", source: "claude-code", title: "Ship final docs", repo_slug: "demo-org/mesh-router", started_at: s6Start, updated_at: s6Start + 900_000, message_count: 10, locations: [{ host: { id: "host-a", name: "workstation-1" }, directory: "/Users/alice/dev/mesh-router" }], topology: { parents: [], thread_role: "primary" } }
  ];

  const fixtureData = {
    info: { protocol_version: 2, db_path: dbPath, sources: [{ id: "claude-code", label: "CC", sessions: 3, messages: 39, range: "2026-01-12 -> 2026-11-05", error: null }] },
    usage: {
      summary: { events: 35, sessions: 4, sources: 4, models: 3, tokens: { input_tokens: 31_000, output_tokens: 12_500, cache_read_tokens: 80_000, cache_write_tokens: 3_000, reasoning_tokens: 4_000, total_tokens: 130_500 } },
      by_source: [
        { source: "codex", sessions: 2, events: 14, tokens: { input_tokens: 15_000, output_tokens: 6_000, cache_read_tokens: 40_000, cache_write_tokens: 1_000, reasoning_tokens: 3_000, total_tokens: 65_000 } },
        { source: "claude-code", sessions: 2, events: 10, tokens: { input_tokens: 10_000, output_tokens: 4_000, cache_read_tokens: 30_000, cache_write_tokens: 2_000, reasoning_tokens: 1_000, total_tokens: 47_000 } }
      ],
      by_model: [
        { source: "codex", provider: "openai", model: "gpt-5.3-codex", sessions: 2, events: 14, tokens: { input_tokens: 15_000, output_tokens: 6_000, cache_read_tokens: 40_000, cache_write_tokens: 1_000, reasoning_tokens: 3_000, total_tokens: 65_000 } },
        { source: "claude-code", provider: "anthropic", model: "claude-opus-4-6", sessions: 2, events: 18, tokens: { input_tokens: 15_000, output_tokens: 6_000, cache_read_tokens: 40_000, cache_write_tokens: 2_000, reasoning_tokens: 1_000, total_tokens: 64_000 } }
      ],
      daily: [
        { period: "2025-12-20", sessions: 1, events: 5, tokens: { input_tokens: 999_000, output_tokens: 100_000, cache_read_tokens: 0, cache_write_tokens: 0, reasoning_tokens: 0, total_tokens: 1_099_000 } },
        { period: "2026-01-12", sessions: 1, events: 10, tokens: { input_tokens: 10_000, output_tokens: 4_000, cache_read_tokens: 30_000, cache_write_tokens: 2_000, reasoning_tokens: 1_000, total_tokens: 47_000 } },
        { period: "2026-03-18", sessions: 2, events: 22, tokens: { input_tokens: 20_000, output_tokens: 8_000, cache_read_tokens: 50_000, cache_write_tokens: 1_000, reasoning_tokens: 3_000, total_tokens: 82_000 } },
        { period: "2026-10-28", sessions: 1, events: 3, tokens: { input_tokens: 1_000, output_tokens: 500, cache_read_tokens: 0, cache_write_tokens: 0, reasoning_tokens: 0, total_tokens: 1_500 } }
      ],
      monthly: [
        { period: "2025-12", sessions: 1, events: 5, tokens: { input_tokens: 999_000, output_tokens: 100_000, cache_read_tokens: 0, cache_write_tokens: 0, reasoning_tokens: 0, total_tokens: 1_099_000 } },
        { period: "2026-01", sessions: 1, events: 10, tokens: { input_tokens: 10_000, output_tokens: 4_000, cache_read_tokens: 30_000, cache_write_tokens: 2_000, reasoning_tokens: 1_000, total_tokens: 47_000 } },
        { period: "2026-03", sessions: 2, events: 22, tokens: { input_tokens: 20_000, output_tokens: 8_000, cache_read_tokens: 50_000, cache_write_tokens: 1_000, reasoning_tokens: 3_000, total_tokens: 82_000 } },
        { period: "2026-10", sessions: 1, events: 3, tokens: { input_tokens: 1_000, output_tokens: 500, cache_read_tokens: 0, cache_write_tokens: 0, reasoning_tokens: 0, total_tokens: 1_500 } }
      ]
    },
    sessionsJsonl,
    shows: {
      "s-1": { session: sessionsJsonl[1], messages: [{ role: "user", content: `Build router at /Users/alice/dev/mesh-router using ${sampleProj}`, seq: 1, timestamp: s1Start }] },
      "s-7": { session: sessionsJsonl[7], messages: [{ role: "user", content: `Ship final docs for https:\x2f\x2f${sampleUrlCreds}@example.com/repo`, seq: 1, timestamp: s6Start }] }
    }
  };

  const dataPath = path.join(dir, "fixture.json");
  fs.writeFileSync(dataPath, JSON.stringify(fixtureData));

  const binPath = path.join(dir, "fake-recall.mjs");
  const script = `#!/usr/bin/env node
import fs from "node:fs";
const args = process.argv.slice(2);
if (process.env.FAKE_RECALL_FAIL === "1") {
  process.stderr.write("simulated recall CLI failure\\n");
  process.exit(2);
}
const fixture = JSON.parse(fs.readFileSync(${JSON.stringify(dataPath)}, "utf8"));
if (args[0] === "info") { process.stdout.write(JSON.stringify(fixture.info)); process.exit(0); }
if (args[0] === "usage") { process.stdout.write(JSON.stringify(fixture.usage)); process.exit(0); }
if (args[0] === "session" && args[1] === "list") { process.stdout.write(fixture.sessionsJsonl.map((row) => JSON.stringify(row)).join("\\n") + "\\n"); process.exit(0); }
if (args[0] === "session" && args[1] === "show") {
  const idIdx = args.indexOf("--id");
  const id = idIdx >= 0 ? args[idIdx + 1] : "";
  process.stdout.write(JSON.stringify(fixture.shows[id] ?? { session: { id }, messages: [] }));
  process.exit(0);
}
if (args[0] === "sync") { process.stdout.write("synced\\n"); process.exit(0); }
process.stderr.write("unsupported command: " + args.join(" ") + "\\n");
process.exit(2);
`;
  fs.writeFileSync(binPath, script, { mode: 0o755 });
  fs.chmodSync(binPath, 0o755);

  return {
    dir,
    binPath,
    dbPath,
    corruptDbPath,
    driftDbPath,
    missingDbPath,
    sampleSecrets: [sampleAnt, sampleProj, sampleGhp, sampleBearer, sampleAws, sampleUrlCreds]
  };
}
