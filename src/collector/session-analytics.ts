import path from "node:path";

import type {
  LongestNight,
  LostPrototype,
  NightBeat,
  PromptCompression,
  PromptEcho,
  QuarterlyMix,
  RepoStat,
  UnfinishedThread
} from "../contracts/payload.js";
import {
  type SourceAggregateInput,
  normalizeRawTokens,
  roundOneDecimal,
  toNonNegativeInt
} from "./metrics.js";
import {
  type RecallSessionMessage,
  type RecallSessionRecord,
  normalizeTimestampMs,
  runRecallSessionShow
} from "./recall-cli.js";
import { sanitizeFilePath, scrubSecrets, truncateScrubbed } from "./scrub.js";

export interface NormalizedSession {
  id: string;
  source: string;
  title: string;
  project: string;
  startedAtMs: number;
  endAtMs: number;
  date: string;
  time: string;
  monthIndex: number;
  hour: number;
  messageCount: number;
  hostIds: string[];
  parentCount: number;
  threadRole: string;
}

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;
const SYSTEM_BOILERPLATE_PATTERN =
  /^<(?:system-reminder|environment_context|user_instructions|command-name|local-command-caveat)\b/i;
const OPEN_THREAD_PATTERN =
  /(?:\b(?:wip|todo|fix|draft|investigate|debug|unfinished|pending|blocked|follow[- ]?up)\b|待办|未完成|继续|排查)/i;

