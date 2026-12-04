import {
  PAYLOAD_SCHEMA_VERSION,
  type HardestFile,
  type PersonaData,
  type RewindPayload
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
  roundOneDecimal
} from "./metrics.js";
import {
  RecallCommandError,
  RecallNotFoundError,
  type RecallInfoPayload,
  type RecallSessionMessage,
  type RecallSessionRecord,
  normalizeTimestampMs,
  runRecallInfo,
  runRecallSessionList,
  runRecallSessionShow,
  runRecallSync,
  runRecallUsage
} from "./recall-cli.js";
import { sanitizeFilePath, scrubSecrets, truncateScrubbed } from "./scrub.js";
import {
  buildSessionTemplatePrefixes,
  computeFallbackPromptCompression,
  computeQuarterlyMix,
  computeTopRepos,
  isHumanNarrativeSession,
  isHumanSession,
  mergeTopSources,
  normalizeYearSessions,
  resolvePromptEcho
} from "./session-analytics.js";
import {
  computeLongestNight,
  computeLostPrototypes,
  computeUnfinishedQ4
} from "./session-stories.js";
import {
  type SqliteEnrichmentResult,
  discoverRecallDbPath,
  enrichFromSqlite
} from "./sqlite-enrichment.js";
import { type UsageJsonPayload, usageJsonToPersonaData } from "./usage-json.js";

export {
  RecallCommandError,
  RecallNotFoundError,
  buildTokenBreakdown,
  computeCacheReusePct,
  computeCoverageWarning,
  computeFavoriteModels,
  computeLongestStreak,
  computeTopSources,
  countDistinctModels,
  discoverRecallDbPath,
  enrichFromSqlite,
  normalizeTimestampMs,
  runRecallInfo,
  runRecallSessionList,
  runRecallSessionShow,
  runRecallSync,
  runRecallUsage,
  sanitizeFilePath,
  scrubSecrets,
  truncateScrubbed,
  usageJsonToPersonaData
};
export type {
  ModelUsageInput,
  RawTokenTotals,
  RecallInfoPayload,
  RecallSessionMessage,
  RecallSessionRecord,
  SourceAggregateInput,
  SqliteEnrichmentResult,
  UsageJsonPayload
};

export interface CollectOptions {
  year?: number;
  label?: string;
  recallBin?: string;
  dbPath?: string | false;
  disableSqlite?: boolean;
  sync?: boolean;
  personaKey?: string;
  now?: Date;
}

