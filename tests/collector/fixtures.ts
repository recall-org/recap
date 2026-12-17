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
  sampleSecrets: string[];
}

export async function createCollectorFixture(): Promise<CollectorFixture> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "recap-collector-test-"));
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

  const messages: Record<string, object[]> = {};
  function addMessage(id: string, role: string, content: string, timestamp: number, seq: number, origin: string) {
    (messages[id] ??= []).push({role, content, timestamp, seq, origin, source_kind: null, content_chars: Array.from(content).length});
  }
  addMessage("s-2025", "user", "ignore 2025 catchphrase", sOldStart, 1, "unknown");
  addMessage("s-2025", "user", "ignore 2025 catchphrase", sOldStart + 1000, 2, "unknown");
  addMessage("s-1", "user", "run tests now", s1Start, 1, "unknown");
  addMessage("s-1", "user", `never use ${sampleGhp} in logs`, s1Start + 60_000, 2, "unknown");
  addMessage("s-1", "user", "automated context noise", s1Start + 90_000, 3, "automation");
  addMessage("s-2", "user", "git commit", s2Start + 120_000, 1, "unknown");
  addMessage("s-2", "user", "run tests now", s2Start + 180_000, 2, "human");
  addMessage("s-2", "user", "check diff", s2Start + 240_000, 3, "unknown");
  addMessage("s-3", "user", "git commit", s3Start + 60_000, 1, "unknown");
  addMessage("s-3", "user", "check diff", s3Start + 120_000, 2, "unknown");
  addMessage("s-4", "user", "run tests now", s4Start + 60_000, 1, "unknown");
  addMessage("s-4", "user", "please don't add comments to source files", s4Start + 120_000, 2, "human");
  addMessage("s-6", "user", "git commit", s5Start + 60_000, 1, "unknown");
  addMessage("s-7", "user", "verify release checklist and export summary", s6Start + 60_000, 1, "unknown");

  const activity = sessionsJsonl.map(session => ({
    session,
    message_previews: messages[session.id] ?? [],
    event_files: ["s-1", "s-2", "s-3"].includes(session.id) ? [{
      path: "/Users/alice/dev/mesh-router/src/core/scheduler.ts",
      source: session.source, timestamp: null
    }] : [],
    skills: ["s-1", "s-2", "s-3", "s-4", "s-6"].includes(session.id)
      ? [{raw_skill:"systematic-debugging", signal:"skill_tool", max_timestamp:s2Start}]
      : session.id === "s-7" ? [{raw_skill:"write-english", signal:"read_file", max_timestamp:null}] : []
  }));

  const fixtureData = {
    activity,
    info: { protocol_version: 2, sources: [{ id: "claude-code", label: "CC", sessions: 3, messages: 39, range: "2026-01-12 -> 2026-11-05", error: null }] },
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
        { period: "2026-01-12", sessions: 1, events: 10, tokens: { input_tokens: 10_000, output_tokens: 4_000, cache_read_tokens: 30_000, cache_write_tokens: 2_000, reasoning_tokens: 1_000, total_tokens: 47_000 } },
        { period: "2026-03-18", sessions: 2, events: 22, tokens: { input_tokens: 20_000, output_tokens: 8_000, cache_read_tokens: 50_000, cache_write_tokens: 1_000, reasoning_tokens: 3_000, total_tokens: 82_000 } },
        { period: "2026-10-28", sessions: 1, events: 3, tokens: { input_tokens: 1_000, output_tokens: 500, cache_read_tokens: 0, cache_write_tokens: 0, reasoning_tokens: 0, total_tokens: 1_500 } }
      ],
      monthly: [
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
if (args[0] === "usage") {
  if (!args.includes("--no-sync")) process.exit(2);
  const year = args[args.indexOf("--year")+1];
  process.stdout.write(JSON.stringify(year === "2026" ? fixture.usage : {
    summary:{sessions:0,tokens:{}},daily:[],monthly:[],by_source:[],by_model:[]
  }));
  process.exit(0);
}
if (args[0] === "session" && !args.includes("--local-only")) process.exit(2);
if (args[0] === "export") {
  process.stdout.write(fixture.activity.map(row => JSON.stringify(row)).join("\\n"));
  process.exit(0);
}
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
    sampleSecrets: [sampleAnt, sampleProj, sampleGhp, sampleBearer, sampleAws, sampleUrlCreds]
  };
}