function formatLocalDate(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatLocalTime(ms: number): string {
  const d = new Date(ms);
  const h = String(d.getHours()).padStart(2, "0");
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

function formatDurationLabel(minutes: number): string {
  if (minutes <= 0) {
    return "";
  }
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) {
    return `${mins}m`;
  }
  if (mins === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${mins}m`;
}

function resolveSessionProject(record: RecallSessionRecord): string {
  const candidates = [record.repo_slug, record.repo_name, record.project];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim().length > 0) {
      const cleaned = sanitizeFilePath(candidate);
      if (cleaned.length > 0) {
        return cleaned;
      }
    }
  }
  const dirCandidate =
    record.directory ??
    (Array.isArray(record.locations)
      ? record.locations.find((loc) => typeof loc.directory === "string" && loc.directory.trim().length > 0)
          ?.directory
      : undefined);
  if (typeof dirCandidate === "string" && dirCandidate.trim().length > 0) {
    const cleaned = sanitizeFilePath(dirCandidate);
    const base = path.posix.basename(cleaned);
    if (base.length > 0 && base !== "." && base !== "/") {
      return base;
    }
  }
  return "";
}

function resolveSessionText(record: RecallSessionRecord): string {
  const candidates = [record.custom_title, record.title, record.summary, record.snippet];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  return "";
}

export function normalizeYearSessions(records: RecallSessionRecord[], year: number): NormalizedSession[] {
  const result: NormalizedSession[] = [];
  for (const record of records) {
    const id = typeof record.id === "string" ? record.id.trim() : "";
    if (id.length === 0) {
      continue;
    }
    const startedAtMs =
      normalizeTimestampMs(record.started_at) ?? normalizeTimestampMs(record.updated_at);
    if (startedAtMs === null) {
      continue;
    }
    const startDate = new Date(startedAtMs);
    if (startDate.getFullYear() !== year) {
      continue;
    }

    const updatedAtMs = normalizeTimestampMs(record.updated_at);
    const messageCount = toNonNegativeInt(record.message_count);
    const durationMin = toNonNegativeInt(record.duration_minutes);
    let endAtMs = startedAtMs + Math.max(1, Math.min(messageCount || 1, 30)) * MS_PER_MINUTE;
    if (durationMin > 0) {
      endAtMs = startedAtMs + Math.min(durationMin, 8 * 60) * MS_PER_MINUTE;
    } else if (
      updatedAtMs !== null &&
      updatedAtMs > startedAtMs &&
      updatedAtMs - startedAtMs <= 8 * MS_PER_HOUR
    ) {
      endAtMs = updatedAtMs;
    }

    const hostIds = new Set<string>();
    if (Array.isArray(record.locations)) {
      for (const loc of record.locations) {
        const hostId = typeof loc.host?.id === "string" ? loc.host.id.trim() : "";
        if (hostId.length > 0) {
          hostIds.add(hostId);
        }
      }
    }

    const parentCount = Array.isArray(record.topology?.parents) ? record.topology.parents.length : 0;
    const threadRole =
      typeof record.topology?.thread_role === "string"
        ? record.topology.thread_role.trim().toLowerCase()
        : "";
    const source =
      typeof record.source === "string" && record.source.trim().length > 0
        ? record.source.trim()
        : "unknown";

    result.push({
      id,
      source,
      title: resolveSessionText(record),
      project: resolveSessionProject(record),
      startedAtMs,
      endAtMs,
      date: formatLocalDate(startedAtMs),
      time: formatLocalTime(startedAtMs),
      monthIndex: startDate.getMonth(),
      hour: startDate.getHours(),
      messageCount,
      hostIds: Array.from(hostIds),
      parentCount,
      threadRole
    });
  }

  result.sort((a, b) => a.startedAtMs - b.startedAtMs || a.id.localeCompare(b.id));
  return result;
}

function pickUserPromptFromMessages(messages: RecallSessionMessage[] | undefined): string {
  if (!Array.isArray(messages) || messages.length === 0) {
    return "";
  }
  const userMessages = messages
    .filter((msg) => msg.role === "user" && typeof msg.content === "string")
    .map((msg) => msg.content!.replace(/\s+/g, " ").trim())
    .filter((text) => text.length > 0);
  if (userMessages.length === 0) {
    return "";
  }
  const substantive = userMessages.find((text) => !SYSTEM_BOILERPLATE_PATTERN.test(text));
  return substantive ?? userMessages[0];
}

export async function resolvePromptEcho(
  session: NormalizedSession | undefined,
  recallBin: string | undefined,
  cache: Map<string, string>
): Promise<PromptEcho> {
  if (!session) {
    return { date: "", time: "", source: "", text: "", session_id: "", project: "" };
  }
  let rawPrompt = cache.get(session.id);
  if (rawPrompt === undefined) {
    try {
      const shown = await runRecallSessionShow(session.id, { recallBin, maxChars: 2000 });
      const extracted = pickUserPromptFromMessages(shown.messages);
      rawPrompt = extracted.length > 0 ? extracted : session.title;
    } catch {
      rawPrompt = session.title;
    }
    cache.set(session.id, rawPrompt);
  }

  return {
    date: session.date,
    time: session.time,
    source: session.source,
    text: truncateScrubbed(rawPrompt, 220),
    session_id: session.id,
    project: session.project
  };
}

function computeMedian(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid];
  }
  return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export function computeFallbackPromptCompression(sessions: NormalizedSession[]): PromptCompression[] {
  const buckets: number[][] = [[], [], [], []];
  for (const session of sessions) {
    const cleaned = scrubSecrets(session.title).replace(/\s+/g, " ").trim();
    if (cleaned.length > 0) {
      buckets[Math.floor(session.monthIndex / 3)].push(cleaned.length);
    }
  }
  return [0, 1, 2, 3].map((q) => ({
    quarter: `Q${q + 1}`,
    median_chars: computeMedian(buckets[q]),
    samples: buckets[q].length
  }));
}

export function computeQuarterlyMix(sessions: NormalizedSession[]): QuarterlyMix[] {
  const quarterMaps = [0, 1, 2, 3].map(() => new Map<string, number>());
  const quarterTotals = [0, 0, 0, 0];

  for (const session of sessions) {
    const q = Math.floor(session.monthIndex / 3);
    quarterTotals[q] += 1;
    quarterMaps[q].set(session.source, (quarterMaps[q].get(session.source) ?? 0) + 1);
  }

  return [0, 1, 2, 3].map((q) => {
    const total = quarterTotals[q];
    const top = Array.from(quarterMaps[q].entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 5)
      .map(([source, count]) => ({
        source,
        sessions: count,
        pct: total > 0 ? roundOneDecimal((count / total) * 100) : 0
      }));
    return { quarter: `Q${q + 1}`, total_sessions: total, top };
  });
}

export function computeTopRepos(sessions: NormalizedSession[]): RepoStat[] {
  const repoMap = new Map<string, { sessions: number; agents: Set<string> }>();
  for (const session of sessions) {
    const repo = session.project.trim();
    if (repo.length === 0) {
      continue;
    }
    let bucket = repoMap.get(repo);
    if (!bucket) {
      bucket = { sessions: 0, agents: new Set() };
      repoMap.set(repo, bucket);
    }
    bucket.sessions += 1;
    bucket.agents.add(session.source);
  }

  return Array.from(repoMap.entries())
    .map(([repo, bucket]) => ({
      repo,
      sessions: bucket.sessions,
      agents: bucket.agents.size
    }))
    .sort((a, b) => b.sessions - a.sessions || b.agents - a.agents || a.repo.localeCompare(b.repo))
    .slice(0, 10);
}

function getCodingNightKey(ms: number): string {
  const d = new Date(ms);
  if (d.getHours() < 6) {
    const prev = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
    return formatLocalDate(prev.getTime());
  }
  return formatLocalDate(ms);
}

function selectUpToSixBeats(cluster: NormalizedSession[]): NightBeat[] {
  const picked: NormalizedSession[] = [];
  if (cluster.length <= 6) {
    picked.push(...cluster);
  } else {
    const lastIdx = cluster.length - 1;
    const indices = new Set<number>();
    for (let i = 0; i < 6; i += 1) {
      indices.add(Math.round((i * lastIdx) / 5));
    }
    for (const idx of Array.from(indices).sort((a, b) => a - b)) {
      picked.push(cluster[idx]);
    }
  }
  return picked.map((session) => ({
    time: session.time,
    source: session.source,
    snippet: truncateScrubbed(session.title || session.project || "Late-night session", 120),
    events: session.messageCount,
    session_id: session.id
  }));
}

export function computeLongestNight(sessions: NormalizedSession[]): LongestNight {
  const empty: LongestNight = {
    date: "",
    window: "",
    duration_label: "",
    duration_min: 0,
    project: "",
    agents: [],
    sessions: 0,
    messages: 0,
    beats: []
  };

  const lateSessions = sessions.filter((s) => s.hour >= 22 || s.hour < 6);
  if (lateSessions.length === 0) {
    return empty;
  }

  const byNight = new Map<string, NormalizedSession[]>();
  for (const session of lateSessions) {
    const key = getCodingNightKey(session.startedAtMs);
    const list = byNight.get(key) ?? [];
    list.push(session);
    byNight.set(key, list);
  }

  interface NightCandidate {
    nightDate: string;
    startMs: number;
    endMs: number;
    durationMin: number;
    sessions: NormalizedSession[];
    totalMessages: number;
  }

  let best: NightCandidate | null = null;

  for (const [nightDate, nightSessions] of byNight.entries()) {
    nightSessions.sort((a, b) => a.startedAtMs - b.startedAtMs || a.id.localeCompare(b.id));
    const [ny, nm, nd] = nightDate.split("-").map(Number);
    const morningCapMs = new Date(ny, nm - 1, nd + 1, 7, 0, 0, 0).getTime();

    const clusters: NormalizedSession[][] = [];
    let currentCluster: NormalizedSession[] = [];
    let currentEndMs = 0;

    for (const session of nightSessions) {
      const cappedEnd = Math.min(session.endAtMs, morningCapMs);
      const effectiveEnd = Math.max(session.startedAtMs + MS_PER_MINUTE, cappedEnd);
      if (currentCluster.length === 0) {
        currentCluster = [session];
        currentEndMs = effectiveEnd;
      } else if (session.startedAtMs - currentEndMs <= 2 * MS_PER_HOUR) {
        currentCluster.push(session);
        if (effectiveEnd > currentEndMs) {
          currentEndMs = effectiveEnd;
        }
      } else {
        clusters.push(currentCluster);
        currentCluster = [session];
        currentEndMs = effectiveEnd;
      }
    }
    if (currentCluster.length > 0) {
      clusters.push(currentCluster);
    }

    for (const cluster of clusters) {
      const startMs = cluster[0].startedAtMs;
      let endMs = startMs + MS_PER_MINUTE;
      let totalMessages = 0;
      for (const s of cluster) {
        totalMessages += s.messageCount;
        const capped = Math.min(s.endAtMs, morningCapMs);
        if (capped > endMs) {
          endMs = capped;
        }
      }
      const durationMin = Math.max(1, Math.round((endMs - startMs) / MS_PER_MINUTE));
      const candidate: NightCandidate = {
        nightDate,
        startMs,
        endMs,
        durationMin,
        sessions: cluster,
        totalMessages
      };
      if (
        !best ||
        candidate.durationMin > best.durationMin ||
        (candidate.durationMin === best.durationMin &&
          candidate.sessions.length > best.sessions.length) ||
        (candidate.durationMin === best.durationMin &&
          candidate.sessions.length === best.sessions.length &&
          candidate.totalMessages > best.totalMessages)
      ) {
        best = candidate;
      }
    }
  }

  if (!best) {
    return empty;
  }

  const projectCounts = new Map<string, number>();
  const agentSet = new Set<string>();
  for (const s of best.sessions) {
    agentSet.add(s.source);
    if (s.project.length > 0) {
      projectCounts.set(s.project, (projectCounts.get(s.project) ?? 0) + 1);
    }
  }
  let topProject = "";
  let topProjectCount = -1;
  for (const [proj, count] of projectCounts.entries()) {
    if (count > topProjectCount || (count === topProjectCount && proj.localeCompare(topProject) < 0)) {
      topProject = proj;
      topProjectCount = count;
    }
  }

  return {
    date: formatLocalDate(best.startMs),
    window: `${formatLocalTime(best.startMs)}–${formatLocalTime(best.endMs)}`,
    duration_label: formatDurationLabel(best.durationMin),
    duration_min: best.durationMin,
    project: topProject,
    agents: Array.from(agentSet).sort(),
    sessions: best.sessions.length,
    messages: best.totalMessages,
    beats: selectUpToSixBeats(best.sessions)
  };
}

export function computeLostPrototypes(sessions: NormalizedSession[]): LostPrototype[] {
  if (sessions.length === 0) {
    return [];
  }
  const latestMs = sessions[sessions.length - 1].startedAtMs;
  const byProject = new Map<string, NormalizedSession[]>();
  for (const session of sessions) {
    const project = session.project.trim();
    if (project.length === 0 || project.toLowerCase() === "unknown") {
      continue;
    }
    const list = byProject.get(project) ?? [];
    list.push(session);
    byProject.set(project, list);
  }

  const results: LostPrototype[] = [];
  for (const [project, list] of byProject.entries()) {
    if (list.length < 2) {
      continue;
    }
    const totalMessages = list.reduce((sum, s) => sum + s.messageCount, 0);
    if (totalMessages < 10) {
      continue;
    }
    const first = list[0];
    const last = list[list.length - 1];
    const daysDormant = Math.floor((latestMs - last.startedAtMs) / MS_PER_DAY);
    if (daysDormant < 30) {
      continue;
    }
    const sources = Array.from(new Set(list.map((s) => s.source))).sort();
    results.push({
      project,
      date_range: first.date === last.date ? first.date : `${first.date} .. ${last.date}`,
      days_dormant: daysDormant,
      sessions: list.length,
      messages: totalMessages,
      sources,
      opening_prompt: truncateScrubbed(first.title || project, 160),
      last_session_id: last.id
    });
  }

  return results
    .sort(
      (a, b) =>
        b.sessions - a.sessions ||
        b.messages - a.messages ||
        b.days_dormant - a.days_dormant ||
        a.project.localeCompare(b.project)
    )
    .slice(0, 6);
}

export function computeUnfinishedQ4(sessions: NormalizedSession[]): UnfinishedThread[] {
  const q4 = sessions.filter((s) => s.monthIndex >= 9);
  if (q4.length === 0) {
    return [];
  }
  const candidates = q4.filter((s) => s.messageCount >= 4 || OPEN_THREAD_PATTERN.test(s.title));
  const pool = candidates.length > 0 ? candidates : q4;

  return [...pool]
    .sort(
      (a, b) =>
        b.messageCount - a.messageCount ||
        b.startedAtMs - a.startedAtMs ||
        a.id.localeCompare(b.id)
    )
    .slice(0, 6)
    .map((session) => ({
      project: session.project,
      date: session.date,
      source: session.source,
      title: truncateScrubbed(session.title || session.project || "Untitled session", 140),
      messages: session.messageCount,
      session_id: session.id
    }));
}

export function mergeTopSources(
  sessions: NormalizedSession[],
  usageSources: SourceAggregateInput[]
): SourceAggregateInput[] {
  const sessionMap = new Map<string, { sessions: number; messages: number }>();
  for (const s of sessions) {
    const current = sessionMap.get(s.source) ?? { sessions: 0, messages: 0 };
    current.sessions += 1;
    current.messages += s.messageCount;
    sessionMap.set(s.source, current);
  }

  const usageMap = new Map<
    string,
    {
      sessions: number;
      input_tokens: number;
      output_tokens: number;
      cache_read_tokens: number;
      cache_write_tokens: number;
      reasoning_tokens: number;
    }
  >();
  for (const entry of usageSources) {
    const source = entry.source.trim();
    if (source.length === 0) {
      continue;
    }
    const tokens = normalizeRawTokens(entry);
    const current = usageMap.get(source) ?? {
      sessions: 0,
      input_tokens: 0,
      output_tokens: 0,
      cache_read_tokens: 0,
      cache_write_tokens: 0,
      reasoning_tokens: 0
    };
    current.sessions += toNonNegativeInt(entry.sessions);
    current.input_tokens += tokens.input_tokens;
    current.output_tokens += tokens.output_tokens;
    current.cache_read_tokens += tokens.cache_read_tokens;
    current.cache_write_tokens += tokens.cache_write_tokens;
    current.reasoning_tokens += tokens.reasoning_tokens;
    usageMap.set(source, current);
  }

  const allSources = new Set<string>([...sessionMap.keys(), ...usageMap.keys()]);
  const merged: SourceAggregateInput[] = [];
  for (const source of allSources) {
    const sess = sessionMap.get(source);
    const usage = usageMap.get(source);
    merged.push({
      source,
      sessions: sess ? sess.sessions : usage?.sessions ?? 0,
      messages: sess ? sess.messages : 0,
      input_tokens: usage?.input_tokens ?? 0,
      output_tokens: usage?.output_tokens ?? 0,
      cache_read_tokens: usage?.cache_read_tokens ?? 0,
      cache_write_tokens: usage?.cache_write_tokens ?? 0,
      reasoning_tokens: usage?.reasoning_tokens ?? 0
    });
  }
  return merged;
}
