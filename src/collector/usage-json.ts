import type {
  PersonaData,
  PromptCompression,
  QuarterlyMix
} from "../contracts/payload.js";
import {
  type ModelUsageInput,
  type RawTokenTotals,
  type SourceAggregateInput,
  buildTokenBreakdown,
  computeCacheReusePct,
  computeCoverageWarning,
  computeFavoriteModels,
  computeLongestStreak,
  computeTopSources,
  countDistinctModels,
  normalizeRawTokens,
  parseDateToUtcDay,
  roundOneDecimal,
  toNonNegativeInt
} from "./metrics.js";
import { scrubSecrets } from "./scrub.js";

export {
  buildTokenBreakdown,
  computeCacheReusePct,
  computeCoverageWarning,
  computeFavoriteModels,
  computeLongestStreak,
  computeTopSources,
  countDistinctModels,
  normalizeRawTokens,
  parseDateToUtcDay,
  roundOneDecimal,
  toNonNegativeInt
};
export type { ModelUsageInput, RawTokenTotals, SourceAggregateInput };

export interface UsageJsonEntry {
  source?: string;
  provider?: string;
  model?: string;
  period?: string;
  sessions?: number;
  events?: number;
  tokens?: RawTokenTotals;
}

export interface UsageJsonPayload {
  summary?: {
    events?: number;
    sessions?: number;
    sources?: number;
    models?: number;
    tokens?: RawTokenTotals;
  };
  by_source?: UsageJsonEntry[];
  by_model?: UsageJsonEntry[];
  daily?: UsageJsonEntry[];
  weekly?: UsageJsonEntry[];
  monthly?: UsageJsonEntry[];
}

export interface UsageJsonOptions {
  year?: number;
  label?: string;
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_PATTERN = /^(\d{4})-(\d{2})$/;

function asUsageJsonPayload(raw: unknown): UsageJsonPayload {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Invalid Recall usage JSON payload: expected an object.");
  }
  return raw as UsageJsonPayload;
}

function inferYearFromUsage(payload: UsageJsonPayload): number {
  let maxYear = 0;
  for (const entry of payload.daily ?? []) {
    const match = typeof entry.period === "string" ? DATE_PATTERN.exec(entry.period.trim()) : null;
    if (match) {
      const y = Number(match[1]);
      if (y > maxYear) {
        maxYear = y;
      }
    }
  }
  for (const entry of payload.monthly ?? []) {
    const match = typeof entry.period === "string" ? MONTH_PATTERN.exec(entry.period.trim()) : null;
    if (match) {
      const y = Number(match[1]);
      if (y > maxYear) {
        maxYear = y;
      }
    }
  }
  return maxYear > 0 ? maxYear : new Date().getFullYear();
}

