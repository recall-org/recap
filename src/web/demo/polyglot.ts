import type { PersonaData } from "../../contracts/payload.js";
import { buildDeterministicHeatmap } from "./heatmap.js";

const demoMonthlySessions = [164, 188, 224, 246, 272, 294, 318, 342, 368, 412, 468, 396];
const demoMonthlyTokens = [
  420000000, 490000000, 580000000, 640000000, 720000000, 790000000,
  860000000, 940000000, 1020000000, 1180000000, 1360000000, 1140000000
];
const demoGrid = buildDeterministicHeatmap(2026, 1, 2, 12, 28, demoMonthlySessions, demoMonthlyTokens, 1, 9);

export const demoPersona: PersonaData = {
  label: "Polyglot OSS Builder (8 CLIs)",
  year: 2026,
  date_window: "Jan 02 - Dec 28, 2026",
  coverage_warning: null,
  total_sessions: 3692,
  active_days: demoGrid.activeDays,
  longest_streak: demoGrid.longestStreak,
  agents_count: 8,
  hosts_count: 2,
  parent_links: 284,
  night_share_pct: 22.8,
  cache_reuse_pct: 84.6,
  total_tokens: 10140000000,
  core_skills: 11,
  occasional_skills: 18,
  token_breakdown: {
    total_tokens: 10140000000,
    input_tokens: 912000000,
    output_tokens: 218000000,
    cache_read_tokens: 8578000000,
    cache_write_tokens: 344000000,
    reasoning_tokens: 88000000,
    models_count: 10
  },
  top_sources: [
    {
      source: "claude-code",
      sessions: 1248,
      messages: 34210,
      tokens: 4620000000,
      input_tokens: 392000000,
      output_tokens: 94000000,
      cache_read_tokens: 3980000000
    },
    {
      source: "codex",
      sessions: 1042,
      messages: 26840,
      tokens: 3180000000,
      input_tokens: 286000000,
      output_tokens: 68000000,
      cache_read_tokens: 2680000000
    },
    {
      source: "cursor",
      sessions: 486,
      messages: 10420,
      tokens: 920000000,
      input_tokens: 98000000,
      output_tokens: 22000000,
      cache_read_tokens: 744000000
    },
    {
      source: "opencode",
      sessions: 312,
      messages: 6910,
      tokens: 580000000,
      input_tokens: 56000000,
      output_tokens: 14000000,
      cache_read_tokens: 482000000
    },
    {
      source: "gemini-cli",
      sessions: 244,
      messages: 5120,
      tokens: 410000000,
      input_tokens: 38000000,
      output_tokens: 10000000,
      cache_read_tokens: 344000000
    },
    {
      source: "grok",
      sessions: 168,
      messages: 3180,
      tokens: 240000000,
      input_tokens: 24000000,
      output_tokens: 6000000,
      cache_read_tokens: 198000000
    },
    {
      source: "copilot-cli",
      sessions: 118,
      messages: 2140,
      tokens: 120000000,
      input_tokens: 12000000,
      output_tokens: 2500000,
      cache_read_tokens: 98000000
    },
    {
      source: "antigravity-cli",
      sessions: 74,
      messages: 1620,
      tokens: 70000000,
      input_tokens: 6000000,
      output_tokens: 1500000,
      cache_read_tokens: 52000000
    }
  ],
  favorite_models: [
    {
      model: "claude-opus-4-6",
      provider: "anthropic",
      tokens: 3480000000,
      input_tokens: 288000000,
      output_tokens: 72000000,
      cache_read_tokens: 3020000000,
      sessions: 912,
      events: 24610,
      sources: ["claude-code", "cursor", "opencode"]
    },
    {
      model: "gpt-5.3-codex",
      provider: "openai",
      tokens: 2860000000,
      input_tokens: 252000000,
      output_tokens: 61000000,
      cache_read_tokens: 2420000000,
      sessions: 968,
      events: 23180,
      sources: ["codex", "cursor", "opencode"]
    },
    {
      model: "claude-sonnet-4-6",
      provider: "anthropic",
      tokens: 1640000000,
      input_tokens: 148000000,
      output_tokens: 34000000,
      cache_read_tokens: 1390000000,
      sessions: 624,
      events: 14210,
      sources: ["claude-code", "cursor", "copilot-cli"]
    },
    {
      model: "gemini-2.5-pro",
      provider: "google",
      tokens: 640000000,
      input_tokens: 62000000,
      output_tokens: 15000000,
      cache_read_tokens: 534000000,
      sessions: 318,
      events: 6720,
      sources: ["gemini-cli", "antigravity-cli"]
    },
    {
      model: "gpt-5.2",
      provider: "openai",
      tokens: 520000000,
      input_tokens: 54000000,
      output_tokens: 12000000,
      cache_read_tokens: 432000000,
      sessions: 286,
      events: 5890,
      sources: ["codex", "opencode"]
    },
    {
      model: "claude-haiku-4-5",
      provider: "anthropic",
      tokens: 360000000,
      input_tokens: 38000000,
      output_tokens: 9000000,
      cache_read_tokens: 296000000,
      sessions: 242,
      events: 4820,
      sources: ["claude-code", "copilot-cli"]
    },
    {
      model: "grok-3-mini",
      provider: "xai",
      tokens: 240000000,
      input_tokens: 24000000,
      output_tokens: 6000000,
      cache_read_tokens: 198000000,
      sessions: 168,
      events: 3180,
      sources: ["grok"]
    },
    {
      model: "o4-mini",
      provider: "openai",
      tokens: 180000000,
      input_tokens: 20000000,
      output_tokens: 4500000,
      cache_read_tokens: 142000000,
      sessions: 94,
      events: 1980,
      sources: ["codex", "cursor"]
    },
    {
      model: "deepseek-r1",
      provider: "deepseek",
      tokens: 130000000,
      input_tokens: 16000000,
      output_tokens: 2800000,
      cache_read_tokens: 92000000,
      sessions: 48,
      events: 1120,
      sources: ["opencode"]
    },
    {
      model: "qwen3-coder",
      provider: "qwen",
      tokens: 90000000,
      input_tokens: 10000000,
      output_tokens: 1700000,
      cache_read_tokens: 54000000,
      sessions: 32,
      events: 740,
      sources: ["opencode"]
    }
  ],
  quarterly_mix: [
    {
      quarter: "Q1",
      total_sessions: 576,
      top: [
        { source: "cursor", sessions: 214, pct: 37.2 },
        { source: "claude-code", sessions: 196, pct: 34.0 },
        { source: "codex", sessions: 98, pct: 17.0 }
      ]
    },
    {
      quarter: "Q2",
      total_sessions: 812,
      top: [
        { source: "claude-code", sessions: 312, pct: 38.4 },
        { source: "codex", sessions: 238, pct: 29.3 },
        { source: "cursor", sessions: 124, pct: 15.3 }
      ]
    },
    {
      quarter: "Q3",
      total_sessions: 1028,
      top: [
        { source: "claude-code", sessions: 372, pct: 36.2 },
        { source: "codex", sessions: 318, pct: 30.9 },
        { source: "opencode", sessions: 126, pct: 12.3 }
      ]
    },
    {
      quarter: "Q4",
      total_sessions: 1276,
      top: [
        { source: "codex", sessions: 388, pct: 30.4 },
        { source: "claude-code", sessions: 368, pct: 28.8 },
        { source: "gemini-cli", sessions: 138, pct: 10.8 }
      ]
    }
  ],
  first_prompt: {
    date: "2026-01-02",
    time: "09:42",
    source: "cursor",
    text: "Profile the HTTP/2 connection pool benchmark in hyper-rs/http-bench and show where allocations spike.",
    session_id: "demo-session-first-2026",
    project: "hyper-rs/http-bench"
  },
  latest_prompt: {
    date: "2026-12-28",
    time: "23:18",
    source: "codex",
    text: "Verify zero runtime dependencies in recall-org/recap and run pnpm check before tagging.",
    session_id: "demo-session-latest-2026",
    project: "recall-org/recap"
  },
  prompt_compression: [
    { quarter: "Q1", median_chars: 112, samples: 576 },
    { quarter: "Q2", median_chars: 84, samples: 812 },
    { quarter: "Q3", median_chars: 62, samples: 1028 },
    { quarter: "Q4", median_chars: 46, samples: 1276 }
  ],
  top_catchphrases: [
    { text: "run tests", count: 148, top_source: "codex", top_source_pct: 52, night_count: 34 },
    { text: "keep it small", count: 116, top_source: "claude-code", top_source_pct: 61, night_count: 29 },
    { text: "commit", count: 94, top_source: "claude-code", top_source_pct: 48, night_count: 39 },
    { text: "show diff", count: 82, top_source: "codex", top_source_pct: 58, night_count: 19 },
    { text: "simplify", count: 69, top_source: "claude-code", top_source_pct: 64, night_count: 15 },
    { text: "check types", count: 57, top_source: "cursor", top_source_pct: 49, night_count: 11 },
    { text: "no new deps", count: 44, top_source: "codex", top_source_pct: 73, night_count: 14 },
    { text: "ship draft", count: 38, top_source: "claude-code", top_source_pct: 55, night_count: 12 }
  ],
  night_catchphrases: [
    { text: "commit", count: 39, total_count: 94, top_source: "claude-code" },
    { text: "run tests", count: 34, total_count: 148, top_source: "codex" },
    { text: "keep it small", count: 29, total_count: 116, top_source: "claude-code" },
    { text: "show diff", count: 19, total_count: 82, top_source: "codex" }
  ],
  longest_night: {
    date: "2026-10-18",
    window: "22:54 -> 04:12",
    duration_label: "5h 18m",
    duration_min: 318,
    project: "hyper-rs/http-bench",
    agents: ["claude-code", "codex", "cursor"],
    sessions: 9,
    messages: 214,
    beats: [
      {
        time: "22:54",
        source: "cursor",
        snippet: "Reproduce tail-latency regression above 400 concurrent keep-alive sockets",
        events: 28,
        session_id: "demo-night-beat-1"
      },
      {
        time: "23:48",
        source: "claude-code",
        snippet: "Capture flamegraph instead of guessing lock contention in pool_scheduler.rs",
        events: 41,
        session_id: "demo-night-beat-2"
      },
      {
        time: "00:52",
        source: "claude-code",
        snippet: "Stop rewriting the config parser; isolate the wake queue spin loop",
        events: 36,
        session_id: "demo-night-beat-3"
      },
      {
        time: "01:46",
        source: "codex",
        snippet: "Replace global mutex with per-shard atomic slot ring and benchmark 100k reqs",
        events: 49,
        session_id: "demo-night-beat-4"
      },
      {
        time: "03:05",
        source: "codex",
        snippet: "Fix shutdown drain race exposed by loom stress test",
        events: 38,
        session_id: "demo-night-beat-5"
      },
      {
        time: "04:12",
        source: "claude-code",
        snippet: "p99 dropped from 64ms to 7.8ms with zero heap churn; open draft PR",
        events: 22,
        session_id: "demo-night-beat-6"
      }
    ]
  },
  lost_prototypes: [
    {
      project: "sql-kit/lite-query",
      date_range: "Mar 14 -> Mar 17",
      days_dormant: 286,
      sessions: 7,
      messages: 118,
      sources: ["claude-code", "codex"],
      opening_prompt: "Build a zero-dependency typed SQLite query builder with compile-time column checks",
      last_session_id: "demo-lost-proto-1"
    },
    {
      project: "wasm-edge/router",
      date_range: "May 22 -> May 25",
      days_dormant: 217,
      sessions: 5,
      messages: 84,
      sources: ["codex", "opencode"],
      opening_prompt: "Compile OpenAPI path templates into a tiny WebAssembly radix trie router",
      last_session_id: "demo-lost-proto-2"
    },
    {
      project: "vec-index/flat-store",
      date_range: "Jul 19 -> Jul 21",
      days_dormant: 160,
      sessions: 6,
      messages: 96,
      sources: ["claude-code", "gemini-cli"],
      opening_prompt: "Memory-mapped cosine similarity index in pure Node standard library for local notes",
      last_session_id: "demo-lost-proto-3"
    },
    {
      project: "term-ui/spark-top",
      date_range: "Sep 06 -> Sep 07",
      days_dormant: 112,
      sessions: 4,
      messages: 59,
      sources: ["grok", "codex"],
      opening_prompt: "Render live 60fps ANSI sparklines for local container CPU and memory pressure",
      last_session_id: "demo-lost-proto-4"
    }
  ],
  operator_corrections: [
    {
      id: "demo-op-1",
      text: "Measure with a real profile before changing concurrency primitives.",
      source: "claude-code",
      date: "2026-10-18",
      session_id: "demo-night-beat-2",
      seq: 4
    },
    {
      id: "demo-op-2",
      text: "Keep runtime dependencies at zero when Node standard library already solves it.",
      source: "codex",
      date: "2026-11-11",
      session_id: "demo-op-sess-2",
      seq: 7
    },
    {
      id: "demo-op-3",
      text: "Do not silently fall back to fake zero values when telemetry is missing.",
      source: "claude-code",
      date: "2026-09-03",
      session_id: "demo-op-sess-3",
      seq: 3
    },
    {
      id: "demo-op-4",
      text: "Prove every fix against the real CLI entrypoint, not only unit mocks.",
      source: "codex",
      date: "2026-08-22",
      session_id: "demo-op-sess-4",
      seq: 11
    },
    {
      id: "demo-op-5",
      text: "Never mutate user databases during read-only inspection or test runs.",
      source: "claude-code",
      date: "2026-07-14",
      session_id: "demo-op-sess-5",
      seq: 5
    },
    {
      id: "demo-op-6",
      text: "Cut speculative abstractions and keep the diff focused on the requested path.",
      source: "cursor",
      date: "2026-06-09",
      session_id: "demo-op-sess-6",
      seq: 9
    },
    {
      id: "demo-op-7",
      text: "Escape embedded JSON safely before interpolating into inline HTML scripts.",
      source: "codex",
      date: "2026-12-04",
      session_id: "demo-op-sess-7",
      seq: 6
    },
    {
      id: "demo-op-8",
      text: "Make tests fail when the guarded invariant is broken before calling them green.",
      source: "claude-code",
      date: "2026-12-19",
      session_id: "demo-op-sess-8",
      seq: 2
    }
  ],
  unfinished_q4: [
    {
      project: "recall-org/recap",
      date: "2026-12-27",
      source: "codex",
      title: "Add static Pages preview workflow for synthetic showcase personas",
      messages: 26,
      session_id: "demo-q4-thread-1"
    },
    {
      project: "open-telemetry/weaver",
      date: "2026-12-21",
      source: "claude-code",
      title: "Emit compact metric registry diff report for breaking schema checks",
      messages: 31,
      session_id: "demo-q4-thread-2"
    },
    {
      project: "hyper-rs/http-bench",
      date: "2026-12-15",
      source: "gemini-cli",
      title: "Compare io_uring batch submit sizes across Linux 6.12 kernels",
      messages: 19,
      session_id: "demo-q4-thread-3"
    }
  ],
  hardest_file: {
    repo: "hyper-rs/http-bench",
    file: "pool_scheduler.rs",
    ext: ".rs",
    agents: 4,
    sessions: 42,
    span: "Feb 14 -> Nov 28"
  },
  monthly_sessions: demoMonthlySessions,
  monthly_tokens: demoMonthlyTokens,
  hourly_sessions: [
    162, 148, 118, 86, 52, 28, 19, 34, 96, 198, 264, 286,
    174, 212, 278, 294, 268, 224, 152, 128, 142, 168, 186, 175
  ],
  daily_heatmap: demoGrid.heatmap,
  top_repos: [
    { repo: "recall-org/recap", sessions: 842, agents: 6 },
    { repo: "open-telemetry/weaver", sessions: 714, agents: 5 },
    { repo: "hyper-rs/http-bench", sessions: 628, agents: 5 },
    { repo: "sql-kit/lite-query", sessions: 412, agents: 4 },
    { repo: "wasm-edge/router", sessions: 348, agents: 3 },
    { repo: "vec-index/flat-store", sessions: 286, agents: 3 }
  ],
  commit_night_stat: { night: 39, total: 94, pct: 41 }
};
