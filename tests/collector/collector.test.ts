import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  RecallCommandError,
  RecallNotFoundError,
  collectLocalRecap,
  enrichFromSqlite
} from "../../src/collector/index.js";
import { PAYLOAD_SCHEMA_VERSION } from "../../src/contracts/payload.js";
import { createCollectorFixture } from "./fixtures.js";

test("collectLocalRecap combines CLI protocol 2 and read-only SQLite enrichment cleanly", async () => {
  const fx = await createCollectorFixture();
  try {
    const statBefore = fs.statSync(fx.dbPath);
    const payload = await collectLocalRecap({
      year: 2026,
      recallBin: fx.binPath,
      dbPath: fx.dbPath
    });

    assert.equal(payload.schema_version, PAYLOAD_SCHEMA_VERSION);
    assert.equal(payload.mode, "local");
    const persona = payload.personas[payload.default_persona];
    assert.ok(persona);
    assert.equal(persona.year, 2026);
    assert.equal(persona.total_sessions, 7);
    assert.equal(persona.coverage_warning, null);

    const tb = persona.token_breakdown;
    assert.equal(
      tb.total_tokens,
      tb.input_tokens + tb.output_tokens + tb.cache_read_tokens + tb.cache_write_tokens + tb.reasoning_tokens
    );
    assert.equal(tb.total_tokens, 130_500);
    assert.equal(persona.total_tokens, 130_500);

    assert.ok(persona.favorite_models.every((m) => m.model !== "<synthetic>" && m.model.length > 0));
    assert.equal(persona.favorite_models[0].model, "gpt-5.3-codex");
    assert.equal(persona.favorite_models[1].model, "claude-opus-4-6");
    assert.equal(persona.favorite_models[1].provider, "anthropic");

    assert.equal(persona.core_skills, 1);
    assert.equal(persona.occasional_skills, 1);
    assert.equal(persona.parent_links, 1);
    assert.equal(persona.hosts_count, 2);

    assert.ok(persona.top_catchphrases.some((c) => c.text === "run tests now" && c.count === 3));
    assert.ok(persona.top_catchphrases.every((c) => !c.text.includes("2025")));
    assert.ok(persona.top_catchphrases.every((c) => !c.text.includes("automated context")));
    assert.equal(persona.commit_night_stat.total, 3);
    assert.equal(persona.commit_night_stat.night, 2);
    assert.ok(persona.operator_corrections.length >= 2);

    assert.equal(persona.hardest_file.file, "src/core/scheduler.ts");
    assert.equal(persona.hardest_file.agents, 3);
    assert.equal(persona.hardest_file.sessions, 3);
    assert.equal(persona.hardest_file.ext, "ts");
    assert.ok(!persona.hardest_file.file.includes("/Users/alice"));

    assert.ok(persona.lost_prototypes.some((p) => p.project === "demo-org/dormant-proto"));
    assert.ok(persona.unfinished_q4.some((t) => t.session_id === "s-6"));

    const serialized = JSON.stringify(payload);
    for (const secret of fx.sampleSecrets) {
      assert.ok(!serialized.includes(secret), `Expected ${secret} to be redacted`);
    }
    assert.ok(!/\/Users\/alice\b/i.test(serialized), "Expected raw home username to be redacted");
    assert.equal(persona.label, "local");

    const statAfter = fs.statSync(fx.dbPath);
    assert.equal(statAfter.size, statBefore.size);
    assert.equal(statAfter.mtimeMs, statBefore.mtimeMs);
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test("SQLite layer degrades gracefully on corrupt, missing, and schema-drifted databases", async () => {
  const fx = await createCollectorFixture();
  try {
    assert.equal(await enrichFromSqlite(fx.corruptDbPath, 2026), null);
    assert.equal(await enrichFromSqlite(fx.missingDbPath, 2026), null);
    assert.equal(await enrichFromSqlite(fx.driftDbPath, 2026), null);

    const payload = await collectLocalRecap({
      year: 2026,
      recallBin: fx.binPath,
      dbPath: fx.corruptDbPath
    });
    const persona = payload.personas[payload.default_persona];
    assert.equal(persona.total_sessions, 7);
    assert.equal(persona.total_tokens, 130_500);
    assert.equal(persona.hosts_count, 2);
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});

test("collectLocalRecap surfaces actionable errors for missing or failing recall CLI", async () => {
  const fx = await createCollectorFixture();
  try {
    await assert.rejects(
      () =>
        collectLocalRecap({
          year: 2026,
          recallBin: path.join(fx.dir, "nonexistent-recall-binary"),
          disableSqlite: true
        }),
      (err: unknown) => {
        assert.ok(err instanceof RecallNotFoundError);
        assert.match(err.message, /not found/i);
        return true;
      }
    );

    const prevFail = process.env.FAKE_RECALL_FAIL;
    process.env.FAKE_RECALL_FAIL = "1";
    try {
      await assert.rejects(
        () =>
          collectLocalRecap({
            year: 2026,
            recallBin: fx.binPath,
            disableSqlite: true
          }),
        (err: unknown) => {
          assert.ok(err instanceof RecallCommandError);
          assert.equal(err.exitCode, 2);
          assert.match(err.stderr, /simulated recall CLI failure/);
          return true;
        }
      );
    } finally {
      if (prevFail === undefined) {
        delete process.env.FAKE_RECALL_FAIL;
      } else {
        process.env.FAKE_RECALL_FAIL = prevFail;
      }
    }
  } finally {
    fs.rmSync(fx.dir, { recursive: true, force: true });
  }
});
