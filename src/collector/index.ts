import {
  PAYLOAD_SCHEMA_VERSION,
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
  resolveRecallBin,
  runRecallExport,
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
import { createActivityCollector } from "./activity.js";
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
  UsageJsonPayload
};

export interface CollectOptions {
  year?: number;
  label?: string;
  recallBin?: string;
  sync?: boolean;
  personaKey?: string;
  now?: Date;
}

export async function collectLocalRecap(options?: CollectOptions): Promise<RewindPayload> {
  const startedClock = Date.now();
  const year = options?.year ?? (options?.now ?? new Date()).getFullYear();
  const recallBin = options?.recallBin;
  const personaKey = options?.personaKey?.trim() || "local";

  const activities = createActivityCollector(year);
  const synced = options?.sync ? await runRecallSessionList({ recallBin, sync: true }) : null;
  const [infoJson, usageJson, allSessions, exportCount] = await Promise.all([
    runRecallInfo({ recallBin }),
    runRecallUsage({ recallBin, year }),
    synced ?? runRecallSessionList({ recallBin }),
    runRecallExport(resolveRecallBin(recallBin), activities.add)
  ]);
  if (exportCount !== allSessions.length) {
    throw new Error("The session list and export counts differ. Run Recap again after indexing finishes.");
  }
  const activity = activities.finish();

  const label = scrubSecrets(options?.label?.trim() || "local");
  const usageBaseline = usageJsonToPersonaData(usageJson, { year, label });
  const yearSessions = normalizeYearSessions(allSessions, year);
  const repeatedTitlePrefixes = buildSessionTemplatePrefixes(yearSessions);
  for (const prefix of activity.repeated_template_prefixes) {
    repeatedTitlePrefixes.add(prefix);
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

  let total_sessions = yearSessions.length;
  if (!total_sessions && usageBaseline.total_sessions) {
    const allUsage = await runRecallUsage({ recallBin });
    total_sessions = usageJsonToPersonaData(allUsage, { year, label }).total_sessions;
  }
  const effectiveMonthlySessions =
    yearSessions.length > 0 ? monthly_sessions : usageBaseline.monthly_sessions;

  const usageSourceInputs = (usageJson.by_source ?? []).map((entry) => ({
    source: entry.source ?? "",
    sessions: entry.sessions ?? 0,
    ...normalizeRawTokens(entry.tokens)
  }));
  const top_sources = computeTopSources(mergeTopSources(yearSessions, usageSourceInputs));
  const { favorite_models, token_breakdown, cache_reuse_pct } = usageBaseline;

  const distinctAgents = new Set<string>(yearSessions.map((s) => s.source));
  if (distinctAgents.size === 0) {
    for (const s of top_sources) {
      distinctAgents.add(s.source);
    }
  }

  let hosts_count = sessionHostIds.size;
  if (hosts_count === 0 && total_sessions > 0 && infoJson.remote?.host?.id) {
    hosts_count = 1;
  }

  const parent_links = sessionParentLinks;

  const night_share_pct =
    yearSessions.length > 0 ? roundOneDecimal((nightSessionsCount / yearSessions.length) * 100) : 0;

  const prompt_compression = activity.prompt_compression.some((q) => q.samples > 0)
    ? activity.prompt_compression
    : computeFallbackPromptCompression(yearSessions, repeatedTitlePrefixes);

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
    core_skills: activity.core_skills,
    occasional_skills: activity.occasional_skills,
    token_breakdown,
    top_sources,
    favorite_models,
    quarterly_mix:
      yearSessions.length > 0 ? computeQuarterlyMix(yearSessions) : usageBaseline.quarterly_mix,
    first_prompt,
    latest_prompt,
    prompt_compression,
    top_catchphrases: activity.top_catchphrases,
    night_catchphrases: activity.night_catchphrases,
    longest_night: computeLongestNight(yearSessions, repeatedTitlePrefixes),
    lost_prototypes: computeLostPrototypes(yearSessions, repeatedTitlePrefixes),
    operator_corrections: activity.operator_corrections,
    unfinished_q4: computeUnfinishedQ4(yearSessions, repeatedTitlePrefixes),
    hardest_file: activity.hardest_file,
    monthly_sessions: effectiveMonthlySessions,
    monthly_tokens: usageBaseline.monthly_tokens,
    hourly_sessions,
    daily_heatmap,
    top_repos: computeTopRepos(yearSessions),
    commit_night_stat: activity.commit_night_stat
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
