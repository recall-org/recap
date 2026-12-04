import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  isHumanCatchphrase,
  isHumanCorrection,
  isHumanNarrativeText,
  isToolCallMessage,
  normalizeProjectName
} from "../../src/collector/human-filter.js";
import { enrichFromSqlite } from "../../src/collector/index.js";
import { normalizeYearSessions } from "../../src/collector/session-analytics.js";
import {
  computeLongestNight,
  computeLostPrototypes,
  computeUnfinishedQ4
} from "../../src/collector/session-stories.js";
import { localEpochMs } from "./fixtures.js";

test("human-filter rejects tool outputs, XML wrappers, role prompts, and inter-agent callbacks", () => {
  assert.equal(isToolCallMessage('[Bash] {"command":"pnpm check"}'), true);
  assert.equal(isToolCallMessage("[Builder] done with PR checks"), false);
  assert.equal(isToolCallMessage("[Reviewer] 结论：没有发现阻塞项"), false);
  assert.equal(isToolCallMessage("Sure, I ran the checks."), false);
  assert.equal(isHumanNarrativeText("You are right, let's keep the simpler query."), true);

  const rejected = [
    "(Bash completed with no output)",
    '{"result":"OK"}',
    "No files found",
    "No matches found",
    "[Request interrupted by user]",
    "Updated task #1 status",
    "Launching skill: pre-ship",
    "<bash-input>code .</bash-input>",
    '<external_codex_apps_open_page>{"page_id":null}</external_codex_apps_open_page>',
    "[Lody] This message was sent by another agent, not by a human.",
    "Review the completed results according to the current conversation request.",
    "You generate titles for coding sessions. The content inside <task_description>",
    "你是严苛且易怒的顶级工程主管，担任主调度者：只认证据。",
    "You are an expert code reviewer. Check all files carefully.",
    "user@host repo % make dev-setup",
    "New session - 2026-03-09T08:51:25.092Z",
    "All 29/29 CI checks on PR #798 are green and ready."
  ];
  for (const sample of rejected) {
    assert.equal(isHumanNarrativeText(sample), false, `Expected rejected: ${sample}`);
    assert.equal(isHumanCatchphrase(sample), false, `Expected rejected catchphrase: ${sample}`);
    assert.equal(isHumanCorrection(sample), false, `Expected rejected correction: ${sample}`);
  }

  const keptCatchphrases = ["继续", "开干", "fix all", "/ship", "$ship", "commit and push", "ok"];
  for (const sample of keptCatchphrases) {
    assert.equal(isHumanCatchphrase(sample), true, `Expected kept catchphrase: ${sample}`);
  }

  assert.equal(
    isHumanCorrection("不要改动原有接口行为，先补齐测试再提交"),
    true
  );
  assert.equal(
    isHumanCorrection("don't rewrite the migration file, add a corrective migration instead"),
    true
  );
});

test("normalizeProjectName strips internal directories and merges worktree suffixes", () => {
  assert.equal(normalizeProjectName(".lody/chats/69c6bc91-443c-4c01-b6f1-3da2773bd8a4"), "");
  assert.equal(normalizeProjectName("tmp/scratch-build"), "");
  assert.equal(normalizeProjectName("git/openclaw--issue-46531-p1-daemon-secretref"), "git/openclaw");
  assert.equal(normalizeProjectName("git/openclaw/.dup-2"), "git/openclaw");
  assert.equal(normalizeProjectName("recall-org/recap--fix-noise"), "recall-org/recap");
  assert.equal(normalizeProjectName("demo-org/dormant-proto"), "demo-org/dormant-proto");
});