export function usageJsonToPersonaData(
  raw: unknown,
  options?: UsageJsonOptions
): PersonaData {
  const payload = asUsageJsonPayload(raw);
  const year = options?.year ?? inferYearFromUsage(payload);
  const label = scrubSecrets(options?.label?.trim() || "local");

  const dailyRows = Array.isArray(payload.daily) ? payload.daily : [];
  const monthlyRows = Array.isArray(payload.monthly) ? payload.monthly : [];
  const bySourceRows = Array.isArray(payload.by_source) ? payload.by_source : [];
  const byModelRows = Array.isArray(payload.by_model) ? payload.by_model : [];

  const yearPrefix = `${year}-`;
  let hasOutOfYearEntries = false;

  const dailyInYear: Array<{
    period: string;
    monthIndex: number;
    sessions: number;
    tokens: ReturnType<typeof normalizeRawTokens>;
  }> = [];
  for (const row of dailyRows) {
    const period = typeof row.period === "string" ? row.period.trim() : "";
    const match = DATE_PATTERN.exec(period);
    if (!match) {
      continue;
    }
    const rowYear = Number(match[1]);
    const monthIndex = Number(match[2]) - 1;
    if (monthIndex < 0 || monthIndex > 11) {
      continue;
    }
    if (rowYear !== year) {
      hasOutOfYearEntries = true;
      continue;
    }
    dailyInYear.push({
      period,
      monthIndex,
      sessions: toNonNegativeInt(row.sessions),
      tokens: normalizeRawTokens(row.tokens)
    });
  }

  const monthlyInYear: Array<{
    period: string;
    monthIndex: number;
    sessions: number;
    tokens: ReturnType<typeof normalizeRawTokens>;
  }> = [];
  for (const row of monthlyRows) {
    const period = typeof row.period === "string" ? row.period.trim() : "";
    const match = MONTH_PATTERN.exec(period);
    if (!match) {
      continue;
    }
    const rowYear = Number(match[1]);
    const monthIndex = Number(match[2]) - 1;
    if (monthIndex < 0 || monthIndex > 11) {
      continue;
    }
    if (rowYear !== year) {
      hasOutOfYearEntries = true;
      continue;
    }
    monthlyInYear.push({
      period,
      monthIndex,
      sessions: toNonNegativeInt(row.sessions),
      tokens: normalizeRawTokens(row.tokens)
    });
  }

  const daily_heatmap: Record<string, [number, number]> = {};
  const monthlyFromDailySessions = Array<number>(12).fill(0);
  const monthlyFromDailyTokens = Array<number>(12).fill(0);
  const dailyTokenSums = {
    input_tokens: 0,
    output_tokens: 0,
    cache_read_tokens: 0,
    cache_write_tokens: 0,
    reasoning_tokens: 0
  };

  for (const row of dailyInYear) {
    const prev = daily_heatmap[row.period];
    if (prev) {
      prev[0] += row.sessions;
      prev[1] += row.tokens.total_tokens;
    } else {
      daily_heatmap[row.period] = [row.sessions, row.tokens.total_tokens];
    }
    monthlyFromDailySessions[row.monthIndex] += row.sessions;
    monthlyFromDailyTokens[row.monthIndex] += row.tokens.total_tokens;
    dailyTokenSums.input_tokens += row.tokens.input_tokens;
    dailyTokenSums.output_tokens += row.tokens.output_tokens;
    dailyTokenSums.cache_read_tokens += row.tokens.cache_read_tokens;
    dailyTokenSums.cache_write_tokens += row.tokens.cache_write_tokens;
    dailyTokenSums.reasoning_tokens += row.tokens.reasoning_tokens;
  }

  const monthly_sessions = Array<number>(12).fill(0);
  const monthly_tokens = Array<number>(12).fill(0);
  const monthlyTokenSums = {
    input_tokens: 0,
    output_tokens: 0,
    cache_read_tokens: 0,
    cache_write_tokens: 0,
    reasoning_tokens: 0
  };
  const monthsWithMonthlyData = new Set<number>();

  for (const row of monthlyInYear) {
    monthsWithMonthlyData.add(row.monthIndex);
    monthly_sessions[row.monthIndex] += row.sessions;
    monthly_tokens[row.monthIndex] += row.tokens.total_tokens;
    monthlyTokenSums.input_tokens += row.tokens.input_tokens;
    monthlyTokenSums.output_tokens += row.tokens.output_tokens;
    monthlyTokenSums.cache_read_tokens += row.tokens.cache_read_tokens;
    monthlyTokenSums.cache_write_tokens += row.tokens.cache_write_tokens;
    monthlyTokenSums.reasoning_tokens += row.tokens.reasoning_tokens;
  }

  for (let m = 0; m < 12; m += 1) {
    if (!monthsWithMonthlyData.has(m)) {
      monthly_sessions[m] = monthlyFromDailySessions[m];
      monthly_tokens[m] = monthlyFromDailyTokens[m];
    }
  }

  const hasYearData = dailyInYear.length > 0 || monthlyInYear.length > 0;
  const dailyTotalTokens = normalizeRawTokens(dailyTokenSums).total_tokens;
  const monthlyTotalTokens = normalizeRawTokens(monthlyTokenSums).total_tokens;

  let effectiveTokens: RawTokenTotals;
  if (dailyTotalTokens > 0) {
    effectiveTokens = dailyTokenSums;
  } else if (monthlyTotalTokens > 0) {
    effectiveTokens = monthlyTokenSums;
  } else if (!hasOutOfYearEntries && payload.summary?.tokens) {
    effectiveTokens = payload.summary.tokens;
  } else {
    effectiveTokens = {};
  }

  const useBreakdown = hasYearData || !hasOutOfYearEntries;
  const favorite_models = useBreakdown
    ? computeFavoriteModels(
        byModelRows.map((entry) => ({
          source: entry.source,
          provider: entry.provider,
          model: entry.model,
          sessions: entry.sessions,
          events: entry.events,
          tokens: entry.tokens
        }))
      )
    : [];
  const modelsCount = useBreakdown
    ? countDistinctModels(byModelRows.map((entry) => ({ model: entry.model })))
    : 0;

  const top_sources = useBreakdown
    ? computeTopSources(
        bySourceRows.map((entry) => {
          const t = normalizeRawTokens(entry.tokens);
          return {
            source: entry.source ?? "",
            sessions: toNonNegativeInt(entry.sessions),
            messages: 0,
            input_tokens: t.input_tokens,
            output_tokens: t.output_tokens,
            cache_read_tokens: t.cache_read_tokens,
            cache_write_tokens: t.cache_write_tokens,
            reasoning_tokens: t.reasoning_tokens
          };
        })
      )
    : [];

  const token_breakdown = buildTokenBreakdown(effectiveTokens, modelsCount);
  const cache_reuse_pct = computeCacheReusePct(token_breakdown);

  const activeDates = Object.entries(daily_heatmap)
    .filter(([, [sessions, tokens]]) => sessions > 0 || tokens > 0)
    .map(([date]) => date)
    .sort();
  const active_days = activeDates.length;
  const longest_streak = computeLongestStreak(activeDates);

  let total_sessions = 0;
  if (!hasOutOfYearEntries && payload.summary && toNonNegativeInt(payload.summary.sessions) > 0) {
    total_sessions = toNonNegativeInt(payload.summary.sessions);
  } else if (monthlyInYear.length > 0) {
    total_sessions = monthly_sessions.reduce((acc, value) => acc + value, 0);
  } else {
    total_sessions = dailyInYear.reduce((acc, row) => acc + row.sessions, 0);
  }

  let date_window = `${yearPrefix}01-01 .. ${yearPrefix}12-31`;
  if (activeDates.length > 0) {
    date_window = `${activeDates[0]} .. ${activeDates[activeDates.length - 1]}`;
  } else if (monthlyInYear.length > 0) {
    const monthsSorted = monthlyInYear.map((m) => m.period).sort();
    date_window = `${monthsSorted[0]} .. ${monthsSorted[monthsSorted.length - 1]}`;
  }

  const coverage_warning = computeCoverageWarning(activeDates, year);

  const quarterly_mix: QuarterlyMix[] = [0, 1, 2, 3].map((q) => ({
    quarter: `Q${q + 1}`,
    total_sessions: monthly_sessions[q * 3] + monthly_sessions[q * 3 + 1] + monthly_sessions[q * 3 + 2],
    top: []
  }));

  const prompt_compression: PromptCompression[] = ["Q1", "Q2", "Q3", "Q4"].map((quarter) => ({
    quarter,
    median_chars: 0,
    samples: 0
  }));

  return {
    label,
    year,
    date_window,
    coverage_warning,
    total_sessions,
    active_days,
    longest_streak,
    agents_count: top_sources.length,
    hosts_count: 0,
    parent_links: 0,
    night_share_pct: 0,
    cache_reuse_pct,
    total_tokens: token_breakdown.total_tokens,
    core_skills: 0,
    occasional_skills: 0,
    token_breakdown,
    top_sources,
    favorite_models,
    quarterly_mix,
    first_prompt: { date: "", time: "", source: "", text: "", session_id: "", project: "" },
    latest_prompt: { date: "", time: "", source: "", text: "", session_id: "", project: "" },
    prompt_compression,
    top_catchphrases: [],
    night_catchphrases: [],
    longest_night: {
      date: "",
      window: "",
      duration_label: "",
      duration_min: 0,
      project: "",
      agents: [],
      sessions: 0,
      messages: 0,
      beats: []
    },
    lost_prototypes: [],
    operator_corrections: [],
    unfinished_q4: [],
    hardest_file: { repo: "", file: "", ext: "", agents: 0, sessions: 0, span: "" },
    monthly_sessions,
    monthly_tokens,
    hourly_sessions: Array<number>(24).fill(0),
    daily_heatmap,
    top_repos: [],
    commit_night_stat: { night: 0, total: 0, pct: 0 }
  };
}
