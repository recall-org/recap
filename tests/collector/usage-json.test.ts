import assert from "node:assert/strict";
import test from "node:test";

import {
  buildTokenBreakdown,
  computeCacheReusePct,
  computeFavoriteModels,
  computeLongestStreak,
  usageJsonToPersonaData
} from "../../src/collector/usage-json.js";

test("usageJsonToPersonaData filters to target year, computes exact token sums, and sets coverage warning for short spans", () => {
  const raw = {
    summary: {
      events: 999,
      sessions: 999,
      sources: 3,
      models: 3,
      tokens: {
        input_tokens: 9000,
        output_tokens: 9000,
        cache_read_tokens: 9000,
        cache_write_tokens: 9000,
        reasoning_tokens: 9000,
        total_tokens: 45000
      }
    },
    by_source: [
      {
        source: "codex",
        sessions: 20,
        events: 80,
        tokens: {
          input_tokens: 1000,
          output_tokens: 500,
          cache_read_tokens: 3000,
          cache_write_tokens: 200,
          reasoning_tokens: 300,
          total_tokens: 999999
        }
      },
      {
        source: "claude-code",
        sessions: 10,
        events: 40,
        tokens: {
          input_tokens: 400,
          output_tokens: 100,
          cache_read_tokens: 1000,
          cache_write_tokens: 0,
          reasoning_tokens: 0
        }
      }
    ],
    by_model: [
      {
        source: "codex",
        provider: "openai",
        model: "gpt-5",
        sessions: 12,
        events: 40,
        tokens: { input_tokens: 800, output_tokens: 200, cache_read_tokens: 2000, cache_write_tokens: 0, reasoning_tokens: 500 }
      },
      {
        source: "opencode",
        provider: "openrouter",
        model: "gpt-5",
        sessions: 3,
        events: 10,
        tokens: { input_tokens: 100, output_tokens: 50, cache_read_tokens: 50, cache_write_tokens: 0, reasoning_tokens: 0 }
      },
      {
        source: "claude-code",
        provider: "anthropic",
        model: "<synthetic>",
        sessions: 99,
        events: 99,
        tokens: { input_tokens: 9999, output_tokens: 9999, cache_read_tokens: 0, cache_write_tokens: 0, reasoning_tokens: 0 }
      },
      {
        source: "claude-code",
        provider: "anthropic",
        model: "   ",
        sessions: 50,
        events: 50,
        tokens: { input_tokens: 5000, output_tokens: 0, cache_read_tokens: 0, cache_write_tokens: 0, reasoning_tokens: 0 }
      }
    ],
    daily: [
      {
        period: "2025-12-31",
        sessions: 50,
        events: 200,
        tokens: { input_tokens: 5000, output_tokens: 2000, cache_read_tokens: 1000, cache_write_tokens: 0, reasoning_tokens: 0 }
      },
      {
        period: "2026-03-01",
        sessions: 4,
        events: 20,
        tokens: { input_tokens: 600, output_tokens: 200, cache_read_tokens: 1800, cache_write_tokens: 200, reasoning_tokens: 100 }
      },
      {
        period: "2026-03-02",
        sessions: 3,
        events: 15,
        tokens: { input_tokens: 400, output_tokens: 100, cache_read_tokens: 1200, cache_write_tokens: 0, reasoning_tokens: 50 }
      },
      {
        period: "2026-03-03",
        sessions: 2,
        events: 10,
        tokens: { input_tokens: 200, output_tokens: 50, cache_read_tokens: 600, cache_write_tokens: 0, reasoning_tokens: 0 }
      }
    ],
    monthly: [
      {
        period: "2025-12",
        sessions: 50,
        events: 200,
        tokens: { input_tokens: 5000, output_tokens: 2000, cache_read_tokens: 1000, cache_write_tokens: 0, reasoning_tokens: 0 }
      },
      {
        period: "2026-03",
        sessions: 9,
        events: 45,
        tokens: { input_tokens: 1200, output_tokens: 350, cache_read_tokens: 3600, cache_write_tokens: 200, reasoning_tokens: 150 }
      }
    ]
  };

  const persona = usageJsonToPersonaData(raw, { year: 2026, label: "workstation" });

  assert.equal(persona.year, 2026);
  assert.equal(persona.label, "workstation");
  assert.equal(persona.active_days, 3);
  assert.equal(persona.longest_streak, 3);
  assert.equal(persona.date_window, "2026-03-01 .. 2026-03-03");
  assert.ok(persona.coverage_warning !== null);
  assert.match(persona.coverage_warning, /3 calendar days/);

  assert.equal(persona.daily_heatmap["2025-12-31"], undefined);
  assert.deepEqual(persona.daily_heatmap["2026-03-01"], [4, 2900]);
  assert.equal(persona.monthly_sessions[2], 9);
  assert.equal(persona.monthly_tokens[2], 5500);

  const tb = persona.token_breakdown;
  assert.equal(tb.input_tokens, 1200);
  assert.equal(tb.output_tokens, 350);
  assert.equal(tb.cache_read_tokens, 3600);
  assert.equal(tb.cache_write_tokens, 200);
  assert.equal(tb.reasoning_tokens, 150);
  assert.equal(
    tb.total_tokens,
    tb.input_tokens + tb.output_tokens + tb.cache_read_tokens + tb.cache_write_tokens + tb.reasoning_tokens
  );
  assert.equal(persona.total_tokens, 5500);
  assert.equal(tb.models_count, 1);

  assert.equal(persona.cache_reuse_pct, 72);

  assert.equal(persona.favorite_models.length, 1);
  assert.equal(persona.favorite_models[0].model, "gpt-5");
  assert.equal(persona.favorite_models[0].provider, "openai");
  assert.deepEqual(persona.favorite_models[0].sources, ["codex", "opencode"]);
  assert.equal(persona.favorite_models[0].sessions, 15);
  assert.equal(persona.favorite_models[0].tokens, 3700);
});

