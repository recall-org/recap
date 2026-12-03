import type { PersonaData } from "../../contracts/payload.js";
import { buildDeterministicHeatmap } from "./heatmap.js";

const coldMonthlySessions = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 94, 24];
const coldMonthlyTokens = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 326400000, 86400000];
const coldGrid = buildDeterministicHeatmap(2026, 11, 4, 12, 3, coldMonthlySessions, coldMonthlyTokens, 1, 6);

const singleMonthlySessions = [0, 28, 64, 52, 58, 58, 62, 66, 57, 71, 82, 42];
const singleMonthlyTokens = [
  0, 74000000, 165000000, 138000000, 152000000, 161000000,
  178000000, 194000000, 171000000, 224000000, 261000000, 122000000
];
const singleGrid = buildDeterministicHeatmap(2026, 2, 12, 12, 2, singleMonthlySessions, singleMonthlyTokens, 2, 0);

export const coldPersona: PersonaData = {
  label: "30d Cold-Install (GC Gap)",
  year: 2026,
  date_window: "Nov 04 - Dec 03, 2026 (Observed)",
  coverage_warning: "Less than 45 days observed (30d window). Some CLIs prune local logs after 30 days by default; missing Q1-Q3 periods stay omitted instead of shown as 0%. Enable `recall sync schedule` to preserve all of next year.",
  total_sessions: 118,
  active_days: coldGrid.activeDays,
  longest_streak: coldGrid.longestStreak,
  agents_count: 3,
  hosts_count: 1,
  parent_links: 14,
  night_share_pct: 18.6,
  cache_reuse_pct: 79.4,
  total_tokens: 412800000,
  core_skills: 4,
  occasional_skills: 9,
  token_breakdown: {
    total_tokens: 412800000,
    input_tokens: 48200000,
    output_tokens: 11400000,
    cache_read_tokens: 327800000,
    cache_write_tokens: 21200000,
    reasoning_tokens: 4200000,
    models_count: 3
  },
  top_sources: [
    {
      source: "claude-code",
      sessions: 62,
      messages: 1480,
      tokens: 248600000,
      input_tokens: 26100000,
      output_tokens: 6800000,
      cache_read_tokens: 201200000
    },
    {
      source: "codex",
      sessions: 41,
      messages: 920,
      tokens: 164200000,
      input_tokens: 22100000,
      output_tokens: 4600000,
      cache_read_tokens: 126600000
    },
    {
      source: "cursor",
      sessions: 15,
      messages: 210,
      tokens: 0,
      input_tokens: 0,
      output_tokens: 0,
      cache_read_tokens: 0
    }
  ],
  favorite_models: [
    {
      model: "claude-opus-4-6",
      provider: "anthropic",
      tokens: 214000000,
      input_tokens: 22000000,
      output_tokens: 5800000,
      cache_read_tokens: 175000000,
      sessions: 54,
      events: 890,
      sources: ["claude-code"]
    },
    {
      model: "gpt-5.3-codex",
      provider: "openai",
      tokens: 164200000,
      input_tokens: 22100000,
      output_tokens: 4600000,
      cache_read_tokens: 126600000,
      sessions: 41,
      events: 640,
      sources: ["codex"]
    },
    {
      model: "claude-sonnet-4-6",
      provider: "anthropic",
      tokens: 34600000,
      input_tokens: 4100000,
      output_tokens: 1000000,
      cache_read_tokens: 26200000,
      sessions: 12,
      events: 170,
      sources: ["claude-code"]
    }
  ],
  quarterly_mix: [
    {
      quarter: "Q4 (30d)",
      total_sessions: 118,
      top: [
        { source: "claude-code", sessions: 62, pct: 52.5 },
        { source: "codex", sessions: 41, pct: 34.7 },
        { source: "cursor", sessions: 15, pct: 12.7 }
      ]
    }
  ],
  first_prompt: {
    date: "2026-11-04",
    time: "21:14",
    source: "cursor",
    text: "Explain why this tokio channel deadlocks when the worker drops early.",
    session_id: "cold-demo-first-001",
    project: "worker-pool"
  },
  latest_prompt: {
    date: "2026-12-03",
    time: "01:40",
    source: "claude-code",
    text: "Fix the failing retry test and keep the diff under 40 lines.",
    session_id: "cold-demo-last-002",
    project: "worker-pool"
  },
  prompt_compression: [
    { quarter: "Wk 1", median_chars: 94, samples: 26 },
    { quarter: "Wk 2", median_chars: 72, samples: 31 },
    { quarter: "Wk 3", median_chars: 54, samples: 29 },
    { quarter: "Wk 4", median_chars: 38, samples: 32 }
  ],
  top_catchphrases: [
    { text: "keep it small", count: 14, top_source: "claude-code", top_source_pct: 71, night_count: 5 },
    { text: "run tests", count: 11, top_source: "codex", top_source_pct: 64, night_count: 3 },
    { text: "why did that fail", count: 9, top_source: "claude-code", top_source_pct: 56, night_count: 4 },
    { text: "revert that", count: 6, top_source: "cursor", top_source_pct: 67, night_count: 2 }
  ],
  night_catchphrases: [
    { text: "keep it small", count: 5, total_count: 14, top_source: "claude-code" },
    { text: "why did that fail", count: 4, total_count: 9, top_source: "claude-code" },
    { text: "run tests", count: 3, total_count: 11, top_source: "codex" }
  ],
  longest_night: {
    date: "2026-11-28",
    window: "23:12 -> 02:44",
    duration_label: "3h 32m",
    duration_min: 212,
    project: "worker-pool",
    agents: ["claude-code", "codex"],
    sessions: 4,
    messages: 68,
    beats: [
      { time: "23:12", source: "claude-code", snippet: "Reproduce the flaky timeout under cargo test --release", events: 14, session_id: "cold-night-001" },
      { time: "00:25", source: "claude-code", snippet: "Stop refactoring the logger, only trace the shutdown lock", events: 21, session_id: "cold-night-002" },
      { time: "01:18", source: "codex", snippet: "Apply the minimal drop-order patch and verify 20 runs", events: 33, session_id: "cold-night-003" },
      { time: "02:44", source: "codex", snippet: "All 20 stress iterations passed, ready to commit", events: 8, session_id: "cold-night-004" }
    ]
  },
  lost_prototypes: [
    {
      project: "sqlite-diff-toy",
      date_range: "Nov 09 -> Nov 10",
      days_dormant: 23,
      sessions: 3,
      messages: 34,
      sources: ["cursor", "codex"],
      opening_prompt: "Build a quick CLI that diffs two SQLite schemas side by side",
      last_session_id: "cold-lost-001"
    }
  ],
  operator_corrections: [
    { id: "cold-1", text: "Stop refactoring the logger, only trace the shutdown lock", source: "claude-code", date: "2026-11-28", session_id: "cold-night-002", seq: 6 },
    { id: "cold-2", text: "Fix the failing retry test and keep the diff under 40 lines.", source: "claude-code", date: "2026-12-03", session_id: "cold-demo-last-002", seq: 1 }
  ],
  unfinished_q4: [
    { project: "worker-pool", date: "2026-12-03", source: "claude-code", title: "Fix retry backoff jitter under shutdown", messages: 18, session_id: "cold-demo-last-002" }
  ],
  hardest_file: { repo: "worker-pool", file: "queue.rs", ext: ".rs", agents: 2, sessions: 9, span: "Nov 06 -> Dec 02" },
  monthly_sessions: coldMonthlySessions,
  monthly_tokens: coldMonthlyTokens,
  hourly_sessions: [6, 5, 4, 2, 1, 0, 0, 1, 3, 6, 8, 9, 5, 6, 8, 10, 9, 7, 5, 4, 5, 6, 5, 3],
  daily_heatmap: coldGrid.heatmap,
  top_repos: [
    { repo: "worker-pool", sessions: 84, agents: 3 },
    { repo: "sqlite-diff-toy", sessions: 14, agents: 2 }
  ],
  commit_night_stat: { night: 4, total: 9, pct: 44 }
};

