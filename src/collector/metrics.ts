import type {
  AgentStat,
  FavoriteModel,
  TokenBreakdown
} from "../contracts/payload.js";

export interface RawTokenTotals {
  input_tokens?: number;
  output_tokens?: number;
  cache_read_tokens?: number;
  cache_write_tokens?: number;
  reasoning_tokens?: number;
  total_tokens?: number;
}

export interface SourceAggregateInput {
  source: string;
  sessions: number;
  messages?: number;
  input_tokens?: number;
  output_tokens?: number;
  cache_read_tokens?: number;
  cache_write_tokens?: number;
  reasoning_tokens?: number;
}

export interface ModelUsageInput {
  source?: string;
  provider?: string;
  model?: string;
  sessions?: number;
  events?: number;
  input_tokens?: number;
  output_tokens?: number;
  cache_read_tokens?: number;
  cache_write_tokens?: number;
  reasoning_tokens?: number;
  tokens?: RawTokenTotals;
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export function toNonNegativeInt(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return 0;
  }
  return Math.trunc(value);
}

export function roundOneDecimal(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.round(value * 10) / 10;
}

export function normalizeRawTokens(raw?: RawTokenTotals | null): {
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
  reasoning_tokens: number;
  total_tokens: number;
} {
  const input_tokens = toNonNegativeInt(raw?.input_tokens);
  const output_tokens = toNonNegativeInt(raw?.output_tokens);
  const cache_read_tokens = toNonNegativeInt(raw?.cache_read_tokens);
  const cache_write_tokens = toNonNegativeInt(raw?.cache_write_tokens);
  const reasoning_tokens = toNonNegativeInt(raw?.reasoning_tokens);
  const total_tokens =
    input_tokens + output_tokens + cache_read_tokens + cache_write_tokens + reasoning_tokens;
  return {
    input_tokens,
    output_tokens,
    cache_read_tokens,
    cache_write_tokens,
    reasoning_tokens,
    total_tokens
  };
}

export function buildTokenBreakdown(
  tokens: Partial<RawTokenTotals> | null | undefined,
  modelsCount: number
): TokenBreakdown {
  const normalized = normalizeRawTokens(tokens);
  return {
    total_tokens: normalized.total_tokens,
    input_tokens: normalized.input_tokens,
    output_tokens: normalized.output_tokens,
    cache_read_tokens: normalized.cache_read_tokens,
    cache_write_tokens: normalized.cache_write_tokens,
    reasoning_tokens: normalized.reasoning_tokens,
    models_count: toNonNegativeInt(modelsCount)
  };
}

export function computeCacheReusePct(tokens: {
  input_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens?: number;
}): number {
  const input = toNonNegativeInt(tokens.input_tokens);
  const cacheRead = toNonNegativeInt(tokens.cache_read_tokens);
  const cacheWrite = toNonNegativeInt(tokens.cache_write_tokens);
  const denom = input + cacheRead + cacheWrite;
  if (denom <= 0) {
    return 0;
  }
  return roundOneDecimal((cacheRead / denom) * 100);
}

export function computeTopSources(
  entries: SourceAggregateInput[],
  topLimit = 10
): AgentStat[] {
  const merged = new Map<string, AgentStat>();
  for (const entry of entries) {
    const source = typeof entry.source === "string" ? entry.source.trim() : "";
    if (source.length === 0) {
      continue;
    }
    const tokens = normalizeRawTokens(entry);
    const existing = merged.get(source);
    if (!existing) {
      merged.set(source, {
        source,
        sessions: toNonNegativeInt(entry.sessions),
        messages: toNonNegativeInt(entry.messages),
        tokens: tokens.total_tokens,
        input_tokens: tokens.input_tokens,
        output_tokens: tokens.output_tokens,
        cache_read_tokens: tokens.cache_read_tokens
      });
    } else {
      existing.sessions += toNonNegativeInt(entry.sessions);
      existing.messages += toNonNegativeInt(entry.messages);
      existing.tokens += tokens.total_tokens;
      existing.input_tokens += tokens.input_tokens;
      existing.output_tokens += tokens.output_tokens;
      existing.cache_read_tokens += tokens.cache_read_tokens;
    }
  }

  const all = Array.from(merged.values());
  const bySessions = [...all]
    .sort((a, b) => b.sessions - a.sessions || b.tokens - a.tokens || a.source.localeCompare(b.source))
    .slice(0, topLimit);
  const byTokens = [...all]
    .sort((a, b) => b.tokens - a.tokens || b.sessions - a.sessions || a.source.localeCompare(b.source))
    .slice(0, topLimit);

  const selected = new Map<string, AgentStat>();
  for (const item of bySessions) {
    selected.set(item.source, item);
  }
  for (const item of byTokens) {
    selected.set(item.source, item);
  }

  return Array.from(selected.values()).sort(
    (a, b) => b.sessions - a.sessions || b.tokens - a.tokens || a.source.localeCompare(b.source)
  );
}

function isValidModelName(model: string): boolean {
  const trimmed = model.trim();
  if (trimmed.length === 0) {
    return false;
  }
  return trimmed.toLowerCase() !== "<synthetic>";
}

export function countDistinctModels(entries: ModelUsageInput[]): number {
  const models = new Set<string>();
  for (const entry of entries) {
    const model = typeof entry.model === "string" ? entry.model.trim() : "";
    if (isValidModelName(model)) {
      models.add(model);
    }
  }
  return models.size;
}

