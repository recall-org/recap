import type {
  PromptCompression,
  PromptEcho,
  QuarterlyMix,
  RepoStat
} from "../contracts/payload.js";
import {
  collectRepeatedTemplatePrefixes,
  isHumanNarrativeText,
  isToolCallMessage
} from "./human-filter.js";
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
  conversationKey: string;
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
  entrypoint: string;
}

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 3_600_000;

export function buildSessionTemplatePrefixes(sessions: NormalizedSession[]): Set<string> {
  return collectRepeatedTemplatePrefixes(
    sessions.map((session) => ({
      conversationKey: session.conversationKey,
      text: scrubSecrets(session.title)
    }))
  );
}

export function isHumanSession(session: NormalizedSession): boolean {
  return session.threadRole !== "subagent";
}

export function isHumanNarrativeSession(
  session: NormalizedSession,
  repeatedPrefixes?: ReadonlySet<string>
): boolean {
  return (
    isHumanSession(session) &&
    isHumanNarrativeText(scrubSecrets(session.title), repeatedPrefixes)
  );
}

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

function resolveSessionProject(record: RecallSessionRecord): string {
  const candidates = [record.repo_slug, record.repo_name];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim().length > 0) {
      const cleaned = scrubSecrets(sanitizeFilePath(candidate)).replace(/^\/+|\/+$/g, "");
      if (cleaned.length > 0 && cleaned !== "." && cleaned.toLowerCase() !== "unknown") {
        return cleaned;
      }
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

export function resolveConversationKey(
  record: RecallSessionRecord,
  id: string,
  source: string
): string {
  if (Array.isArray(record.topology?.parents)) {
    const lineageParent = record.topology.parents.find((parent) => {
      const rel = typeof parent.relation === "string" ? parent.relation.trim().toLowerCase() : "";
      return (
        (rel === "fork" || rel === "resume") &&
        typeof parent.source === "string" &&
        parent.source.trim().length > 0 &&
        typeof parent.source_id === "string" &&
        parent.source_id.trim().length > 0
      );
    });
    if (lineageParent) {
      return `${lineageParent.source!.trim()}:${lineageParent.source_id!.trim()}`;
    }
  }
  const sourceId = typeof record.source_id === "string" ? record.source_id.trim() : "";
  return sourceId.length > 0 ? `${source}:${sourceId}` : `${source}:${id}`;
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
    const entrypoint =
      typeof record.entrypoint === "string" ? record.entrypoint.trim().toLowerCase() : "";
    const source =
      typeof record.source === "string" && record.source.trim().length > 0
        ? record.source.trim()
        : "unknown";

    result.push({
      id,
      conversationKey: resolveConversationKey(record, id, source),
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
      threadRole,
      entrypoint
    });
  }

  result.sort((a, b) => a.startedAtMs - b.startedAtMs || a.id.localeCompare(b.id));
  return result;
}

export function isPromptMessage(msg: RecallSessionMessage): boolean {
  const origin = typeof msg.origin === "string" ? msg.origin.trim().toLowerCase() : "";
  if (origin === "context" || origin === "automation" || origin === "tool" || origin === "system") {
    return false;
  }
  const sourceKind = typeof msg.source_kind === "string" ? msg.source_kind.trim().toLowerCase() : "";
  if (
    sourceKind === "tool_result" ||
    sourceKind === "tool" ||
    sourceKind === "system" ||
    sourceKind === "context" ||
    sourceKind === "automation"
  ) {
    return false;
  }
  return true;
}

function pickUserPromptFromMessages(
  messages: RecallSessionMessage[] | undefined,
  repeatedPrefixes?: ReadonlySet<string>
): string {
  if (!Array.isArray(messages) || messages.length === 0) {
    return "";
  }
  const nonToolUserMessages: string[] = [];
  let afterToolCall = false;
  for (const msg of messages) {
    const content = typeof msg.content === "string" ? msg.content : "";
    if (msg.role === "assistant") {
      afterToolCall = isToolCallMessage(content);
      continue;
    }
    if (msg.role !== "user") {
      continue;
    }
    if (afterToolCall) {
      continue;
    }
    if (!isPromptMessage(msg)) continue;
    const collapsed = content.replace(/\s+/g, " ").trim();
    if (collapsed.length === 0) {
      continue;
    }
    if (isHumanNarrativeText(scrubSecrets(collapsed), repeatedPrefixes)) {
      return collapsed;
    }
    nonToolUserMessages.push(collapsed);
  }
  return nonToolUserMessages[0] ?? "";
}

export async function resolvePromptEcho(
  session: NormalizedSession | undefined,
  recallBin: string | undefined,
  cache: Map<string, string>,
  repeatedPrefixes?: ReadonlySet<string>
): Promise<PromptEcho> {
  if (!session) {
    return { date: "", time: "", source: "", text: "", session_id: "", project: "" };
  }
  let rawPrompt = cache.get(session.id);
  if (rawPrompt === undefined) {
    try {
      const shown = await runRecallSessionShow(session.id, { recallBin, maxChars: 2000 });
      const extracted = pickUserPromptFromMessages(shown.messages, repeatedPrefixes);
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

export function computeFallbackPromptCompression(
  sessions: NormalizedSession[],
  repeatedPrefixes?: ReadonlySet<string>
): PromptCompression[] {
  const prefixes = repeatedPrefixes ?? buildSessionTemplatePrefixes(sessions);
  const buckets: number[][] = [[], [], [], []];
  for (const session of sessions) {
    if (!isHumanNarrativeSession(session, prefixes)) {
      continue;
    }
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
