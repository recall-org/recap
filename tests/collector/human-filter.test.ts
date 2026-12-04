import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  collectRepeatedTemplatePrefixes,
  isHumanCatchphrase,
  isHumanCorrection,
  isHumanNarrativeText,
  isProtocolMachineText,
  isToolCallMessage
} from "../../src/collector/human-filter.js";
import { enrichFromSqlite } from "../../src/collector/index.js";
import { normalizeYearSessions } from "../../src/collector/session-analytics.js";
import {
  computeLongestNight,
  computeLostPrototypes,
  computeUnfinishedQ4
} from "../../src/collector/session-stories.js";
import { localEpochMs } from "./fixtures.js";

test("human-filter handles protocol artifacts and logical-conversation template deduplication universally", () => {
  assert.equal(isToolCallMessage('[Bash] {"command":"pnpm check"}'), true);
  assert.equal(isToolCallMessage('\n\t[mcp.search] {"query":"auth"}'), true);
  assert.equal(isToolCallMessage("[role-tag] done with PR checks"), false);
  assert.equal(isToolCallMessage("[status note] all checks green"), false);
  assert.equal(isToolCallMessage("Sure, I ran the checks."), false);

  const protocolNoise = [
    "(Bash completed with no output)",
    '{"result":"OK"}',
    "No files found",
    "No matches found",
    "[Request interrupted by user]",
    "Updated task #1 status",
    "Launching skill: lint",
    "<bash-input>code .</bash-input>",
    '<environment_context>{"cwd":"/repo"}</environment_context>',
    "dev@workstation app % make build",
    "New session - 2026-03-09T08:51:25.092Z"
  ];
  for (const sample of protocolNoise) {
    assert.equal(isProtocolMachineText(sample), true, `Expected protocol noise: ${sample}`);
    assert.equal(isHumanCatchphrase(sample), false);
    assert.equal(isHumanCorrection(sample), false);
  }

  const repeated = collectRepeatedTemplatePrefixes([
    {
      conversationKey: "claude-code:conv-1",
      text: "Automated batch worker prompt: inspect target module and output summary for file A"
    },
    {
      conversationKey: "claude-code:conv-2",
      text: "Automated batch worker prompt: inspect target module and output summary for file B"
    },
    {
      conversationKey: "codex:conv-3",
      text: "あなたはコードレビュー担当のエージェントです。変更差分を検証して問題点を報告してください（PR #12）"
    },
    {
      conversationKey: "codex:conv-4",
      text: "あなたはコードレビュー担当のエージェントです。変更差分を検証して問題点を報告してください（PR #19）"
    },
    {
      conversationKey: "cursor:same-conv-imported-twice",
      text: "You are right, let's keep the simpler SQLite query here."
    },
    {
      conversationKey: "cursor:same-conv-imported-twice",
      text: "You are right, let's keep the simpler SQLite query here."
    },
    { conversationKey: "claude-code:conv-1", text: "fix all" },
    { conversationKey: "claude-code:conv-2", text: "fix all" }
  ]);

  assert.equal(
    isHumanNarrativeText(
      "Automated batch worker prompt: inspect target module and output summary for file A",
      repeated
    ),
    false
  );
  assert.equal(
    isHumanNarrativeText(
      "あなたはコードレビュー担当のエージェントです。変更差分を検証して問題点を報告してください（PR #12）",
      repeated
    ),
    false
  );
  assert.equal(
    isHumanNarrativeText("You are right, let's keep the simpler SQLite query here.", repeated),
    true
  );
  assert.equal(isHumanCatchphrase("fix all", repeated), true);
  assert.equal(isHumanCatchphrase("run checks", repeated), true);
  assert.equal(
    isHumanCorrection("don't rewrite the migration file, add a corrective migration instead", repeated),
    true
  );
});