export async function collectLocalRecap(options?: CollectOptions): Promise<RewindPayload> {
  const startedClock = Date.now();
  const year = options?.year ?? (options?.now ?? new Date()).getFullYear();
  const recallBin = options?.recallBin;
  const personaKey = options?.personaKey?.trim() || "local";

  let infoJson: RecallInfoPayload;
  let usageJson: UsageJsonPayload;
  let allSessions: RecallSessionRecord[];

  if (options?.sync === true) {
    allSessions = await runRecallSessionList({ recallBin, sync: true });
    [infoJson, usageJson] = await Promise.all([
      runRecallInfo({ recallBin }),
      runRecallUsage({ recallBin })
    ]);
  } else {
    [infoJson, usageJson, allSessions] = await Promise.all([
      runRecallInfo({ recallBin }),
      runRecallUsage({ recallBin }),
      runRecallSessionList({ recallBin, sync: false })
    ]);
  }

  let sqliteData: SqliteEnrichmentResult | null = null;
  if (options?.disableSqlite !== true && options?.dbPath !== false) {
    const dbPath = discoverRecallDbPath(infoJson, options?.dbPath);
    if (dbPath) {
      sqliteData = await enrichFromSqlite(dbPath, year);
    }
  }

  const label = scrubSecrets(options?.label?.trim() || "local");
  const usageBaseline = usageJsonToPersonaData(usageJson, { year, label });
  const yearSessions = normalizeYearSessions(allSessions, year);
  const repeatedTitlePrefixes = buildSessionTemplatePrefixes(yearSessions);
  if (sqliteData?.repeated_template_prefixes) {
    for (const prefix of sqliteData.repeated_template_prefixes) {
      repeatedTitlePrefixes.add(prefix);
    }
  }

  const primaryCandidates = (() => {
    const narrativeWithMessages = yearSessions.filter(
      (s) => isHumanNarrativeSession(s, repeatedTitlePrefixes) && s.messageCount > 0
    );
    if (narrativeWithMessages.length > 0) {
      return narrativeWithMessages;
    }
    const narrative = yearSessions.filter((s) => isHumanNarrativeSession(s, repeatedTitlePrefixes));
    if (narrative.length > 0) {
      return narrative;
    }
    const withMessages = yearSessions.filter((s) => isHumanSession(s) && s.messageCount > 0);
    if (withMessages.length > 0) {
      return withMessages;
    }
    const human = yearSessions.filter(isHumanSession);
    return human.length > 0 ? human : yearSessions;
  })();

  const earliestSession = primaryCandidates[0];
  const latestSession = primaryCandidates[primaryCandidates.length - 1];
  const promptCache = new Map<string, string>();
  const [first_prompt, latest_prompt] = await Promise.all([
    resolvePromptEcho(earliestSession, recallBin, promptCache, repeatedTitlePrefixes),
    resolvePromptEcho(latestSession, recallBin, promptCache, repeatedTitlePrefixes)
  ]);

  const hourly_sessions = Array<number>(24).fill(0);
  const monthly_sessions = Array<number>(12).fill(0);
  const sessionDailyCounts = new Map<string, number>();
  const sessionHostIds = new Set<string>();
  let sessionParentLinks = 0;
  let nightSessionsCount = 0;

  for (const session of yearSessions) {
    hourly_sessions[session.hour] += 1;
    monthly_sessions[session.monthIndex] += 1;
    sessionDailyCounts.set(session.date, (sessionDailyCounts.get(session.date) ?? 0) + 1);
    for (const hostId of session.hostIds) {
      sessionHostIds.add(hostId);
    }
    sessionParentLinks += session.parentCount;
    if (session.hour >= 0 && session.hour < 6) {
      nightSessionsCount += 1;
    }
  }

  const daily_heatmap: Record<string, [number, number]> = {};
  const allDates = new Set<string>([
    ...Object.keys(usageBaseline.daily_heatmap),
    ...sessionDailyCounts.keys()
  ]);
  for (const date of Array.from(allDates).sort()) {
    const usagePair = usageBaseline.daily_heatmap[date];
    const sessCount = sessionDailyCounts.has(date)
      ? sessionDailyCounts.get(date)!
      : usagePair?.[0] ?? 0;
    const tokenCount = usagePair?.[1] ?? 0;
    if (sessCount > 0 || tokenCount > 0) {
      daily_heatmap[date] = [sessCount, tokenCount];
    }
  }

  const activeDates = Object.keys(daily_heatmap).sort();
  const active_days = activeDates.length;
  const longest_streak = computeLongestStreak(activeDates);

  const total_sessions =
    yearSessions.length > 0 ? yearSessions.length : usageBaseline.total_sessions;
  const effectiveMonthlySessions =
    yearSessions.length > 0 ? monthly_sessions : usageBaseline.monthly_sessions;

  const useSqliteUsage = sqliteData?.has_usage_rollups === true;
  const usageSourceInputs: SourceAggregateInput[] = useSqliteUsage
    ? sqliteData!.year_usage_by_source
    : usageBaseline.top_sources.map((item) => ({
        source: item.source,
        sessions: item.sessions,
        messages: item.messages,
        input_tokens: item.input_tokens,
        output_tokens: item.output_tokens,
        cache_read_tokens: item.cache_read_tokens,
        cache_write_tokens: Math.max(
          0,
          item.tokens - item.input_tokens - item.output_tokens - item.cache_read_tokens
        ),
        reasoning_tokens: 0
      }));

  const top_sources = computeTopSources(mergeTopSources(yearSessions, usageSourceInputs));

  const modelInputs: ModelUsageInput[] = useSqliteUsage
    ? sqliteData!.year_usage_by_model
    : usageBaseline.favorite_models.map((item) => ({
        provider: item.provider,
        model: item.model,
        sessions: item.sessions,
        events: item.events,
        input_tokens: item.input_tokens,
        output_tokens: item.output_tokens,
        cache_read_tokens: item.cache_read_tokens,
        cache_write_tokens: Math.max(
          0,
          item.tokens - item.input_tokens - item.output_tokens - item.cache_read_tokens
        ),
        reasoning_tokens: 0
      }));

  const favorite_models = useSqliteUsage
    ? computeFavoriteModels(modelInputs)
    : usageBaseline.favorite_models;
  const modelsCount = useSqliteUsage
    ? countDistinctModels(modelInputs)
    : usageBaseline.token_breakdown.models_count;

  const sqliteTokensTotal = sqliteData?.year_usage_tokens
    ? normalizeRawTokens(sqliteData.year_usage_tokens).total_tokens
    : 0;
  const effectiveTokenTotals: RawTokenTotals =
    useSqliteUsage &&
    sqliteData?.year_usage_tokens &&
    (sqliteTokensTotal > 0 || usageBaseline.total_tokens === 0)
      ? sqliteData.year_usage_tokens
      : usageBaseline.token_breakdown;

  const token_breakdown = buildTokenBreakdown(effectiveTokenTotals, modelsCount);
  const cache_reuse_pct = computeCacheReusePct(token_breakdown);

  const distinctAgents = new Set<string>(yearSessions.map((s) => s.source));
  if (distinctAgents.size === 0) {
    for (const s of top_sources) {
      distinctAgents.add(s.source);
    }
  }

  let hosts_count = Math.max(sessionHostIds.size, sqliteData?.hosts_count ?? 0);
  if (hosts_count === 0 && total_sessions > 0 && infoJson.remote?.host?.id) {
    hosts_count = 1;
  }

  const parent_links =
    sqliteData?.parent_links !== null && sqliteData?.parent_links !== undefined
      ? Math.max(sqliteData.parent_links, sessionParentLinks)
      : sessionParentLinks;

  const night_share_pct =
    yearSessions.length > 0 ? roundOneDecimal((nightSessionsCount / yearSessions.length) * 100) : 0;

  const hasSqlitePromptCompression =
    sqliteData !== null && sqliteData.prompt_compression.some((q) => q.samples > 0);
  const prompt_compression = hasSqlitePromptCompression
    ? sqliteData!.prompt_compression
    : computeFallbackPromptCompression(yearSessions, repeatedTitlePrefixes);

  const emptyHardestFile: HardestFile = {
    repo: "",
    file: "",
    ext: "",
    agents: 0,
    sessions: 0,
    span: ""
  };

  const date_window =
    activeDates.length > 0
      ? `${activeDates[0]} .. ${activeDates[activeDates.length - 1]}`
      : `${year}-01-01 .. ${year}-12-31`;

  const coverage_warning = computeCoverageWarning(activeDates, year);

  const persona: PersonaData = {
    label,
    year,
    date_window,
    coverage_warning,
    total_sessions,
    active_days,
    longest_streak,
    agents_count: distinctAgents.size,
    hosts_count,
    parent_links,
    night_share_pct,
    cache_reuse_pct,
    total_tokens: token_breakdown.total_tokens,
    core_skills: sqliteData?.core_skills ?? 0,
    occasional_skills: sqliteData?.occasional_skills ?? 0,
    token_breakdown,
    top_sources,
    favorite_models,
    quarterly_mix:
      yearSessions.length > 0 ? computeQuarterlyMix(yearSessions) : usageBaseline.quarterly_mix,
    first_prompt,
    latest_prompt,
    prompt_compression,
    top_catchphrases: sqliteData?.top_catchphrases ?? [],
    night_catchphrases: sqliteData?.night_catchphrases ?? [],
    longest_night: computeLongestNight(yearSessions, repeatedTitlePrefixes),
    lost_prototypes: computeLostPrototypes(yearSessions, repeatedTitlePrefixes),
    operator_corrections: sqliteData?.operator_corrections ?? [],
    unfinished_q4: computeUnfinishedQ4(yearSessions, repeatedTitlePrefixes),
    hardest_file: sqliteData?.hardest_file ?? emptyHardestFile,
    monthly_sessions: effectiveMonthlySessions,
    monthly_tokens: usageBaseline.monthly_tokens,
    hourly_sessions,
    daily_heatmap,
    top_repos: computeTopRepos(yearSessions),
    commit_night_stat: sqliteData?.commit_night_stat ?? { night: 0, total: 0, pct: 0 }
  };

  const extracted_seconds = Math.round(((Date.now() - startedClock) / 1000) * 100) / 100;

  return {
    schema_version: PAYLOAD_SCHEMA_VERSION,
    mode: "local",
    default_persona: personaKey,
    extracted_seconds,
    personas: {
      [personaKey]: persona
    }
  };
}
