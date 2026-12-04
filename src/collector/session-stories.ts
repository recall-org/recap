import type {
  LongestNight,
  LostPrototype,
  NightBeat,
  UnfinishedThread
} from "../contracts/payload.js";
import { isHumanNarrativeText } from "./human-filter.js";
import { scrubSecrets, truncateScrubbed } from "./scrub.js";
import {
  type NormalizedSession,
  buildSessionTemplatePrefixes,
  isHumanNarrativeSession,
  isHumanSession
} from "./session-analytics.js";

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;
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

function getCodingNightKey(ms: number): string {
  const d = new Date(ms);
  if (d.getHours() < 6) {
    const prev = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
    return formatLocalDate(prev.getTime());
  }
  return formatLocalDate(ms);
}

function selectUpToSixBeats(
  cluster: NormalizedSession[],
  repeatedPrefixes: ReadonlySet<string>
): NightBeat[] {
  const narrativePool = cluster.filter((s) => isHumanNarrativeSession(s, repeatedPrefixes));
  const sourcePool = narrativePool.length > 0 ? narrativePool : cluster;
  const picked: NormalizedSession[] = [];
  if (sourcePool.length <= 6) {
    picked.push(...sourcePool);
  } else {
    const lastIdx = sourcePool.length - 1;
    const indices = new Set<number>();
    for (let i = 0; i < 6; i += 1) {
      indices.add(Math.round((i * lastIdx) / 5));
    }
    for (const idx of Array.from(indices).sort((a, b) => a - b)) {
      picked.push(sourcePool[idx]);
    }
  }
  return picked.map((session) => {
    const fallbackLabel = `${session.source} · ${session.messageCount} msgs`;
    const scrubbedTitle = scrubSecrets(session.title);
    const rawSnippet = isHumanNarrativeText(scrubbedTitle, repeatedPrefixes)
      ? session.title
      : fallbackLabel;
    return {
      time: session.time,
      source: session.source,
      snippet: truncateScrubbed(rawSnippet, 120),
      events: session.messageCount,
      session_id: session.id
    };
  });
}

export function computeLongestNight(
  sessions: NormalizedSession[],
  repeatedPrefixes?: ReadonlySet<string>
): LongestNight {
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

  const prefixes = repeatedPrefixes ?? buildSessionTemplatePrefixes(sessions);
  const lateNarrative = sessions.filter(
    (s) => isHumanNarrativeSession(s, prefixes) && (s.hour >= 22 || s.hour < 6)
  );
  const lateHuman = sessions.filter((s) => isHumanSession(s) && (s.hour >= 22 || s.hour < 6));
  const lateSessions =
    lateNarrative.length > 0
      ? lateNarrative
      : lateHuman.length > 0
        ? lateHuman
        : sessions.filter((s) => s.hour >= 22 || s.hour < 6);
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
    beats: selectUpToSixBeats(best.sessions, prefixes)
  };
}

export function computeLostPrototypes(
  sessions: NormalizedSession[],
  repeatedPrefixes?: ReadonlySet<string>
): LostPrototype[] {
  if (sessions.length === 0) {
    return [];
  }
  const prefixes = repeatedPrefixes ?? buildSessionTemplatePrefixes(sessions);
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
    const openingSession =
      list.find((s) => isHumanNarrativeSession(s, prefixes)) ??
      list.find(isHumanSession) ??
      first;
    const scrubbedTitle = scrubSecrets(openingSession.title);
    const openingText = isHumanNarrativeText(scrubbedTitle, prefixes)
      ? openingSession.title
      : `${openingSession.source} · ${openingSession.messageCount} msgs`;
    results.push({
      project,
      date_range: first.date === last.date ? first.date : `${first.date} .. ${last.date}`,
      days_dormant: daysDormant,
      sessions: list.length,
      messages: totalMessages,
      sources,
      opening_prompt: truncateScrubbed(openingText, 160),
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

export function computeUnfinishedQ4(
  sessions: NormalizedSession[],
  repeatedPrefixes?: ReadonlySet<string>
): UnfinishedThread[] {
  const q4 = sessions.filter((s) => s.monthIndex >= 9);
  if (q4.length === 0) {
    return [];
  }
  const prefixes = repeatedPrefixes ?? buildSessionTemplatePrefixes(sessions);
  const humanNarrativeQ4 = q4.filter((s) => isHumanNarrativeSession(s, prefixes));
  const humanQ4 = q4.filter(isHumanSession);
  const basePool =
    humanNarrativeQ4.length > 0
      ? humanNarrativeQ4
      : humanQ4.length > 0
        ? humanQ4
        : q4;
  const candidates = basePool.filter((s) => s.messageCount >= 4 || OPEN_THREAD_PATTERN.test(s.title));
  const pool = candidates.length > 0 ? candidates : basePool;

  return [...pool]
    .sort(
      (a, b) =>
        b.messageCount - a.messageCount ||
        b.startedAtMs - a.startedAtMs ||
        a.id.localeCompare(b.id)
    )
    .slice(0, 6)
    .map((session) => {
      const scrubbedTitle = scrubSecrets(session.title);
      return {
        project: session.project,
        date: session.date,
        source: session.source,
        title: truncateScrubbed(
          isHumanNarrativeText(scrubbedTitle, prefixes)
            ? session.title
            : `${session.source} · ${session.messageCount} msgs`,
          140
        ),
        messages: session.messageCount,
        session_id: session.id
      };
    });
}