test("SQLite message extraction preserves Cursor agent mode and duplicate imports while filtering tool_result runs and subagents", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "recap-noise-sqlite-"));
  const dbPath = path.join(dir, "recall.db");
  try {
    const { DatabaseSync } = await import("node:sqlite");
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
        thread_role TEXT,
        entrypoint TEXT
      );
      CREATE TABLE messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        timestamp INTEGER,
        seq INTEGER NOT NULL,
        origin TEXT NOT NULL DEFAULT 'unknown',
        source_kind TEXT
      );
    `);

    const t1 = localEpochMs(2026, 4, 10, 14, 0);
    const tNight = localEpochMs(2026, 4, 11, 2, 0);
    const batchTemplate =
      "Automated CI pipeline status relay: never merge when status check fails on target branch";
    const duplicateImportedCorrection =
      "never mutate the shared cache entry in place during request retries";

    const insSess = db.prepare(
      "INSERT INTO sessions (id, source, source_id, title, started_at, message_count, thread_role, entrypoint) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    );
    insSess.run("primary-1", "claude-code", "p1", "Debug cache invalidation", t1, 16, "primary", "cli");
    insSess.run("cursor-agent-1", "cursor", "c1", "Cursor interactive agent mode", t1 + 5000, 4, null, "agent");
    insSess.run("cursor-agent-1-import", "cursor", "c1", "Cursor interactive agent mode", t1 + 5000, 4, null, "agent");
    insSess.run("sub-1", "claude-code", "s1", "Subagent scan", t1, 6, "subagent", "cli");

    const insMsg = db.prepare(
      "INSERT INTO messages (session_id, role, content, timestamp, seq, origin, source_kind) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );
    insMsg.run("primary-1", "user", "fix all", t1, 0, "unknown", null);
    insMsg.run("primary-1", "assistant", '\n[Bash] {"command":"git status"}', t1 + 1000, 1, "unknown", null);
    insMsg.run("primary-1", "user", "git commit output line 1", t1 + 2000, 2, "unknown", null);
    insMsg.run("primary-1", "user", "git commit output line 2", t1 + 3000, 3, "unknown", null);
    insMsg.run("primary-1", "assistant", "Done checking status.", t1 + 4000, 4, "unknown", null);
    insMsg.run("primary-1", "user", "fix all", tNight, 5, "unknown", null);
    insMsg.run("primary-1", "assistant", '[Read] {"path":"a.ts"}', tNight + 1000, 6, "unknown", null);
    insMsg.run("primary-1", "user", "don't touch this tool result payload", tNight + 2000, 7, "unknown", null);
    insMsg.run("primary-1", "assistant", "Read complete.", tNight + 3000, 8, "unknown", null);
    insMsg.run("primary-1", "user", "git commit now", tNight + 4000, 9, "unknown", null);
    insMsg.run("primary-1", "user", "(Bash completed with no output)", tNight + 6000, 10, "unknown", null);
    insMsg.run("primary-1", "assistant", "[summary] Completed build and pushed draft PR.", tNight + 7000, 11, "unknown", null);
    insMsg.run("primary-1", "user", "keep going", tNight + 8000, 12, "unknown", null);
    insMsg.run("primary-1", "user", `${batchTemplate} (#101)`, tNight + 11000, 13, "unknown", null);

    insMsg.run("cursor-agent-1", "user", "keep going", tNight + 9000, 0, "unknown", null);
    insMsg.run("cursor-agent-1", "user", duplicateImportedCorrection, tNight + 9500, 1, "unknown", null);
    insMsg.run("cursor-agent-1", "user", `${batchTemplate} (#102)`, tNight + 12000, 2, "unknown", null);
    insMsg.run("cursor-agent-1-import", "user", "keep going", tNight + 9000, 0, "unknown", null);
    insMsg.run("cursor-agent-1-import", "user", duplicateImportedCorrection, tNight + 9500, 1, "unknown", null);

    insMsg.run("sub-1", "user", "subagent phrase", t1, 0, "unknown", null);
    insMsg.run("sub-1", "user", "subagent phrase", t1 + 1000, 1, "unknown", null);
    db.close();

    const result = await enrichFromSqlite(dbPath, 2026);
    assert.ok(result);
    assert.deepEqual(
      result.top_catchphrases.map((c) => ({ text: c.text, count: c.count })),
      [
        { text: "fix all", count: 2 },
        { text: "keep going", count: 2 }
      ]
    );
    assert.equal(result.commit_night_stat.total, 1);
    assert.equal(result.commit_night_stat.night, 1);
    assert.deepEqual(
      result.operator_corrections.map((c) => c.text),
      [duplicateImportedCorrection]
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("session stories preserve Cursor agent sessions and imported copies while deduplicating cross-conversation templates", () => {
  const repeatedWorkerPrompt =
    "System orchestrator task template: audit target module and emit JSON report";
  const sessions = normalizeYearSessions(
    [
      {
        id: "old-1",
        source_id: "conv-old-1",
        source: "codex",
        repo_slug: "org/app",
        directory: "/Users/alice/worktrees/app--feat-1",
        title: "user@host app % make dev",
        started_at: localEpochMs(2026, 2, 10, 10, 0),
        message_count: 8
      },
      {
        id: "old-2",
        source_id: "conv-old-2",
        source: "cursor",
        entrypoint: "agent",
        repo_slug: "org/app",
        directory: "/Users/alice/worktrees/app--feat-2",
        title: "Design local-first sync engine for offline edits",
        started_at: localEpochMs(2026, 2, 12, 11, 0),
        message_count: 9
      },
      {
        id: "old-2-imported-copy",
        source_id: "conv-old-2",
        source: "cursor",
        entrypoint: "agent",
        repo_slug: "org/app",
        directory: "/Users/alice/worktrees/app--feat-2",
        title: "Design local-first sync engine for offline edits",
        started_at: localEpochMs(2026, 2, 12, 11, 0),
        message_count: 9
      },
      {
        id: "non-git-dir",
        source_id: "conv-nongit-1",
        source: "codex",
        directory: "/Users/alice/.chat-runtime/session-999",
        title: "Scratch directory conversation",
        started_at: localEpochMs(2026, 2, 12, 12, 0),
        message_count: 25
      },
      {
        id: "non-git-dir-2",
        source_id: "conv-nongit-2",
        source: "codex",
        directory: "/Users/alice/.chat-runtime/session-999",
        title: "Scratch directory follow-up",
        started_at: localEpochMs(2026, 2, 13, 12, 0),
        message_count: 25
      },
      {
        id: "tmpl-1",
        source_id: "worker-1",
        source: "claude-code",
        repo_slug: "org/main",
        title: `${repeatedWorkerPrompt} (slice 1)`,
        started_at: localEpochMs(2026, 9, 20, 23, 0),
        duration_minutes: 300,
        message_count: 150
      },
      {
        id: "tmpl-2",
        source_id: "worker-2",
        source: "claude-code",
        repo_slug: "org/main",
        title: `${repeatedWorkerPrompt} (slice 2)`,
        started_at: localEpochMs(2026, 10, 14, 15, 0),
        duration_minutes: 180,
        message_count: 220
      },
      {
        id: "night-human",
        source_id: "cursor-night-1",
        source: "cursor",
        entrypoint: "agent",
        repo_slug: "org/main",
        title: "Fix WebSocket reconnect storm on sleep wake",
        started_at: localEpochMs(2026, 9, 22, 23, 30),
        duration_minutes: 120,
        message_count: 35
      },
      {
        id: "night-human-import",
        source_id: "cursor-night-1",
        source: "cursor",
        entrypoint: "agent",
        repo_slug: "org/main",
        title: "Fix WebSocket reconnect storm on sleep wake",
        started_at: localEpochMs(2026, 9, 22, 23, 30),
        duration_minutes: 120,
        message_count: 35
      },
      {
        id: "q4-xml",
        source_id: "xml-1",
        source: "codex",
        repo_slug: "org/main",
        title: '<environment_context>{"cwd":"/repo"}</environment_context>',
        started_at: localEpochMs(2026, 10, 15, 16, 0),
        message_count: 200
      }
    ],
    2026
  );

  const lost = computeLostPrototypes(sessions);
  assert.equal(lost.length, 1);
  assert.equal(lost[0].project, "org/app");
  assert.equal(lost[0].opening_prompt, "Design local-first sync engine for offline edits");

  const longest = computeLongestNight(sessions);
  assert.equal(longest.date, "2026-10-22");
  assert.ok(longest.beats.every((b) => b.snippet === "Fix WebSocket reconnect storm on sleep wake"));

  const q4 = computeUnfinishedQ4(sessions);
  assert.ok(q4.every((item) => item.title === "Fix WebSocket reconnect storm on sleep wake"));
});

test("story fallbacks never leak project names into narrative fields when all titles are protocol noise", () => {
  const secretRepo = "acme/secret-repo";
  const sessions = normalizeYearSessions(
    [
      {
        id: "m-1",
        source_id: "m-1",
        source: "claude-code",
        repo_slug: secretRepo,
        title: "<system-reminder>internal context</system-reminder>",
        started_at: localEpochMs(2026, 2, 10, 23, 0),
        duration_minutes: 90,
        message_count: 9
      },
      {
        id: "m-2",
        source_id: "m-2",
        source: "codex",
        repo_slug: secretRepo,
        title: "New session - 2026-03-11T00:30:00.000Z",
        started_at: localEpochMs(2026, 2, 11, 0, 30),
        duration_minutes: 60,
        message_count: 8
      },
      {
        id: "m-q4",
        source_id: "m-q4",
        source: "codex",
        repo_slug: secretRepo,
        title: '{"status":"automated_probe"}',
        started_at: localEpochMs(2026, 10, 15, 23, 15),
        duration_minutes: 45,
        message_count: 12
      }
    ],
    2026
  );

  const dormantSessions = normalizeYearSessions(
    [
      {
        id: "d-1",
        source_id: "d-1",
        source: "claude-code",
        repo_slug: secretRepo,
        title: "<system-reminder>internal</system-reminder>",
        started_at: localEpochMs(2026, 1, 5, 10, 0),
        message_count: 7
      },
      {
        id: "d-2",
        source_id: "d-2",
        source: "codex",
        repo_slug: secretRepo,
        title: "New session - 2026-02-06T10:00:00.000Z",
        started_at: localEpochMs(2026, 1, 6, 10, 0),
        message_count: 7
      },
      {
        id: "d-later",
        source_id: "d-later",
        source: "codex",
        repo_slug: "acme/other",
        title: "Normal prompt",
        started_at: localEpochMs(2026, 9, 10, 10, 0),
        message_count: 5
      }
    ],
    2026
  );

  const dormant = computeLostPrototypes(dormantSessions);
  assert.equal(dormant.length, 1);
  assert.ok(!dormant[0].opening_prompt.includes(secretRepo));

  const night = computeLongestNight(sessions);
  assert.ok(night.beats.length > 0);
  for (const beat of night.beats) {
    assert.ok(!beat.snippet.includes(secretRepo));
  }

  const q4 = computeUnfinishedQ4(sessions);
  assert.equal(q4.length, 1);
  assert.ok(!q4[0].title.includes(secretRepo));
});