export function computeFavoriteModels(
  entries: ModelUsageInput[],
  topLimit = 10
): FavoriteModel[] {
  interface ModelBucket {
    model: string;
    tokens: number;
    input_tokens: number;
    output_tokens: number;
    cache_read_tokens: number;
    sessions: number;
    events: number;
    sources: Set<string>;
    providerTokens: Map<string, { tokens: number; sessions: number }>;
  }

  const buckets = new Map<string, ModelBucket>();

  for (const entry of entries) {
    const model = typeof entry.model === "string" ? entry.model.trim() : "";
    if (!isValidModelName(model)) {
      continue;
    }
    const tokenSource: RawTokenTotals = entry.tokens ?? entry;
    const normalized = normalizeRawTokens(tokenSource);
    const sessions = toNonNegativeInt(entry.sessions);
    const events = toNonNegativeInt(entry.events);
    const source = typeof entry.source === "string" ? entry.source.trim() : "";
    const provider = typeof entry.provider === "string" ? entry.provider.trim() : "";

    let bucket = buckets.get(model);
    if (!bucket) {
      bucket = {
        model,
        tokens: 0,
        input_tokens: 0,
        output_tokens: 0,
        cache_read_tokens: 0,
        sessions: 0,
        events: 0,
        sources: new Set<string>(),
        providerTokens: new Map()
      };
      buckets.set(model, bucket);
    }

    bucket.tokens += normalized.total_tokens;
    bucket.input_tokens += normalized.input_tokens;
    bucket.output_tokens += normalized.output_tokens;
    bucket.cache_read_tokens += normalized.cache_read_tokens;
    bucket.sessions += sessions;
    bucket.events += events;
    if (source.length > 0) {
      bucket.sources.add(source);
    }
    if (provider.length > 0) {
      const current = bucket.providerTokens.get(provider) ?? { tokens: 0, sessions: 0 };
      current.tokens += normalized.total_tokens;
      current.sessions += sessions;
      bucket.providerTokens.set(provider, current);
    }
  }

  const all: FavoriteModel[] = Array.from(buckets.values()).map((bucket) => {
    let dominantProvider = "";
    let bestTokens = -1;
    let bestSessions = -1;
    for (const [provider, stats] of bucket.providerTokens.entries()) {
      if (
        stats.tokens > bestTokens ||
        (stats.tokens === bestTokens && stats.sessions > bestSessions) ||
        (stats.tokens === bestTokens &&
          stats.sessions === bestSessions &&
          (dominantProvider.length === 0 || provider.localeCompare(dominantProvider) < 0))
      ) {
        dominantProvider = provider;
        bestTokens = stats.tokens;
        bestSessions = stats.sessions;
      }
    }

    return {
      model: bucket.model,
      provider: dominantProvider,
      tokens: bucket.tokens,
      input_tokens: bucket.input_tokens,
      output_tokens: bucket.output_tokens,
      cache_read_tokens: bucket.cache_read_tokens,
      sessions: bucket.sessions,
      events: bucket.events,
      sources: Array.from(bucket.sources).sort()
    };
  });

  const byTokens = [...all]
    .sort((a, b) => b.tokens - a.tokens || b.sessions - a.sessions || a.model.localeCompare(b.model))
    .slice(0, topLimit);
  const bySessions = [...all]
    .sort((a, b) => b.sessions - a.sessions || b.tokens - a.tokens || a.model.localeCompare(b.model))
    .slice(0, topLimit);

  const selected = new Map<string, FavoriteModel>();
  for (const item of byTokens) {
    selected.set(item.model, item);
  }
  for (const item of bySessions) {
    selected.set(item.model, item);
  }

  return Array.from(selected.values()).sort(
    (a, b) => b.tokens - a.tokens || b.sessions - a.sessions || a.model.localeCompare(b.model)
  );
}

export function parseDateToUtcDay(dateStr: string): number | null {
  const match = DATE_PATTERN.exec(dateStr.trim());
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const utcMs = Date.UTC(year, month - 1, day);
  const verify = new Date(utcMs);
  if (
    verify.getUTCFullYear() !== year ||
    verify.getUTCMonth() !== month - 1 ||
    verify.getUTCDate() !== day
  ) {
    return null;
  }
  return Math.floor(utcMs / MS_PER_DAY);
}

export function computeLongestStreak(activeDates: Iterable<string>): number {
  const dayNumbers = new Set<number>();
  for (const dateStr of activeDates) {
    const day = parseDateToUtcDay(dateStr);
    if (day !== null) {
      dayNumbers.add(day);
    }
  }
  if (dayNumbers.size === 0) {
    return 0;
  }
  const sorted = Array.from(dayNumbers).sort((a, b) => a - b);
  let longest = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i] === sorted[i - 1] + 1) {
      current += 1;
      if (current > longest) {
        longest = current;
      }
    } else {
      current = 1;
    }
  }
  return longest;
}

export function computeCoverageWarning(
  activeDates: string[],
  year: number
): string | null {
  if (activeDates.length === 0) {
    return `No activity recorded for ${year}.`;
  }
  const days = activeDates
    .map((d) => parseDateToUtcDay(d))
    .filter((d): d is number => d !== null)
    .sort((a, b) => a - b);
  if (days.length === 0) {
    return `No activity recorded for ${year}.`;
  }
  const spanDays = days[days.length - 1] - days[0] + 1;
  if (spanDays < 45) {
    return `Partial year coverage: only ${spanDays} calendar days (${days.length} active days) recorded in ${year}.`;
  }
  return null;
}