test("SQLite message extraction excludes single and parallel tool_result rows and subagent sessions", async () => {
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

    const insSess = db.prepare(
      "INSERT INTO sessions (id, source, source_id, title, started_at, message_count, thread_role, entrypoint) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    );
    insSess.run("primary-1", "claude-code", "p1", "Debug cache invalidation", t1, 12, "primary", "cli");
    insSess.run("sub-1", "claude-code", "s1", "Subagent scan", t1, 6, "subagent", "cli");
    insSess.run("agent-1", "codex", "a1", "Automated worker", t1, 6, "primary", "agent");

    const insMsg = db.prepare(
      "INSERT INTO messages (session_id, role, content, timestamp, seq, origin, source_kind) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );
    insMsg.run("primary-1", "user", "fix all", t1, 0, "unknown", null);
    insMsg.run("primary-1", "assistant", '[Bash] {"command":"git status"}', t1 + 1000, 1, "unknown", null);
    insMsg.run("primary-1", "user", "git commit output line 1", t1 + 2000, 2, "unknown", null);
    insMsg.run("primary-1", "user", "git commit output line 2", t1 + 3000, 3, "unknown", null);
    insMsg.run("primary-1", "assistant", "Done checking status.", t1 + 4000, 4, "unknown", null);
    insMsg.run("primary-1", "user", "fix all", tNight, 5, "unknown", null);
    insMsg.run("primary-1", "assistant", '[Read] {"path":"a.ts"}', tNight + 1000, 6, "unknown", null);
    insMsg.run("primary-1", "user", "don't touch this tool result payload", tNight + 2000, 7, "unknown", null);
    insMsg.run("primary-1", "assistant", "Read complete.", tNight + 3000, 8, "unknown", null);
    insMsg.run("primary-1", "user", "git commit now", tNight + 4000, 9, "unknown", null);
    insMsg.run("primary-1", "user", "不要改动原有接口，保持兼容", tNight + 5000, 10, "unknown", null);
    insMsg.run("primary-1", "user", "(Bash completed with no output)", tNight + 6000, 11, "unknown", null);
    insMsg.run("primary-1", "assistant", "[Builder] Completed build and pushed draft PR.", tNight + 7000, 12, "unknown", null);
    insMsg.run("primary-1", "user", "继续", tNight + 8000, 13, "unknown", null);
    insMsg.run("primary-1", "assistant", "[Reviewer] PASS with 0 findings.", tNight + 9000, 14, "unknown", null);
    insMsg.run("primary-1", "user", "继续", tNight + 10000, 15, "unknown", null);

    insMsg.run("sub-1", "user", "subagent phrase", t1, 0, "unknown", null);
    insMsg.run("sub-1", "user", "subagent phrase", t1 + 1000, 1, "unknown", null);
    insMsg.run("agent-1", "user", "agent phrase", t1, 0, "unknown", null);
    insMsg.run("agent-1", "user", "agent phrase", t1 + 1000, 1, "unknown", null);
    db.close();

    const result = await enrichFromSqlite(dbPath, 2026);
    assert.ok(result);
    assert.deepEqual(
      result.top_catchphrases.map((c) => c.text),
      ["fix all", "继续"]
    );
    assert.equal(result.top_catchphrases[0].count, 2);
    assert.equal(result.top_catchphrases[1].count, 2);
    assert.equal(result.commit_night_stat.total, 1);
    assert.equal(result.commit_night_stat.night, 1);
    assert.deepEqual(
      result.operator_corrections.map((c) => c.text),
      ["不要改动原有接口，保持兼容"]
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("session analytics prioritizes human narrative sessions and merges worktrees cleanly", () => {
  const sessions = normalizeYearSessions(
    [
      {
        id: "old-1",
        source: "codex",
        repo_slug: "org/app--feat-experimental",
        title: "user@host app % make dev",
        started_at: localEpochMs(2026, 2, 10, 10, 0),
        message_count: 8
      },
      {
        id: "old-2",
        source: "claude-code",
        repo_slug: "org/app/.dup-2",
        title: "Design local-first sync engine",
        started_at: localEpochMs(2026, 2, 12, 11, 0),
        message_count: 9
      },
      {
        id: "internal-1",
        source: "codex",
        directory: "/Users/alice/.lody/chats/1234-5678",
        title: "你是严苛且易怒的顶级审查者：只认证据。",
        started_at: localEpochMs(2026, 2, 12, 12, 0),
        message_count: 20
      },
      {
        id: "night-role",
        source: "claude-code",
        repo_slug: "org/main",
        title: "你是严苛且易怒的顶级工程主管，担任主调度者：验收不放水。",
        started_at: localEpochMs(2026, 9, 20, 23, 0),
        duration_minutes: 300,
        message_count: 150
      },
      {
        id: "night-human",
        source: "codex",
        repo_slug: "org/main",
        title: "Fix WebSocket reconnect storm on sleep wake",
        started_at: localEpochMs(2026, 9, 22, 23, 30),
        duration_minutes: 120,
        message_count: 35
      },
      {
        id: "q4-xml",
        source: "codex",
        repo_slug: "org/main",
        title: '<external_codex_apps_open_page>{"page_id":null}</external_codex_apps_open_page>',
        started_at: localEpochMs(2026, 10, 15, 16, 0),
        message_count: 200
      }
    ],
    2026
  );

  const lost = computeLostPrototypes(sessions);
  assert.equal(lost.length, 1);
  assert.equal(lost[0].project, "org/app");
  assert.equal(lost[0].sessions, 2);
  assert.equal(lost[0].opening_prompt, "Design local-first sync engine");

  const longest = computeLongestNight(sessions);
  assert.equal(longest.date, "2026-10-22");
  assert.equal(longest.beats.length, 1);
  assert.equal(longest.beats[0].snippet, "Fix WebSocket reconnect storm on sleep wake");

  const q4 = computeUnfinishedQ4(sessions);
  assert.deepEqual(
    q4.map((item) => item.session_id),
    ["night-human"]
  );
});

test("story fallbacks never leak project names into narrative fields when all titles are machine noise", () => {
  const secretRepo = "acme/secret-repo";
  const sessions = normalizeYearSessions(
    [
      {
        id: "m-1",
        source: "claude-code",
        repo_slug: secretRepo,
        title: "你是严苛且易怒的顶级审查者：只认证据。",
        started_at: localEpochMs(2026, 2, 10, 23, 0),
        duration_minutes: 90,
        message_count: 9
      },
      {
        id: "m-2",
        source: "codex",
        repo_slug: secretRepo,
        title: '<external_codex_apps_open_page>{"page_id":null}</external_codex_apps_open_page>',
        started_at: localEpochMs(2026, 2, 11, 0, 30),
        duration_minutes: 60,
        message_count: 8
      },
      {
        id: "m-q4",
        source: "codex",
        repo_slug: secretRepo,
        title: "[Lody] This message was sent by another agent, not by a human.",
        started_at: localEpochMs(2026, 10, 15, 23, 15),
        duration_minutes: 45,
        message_count: 12
      }
    ],
    2026
  );

  const lost = computeLostPrototypes(sessions);
  assert.equal(lost.length, 0);

  const dormantSessions = normalizeYearSessions(
    [
      {
        id: "d-1",
        source: "claude-code",
        repo_slug: secretRepo,
        title: "你是严苛且易怒的顶级审查者：只认证据。",
        started_at: localEpochMs(2026, 1, 5, 10, 0),
        message_count: 7
      },
      {
        id: "d-2",
        source: "codex",
        repo_slug: secretRepo,
        title: "New session - 2026-02-06T10:00:00.000Z",
        started_at: localEpochMs(2026, 1, 6, 10, 0),
        message_count: 7
      },
      {
        id: "d-later",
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