export const singlePersona: PersonaData = {
  label: "Single-Agent Loyalist",
  year: 2026,
  date_window: "Feb 12 - Dec 02, 2026",
  coverage_warning: "Single-agent year detected (codex 100%). Cross-agent migration rows stay intentionally blank under strict proof silence.",
  total_sessions: 640,
  active_days: singleGrid.activeDays,
  longest_streak: singleGrid.longestStreak,
  agents_count: 1,
  hosts_count: 1,
  parent_links: 42,
  night_share_pct: 11.4,
  cache_reuse_pct: 87.9,
  total_tokens: 1840000000,
  core_skills: 6,
  occasional_skills: 4,
  token_breakdown: {
    total_tokens: 1840000000,
    input_tokens: 164000000,
    output_tokens: 39000000,
    cache_read_tokens: 1618000000,
    cache_write_tokens: 12000000,
    reasoning_tokens: 7000000,
    models_count: 2
  },
  top_sources: [
    {
      source: "codex",
      sessions: 640,
      messages: 14820,
      tokens: 1840000000,
      input_tokens: 164000000,
      output_tokens: 39000000,
      cache_read_tokens: 1618000000
    }
  ],
  favorite_models: [
    {
      model: "gpt-5.3-codex",
      provider: "openai",
      tokens: 1310000000,
      input_tokens: 112000000,
      output_tokens: 27000000,
      cache_read_tokens: 1160000000,
      sessions: 442,
      events: 8120,
      sources: ["codex"]
    },
    {
      model: "gpt-5.2",
      provider: "openai",
      tokens: 530000000,
      input_tokens: 52000000,
      output_tokens: 12000000,
      cache_read_tokens: 458000000,
      sessions: 198,
      events: 3480,
      sources: ["codex"]
    }
  ],
  quarterly_mix: [
    { quarter: "Q1", total_sessions: 92, top: [{ source: "codex", sessions: 92, pct: 100.0 }] },
    { quarter: "Q2", total_sessions: 168, top: [{ source: "codex", sessions: 168, pct: 100.0 }] },
    { quarter: "Q3", total_sessions: 185, top: [{ source: "codex", sessions: 185, pct: 100.0 }] },
    { quarter: "Q4", total_sessions: 195, top: [{ source: "codex", sessions: 195, pct: 100.0 }] }
  ],
  first_prompt: {
    date: "2026-02-12",
    time: "10:05",
    source: "codex",
    text: "Scaffold a Go HTTP proxy that logs upstream p99 latency without allocations.",
    session_id: "single-first-001",
    project: "edge-proxy"
  },
  latest_prompt: {
    date: "2026-12-02",
    time: "18:22",
    source: "codex",
    text: "Benchmark zero-copy framing against main and print the table.",
    session_id: "single-last-002",
    project: "edge-proxy"
  },
  prompt_compression: [
    { quarter: "Q1", median_chars: 88, samples: 92 },
    { quarter: "Q2", median_chars: 64, samples: 168 },
    { quarter: "Q3", median_chars: 49, samples: 185 },
    { quarter: "Q4", median_chars: 34, samples: 195 }
  ],
  top_catchphrases: [
    { text: "bench it", count: 47, top_source: "codex", top_source_pct: 100, night_count: 6 },
    { text: "go test ./...", count: 39, top_source: "codex", top_source_pct: 100, night_count: 4 },
    { text: "no new deps", count: 22, top_source: "codex", top_source_pct: 100, night_count: 3 },
    { text: "simplify", count: 19, top_source: "codex", top_source_pct: 100, night_count: 2 }
  ],
  night_catchphrases: [
    { text: "bench it", count: 6, total_count: 47, top_source: "codex" },
    { text: "go test ./...", count: 4, total_count: 39, top_source: "codex" },
    { text: "no new deps", count: 3, total_count: 22, top_source: "codex" }
  ],
  longest_night: {
    date: "2026-08-19",
    window: "22:40 -> 02:15",
    duration_label: "3h 35m",
    duration_min: 215,
    project: "edge-proxy",
    agents: ["codex"],
    sessions: 5,
    messages: 92,
    beats: [
      { time: "22:40", source: "codex", snippet: "Find why p99 jumps every 60 seconds under keep-alive", events: 19, session_id: "single-n1" },
      { time: "23:55", source: "codex", snippet: "Inspect GC pause profile instead of guessing pool sizes", events: 28, session_id: "single-n2" },
      { time: "01:20", source: "codex", snippet: "Reuse header buffers per worker goroutine", events: 31, session_id: "single-n3" },
      { time: "02:15", source: "codex", snippet: "p99 dropped from 48ms to 6ms; keep the regression bench", events: 12, session_id: "single-n4" }
    ]
  },
  lost_prototypes: [
    {
      project: "dns-replay",
      date_range: "Jun 06 -> Jun 08",
      days_dormant: 178,
      sessions: 4,
      messages: 51,
      sources: ["codex"],
      opening_prompt: "Replay captured pcap DNS queries against a local stub resolver",
      last_session_id: "single-lost-001"
    }
  ],
  operator_corrections: [
    { id: "sin-1", text: "Inspect GC pause profile instead of guessing pool sizes", source: "codex", date: "2026-08-19", session_id: "single-n2", seq: 4 },
    { id: "sin-2", text: "No new third-party dependencies for a 30-line ring buffer", source: "codex", date: "2026-05-14", session_id: "single-c2", seq: 9 }
  ],
  unfinished_q4: [
    { project: "edge-proxy", date: "2026-12-02", source: "codex", title: "Zero-copy framing benchmark follow-up", messages: 14, session_id: "single-last-002" }
  ],
  hardest_file: { repo: "edge-proxy", file: "proxy.go", ext: ".go", agents: 1, sessions: 31, span: "Feb 12 -> Nov 29" },
  monthly_sessions: singleMonthlySessions,
  monthly_tokens: singleMonthlyTokens,
  hourly_sessions: [14, 11, 8, 4, 2, 1, 2, 6, 18, 42, 58, 61, 34, 48, 66, 62, 54, 41, 22, 16, 14, 16, 12, 8],
  daily_heatmap: singleGrid.heatmap,
  top_repos: [
    { repo: "edge-proxy", sessions: 512, agents: 1 },
    { repo: "dns-replay", sessions: 48, agents: 1 }
  ],
  commit_night_stat: { night: 7, total: 31, pct: 23 }
};