test("computeFavoriteModels unions top 10 by tokens and top 10 by sessions while selecting dominant provider by token share", () => {
  const entries = [];
  for (let i = 1; i <= 12; i += 1) {
    entries.push({
      source: "codex",
      provider: "openai",
      model: `high-token-${i}`,
      sessions: 1,
      events: 10,
      tokens: { input_tokens: 10000 - i * 100, output_tokens: 100 }
    });
  }
  entries.push({
    source: "claude-code",
    provider: "anthropic",
    model: "high-session-model",
    sessions: 500,
    events: 500,
    tokens: { input_tokens: 10, output_tokens: 10 }
  });
  entries.push({
    source: "cursor",
    provider: "proxy-minor",
    model: "high-token-1",
    sessions: 20,
    events: 20,
    tokens: { input_tokens: 50, output_tokens: 50 }
  });
  entries.push({
    source: "codex",
    provider: "openai",
    model: "<synthetic>",
    sessions: 999,
    events: 999,
    tokens: { input_tokens: 999999 }
  });
  entries.push({
    source: "codex",
    provider: "openai",
    model: "",
    sessions: 999,
    events: 999,
    tokens: { input_tokens: 999999 }
  });

  const favorites = computeFavoriteModels(entries, 10);
  const names = new Set(favorites.map((m) => m.model));

  assert.equal(names.has("<synthetic>"), false);
  assert.equal(names.has(""), false);
  assert.equal(names.has("high-token-1"), true);
  assert.equal(names.has("high-token-10"), true);
  assert.equal(names.has("high-session-model"), true);
  assert.equal(names.size, 11);

  const topOne = favorites.find((m) => m.model === "high-token-1");
  assert.ok(topOne);
  assert.equal(topOne.provider, "openai");
  assert.equal(topOne.sessions, 21);
});

test("buildTokenBreakdown, computeCacheReusePct, and computeLongestStreak handle edge cases cleanly", () => {
  const tb = buildTokenBreakdown(
    {
      input_tokens: 100,
      output_tokens: 50,
      cache_read_tokens: 300,
      cache_write_tokens: 100,
      reasoning_tokens: 25,
      total_tokens: 1
    },
    4
  );
  assert.equal(tb.total_tokens, 575);
  assert.equal(computeCacheReusePct(tb), 60);
  assert.equal(computeCacheReusePct({ input_tokens: 0, cache_read_tokens: 0 }), 0);

  assert.equal(computeLongestStreak([]), 0);
  assert.equal(
    computeLongestStreak([
      "2026-01-01",
      "2026-01-02",
      "2026-01-02",
      "2026-01-05",
      "2026-01-06",
      "2026-01-07",
      "2026-01-08"
    ]),
    4
  );
});

test("usageJsonToPersonaData clears coverage_warning when span is at least 45 days", () => {
  const persona = usageJsonToPersonaData(
    {
      daily: [
        { period: "2026-01-01", sessions: 2, events: 5, tokens: { input_tokens: 100, output_tokens: 50 } },
        { period: "2026-02-20", sessions: 3, events: 8, tokens: { input_tokens: 200, output_tokens: 80 } }
      ]
    },
    { year: 2026 }
  );
  assert.equal(persona.coverage_warning, null);
  assert.equal(persona.date_window, "2026-01-01 .. 2026-02-20");
});
