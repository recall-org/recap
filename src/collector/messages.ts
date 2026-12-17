import type {
  Catchphrase,
  CommitNightStat,
  NightCatchphrase,
  OperatorCorrection,
  PromptCompression
} from "../contracts/payload.js";
import {
  collectRepeatedTemplatePrefixes,
  isHumanCatchphrase,
  isHumanCorrection,
  isHumanNarrativeText,
  isProtocolMachineText,
  isToolCallMessage
} from "./human-filter.js";
import { roundOneDecimal, toNonNegativeInt } from "./metrics.js";
import { type ActivityRecord, normalizeTimestampMs } from "./recall-cli.js";
import { scrubSecrets, truncateScrubbed } from "./scrub.js";

import { isPromptMessage, resolveConversationKey } from "./session-analytics.js";

const COMMIT_PROMPT_PATTERN =
  /(?:\bgit\s+commit\b|(?:^|\s)\/commit\b|\bcommit\b|提交代码|帮我提交|提交一下|打个\s*commit)/i;
const CORRECTION_PATTERN =
  /(?:不要|别再|别用|别改|别加|不用|禁止|永远不要|改成|不是这样|不对|错了吧|停下|先别|\b(?:don't|do not|never|stop|instead|always|wrong|please don't|do not add|don't touch)\b)/i;
const TRAILING_PUNCT_PATTERN = /[.!?。！？,，:：;；]+$/g;

export function formatLocalDate(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function isInTargetYear(ms: number | null, year: number): ms is number {
  if (ms === null) {
    return false;
  }
  return new Date(ms).getFullYear() === year;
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

function normalizeCatchphraseKey(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim().replace(TRAILING_PUNCT_PATTERN, "").trim();
}

interface PreparedRow {
  session_id: string;
  conversationKey: string;
  scrubbed: string;
  rawLen: number;
  ts: number;
  seq: number;
  source: string;
}

export function createMessageCollector(year: number) {
  const rows: PreparedRow[] = [];
  function add({ session, message_previews }: ActivityRecord) {
    if (session.topology?.thread_role === "subagent") return;
    const source = session.source.trim();
    const conversationKey = resolveConversationKey(session, session.id, source);
    let afterToolCall = false;
    for (const msg of message_previews) {
      const ts = normalizeTimestampMs(msg.timestamp ?? session.started_at);
      if (!isInTargetYear(ts, year)) continue;
      const content = msg.content ?? "";
      if (msg.role === "assistant") {
        afterToolCall = isToolCallMessage(content);
        continue;
      }
      if (afterToolCall || msg.role !== "user" || !isPromptMessage(msg)) continue;
      const rawLen = msg.content_chars;
      const raw = content.replace(/\s+/g, " ").trim();
      if (isProtocolMachineText(raw)) continue;
      const scrubbed = scrubSecrets(raw).replace(/\s+/g, " ").trim();
      if (isProtocolMachineText(scrubbed)) continue;
      rows.push({
        session_id: session.id,
        source,
        conversationKey,
        ts,
        scrubbed,
        seq: toNonNegativeInt(msg.seq),
        rawLen
      });
    }
  }
  return { add, finish: () => summarizeMessages(rows) };
}

function summarizeMessages(rows: PreparedRow[]) {
  const top_catchphrases: Catchphrase[] = [];
  const night_catchphrases: NightCatchphrase[] = [];
  let commit_night_stat: CommitNightStat = { night: 0, total: 0, pct: 0 };
  const operator_corrections: OperatorCorrection[] = [];
  const prompt_compression: PromptCompression[] = ["Q1", "Q2", "Q3", "Q4"].map((quarter) => ({
    quarter,
    median_chars: 0,
    samples: 0
  }));

  rows.sort((a, b) =>
    a.session_id < b.session_id ? -1 : a.session_id > b.session_id ? 1 : a.seq - b.seq
  );
  const seen = new Set<string>();
  const preparedRows = rows.filter(({ conversationKey, seq, scrubbed }) => {
    const key = [conversationKey, seq, scrubbed].join("\0");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const repeatedTemplatePrefixes = collectRepeatedTemplatePrefixes(
    preparedRows.map((item) => ({ conversationKey: item.conversationKey, text: item.scrubbed }))
  );

  const quarterLengths: number[][] = [[], [], [], []];
  let commitTotal = 0;
  let commitNight = 0;

  interface PhraseBucket {
    count: number;
    nightCount: number;
    sources: Map<string, number>;
    displayCounts: Map<string, number>;
  }
  const phraseBuckets = new Map<string, PhraseBucket>();
  const seenCorrectionKeys = new Set<string>();
  const correctionCandidates: Array<OperatorCorrection & { ts: number }> = [];

  for (const item of preparedRows) {
    if (!isHumanNarrativeText(item.scrubbed, repeatedTemplatePrefixes)) {
      continue;
    }

    const dateObj = new Date(item.ts);
    const hour = dateObj.getHours();
    const quarterIdx = Math.floor(dateObj.getMonth() / 3);
    const isNight = hour >= 0 && hour < 6;

    const effectiveLen = item.rawLen > 512 ? item.rawLen : item.scrubbed.length;
    quarterLengths[quarterIdx].push(effectiveLen);

    if (COMMIT_PROMPT_PATTERN.test(item.scrubbed)) {
      commitTotal += 1;
      if (isNight) {
        commitNight += 1;
      }
    }

    if (item.rawLen <= 512 && isHumanCatchphrase(item.scrubbed, repeatedTemplatePrefixes)) {
      const key = normalizeCatchphraseKey(item.scrubbed);
      if (key.length >= 2) {
        let bucket = phraseBuckets.get(key);
        if (!bucket) {
          bucket = {
            count: 0,
            nightCount: 0,
            sources: new Map(),
            displayCounts: new Map()
          };
          phraseBuckets.set(key, bucket);
        }
        bucket.count += 1;
        if (isNight) {
          bucket.nightCount += 1;
        }
        bucket.sources.set(item.source, (bucket.sources.get(item.source) ?? 0) + 1);
        bucket.displayCounts.set(item.scrubbed, (bucket.displayCounts.get(item.scrubbed) ?? 0) + 1);
      }
    }

    if (
      item.rawLen <= 512 &&
      isHumanCorrection(item.scrubbed, repeatedTemplatePrefixes) &&
      CORRECTION_PATTERN.test(item.scrubbed)
    ) {
      const corrKey = item.scrubbed.toLowerCase();
      if (!seenCorrectionKeys.has(corrKey)) {
        seenCorrectionKeys.add(corrKey);
        correctionCandidates.push({
          id: `${item.session_id}:${item.seq}`,
          text: truncateScrubbed(item.scrubbed, 200),
          source: item.source,
          date: formatLocalDate(item.ts),
          session_id: item.session_id,
          seq: item.seq,
          ts: item.ts
        });
      }
    }
  }

  for (let q = 0; q < 4; q += 1) {
    prompt_compression[q] = {
      quarter: `Q${q + 1}`,
      median_chars: computeMedian(quarterLengths[q]),
      samples: quarterLengths[q].length
    };
  }

  commit_night_stat = {
    night: commitNight,
    total: commitTotal,
    pct: commitTotal > 0 ? roundOneDecimal((commitNight / commitTotal) * 100) : 0
  };

  const phraseSummary = Array.from(phraseBuckets.values())
    .filter((bucket) => bucket.count >= 2)
    .map((bucket) => {
      let bestDisplay = "";
      let bestDisplayCount = -1;
      for (const [display, count] of bucket.displayCounts.entries()) {
        if (
          count > bestDisplayCount ||
          (count === bestDisplayCount && display.localeCompare(bestDisplay) < 0)
        ) {
          bestDisplay = display;
          bestDisplayCount = count;
        }
      }
      let topSource = "";
      let topSourceCount = -1;
      for (const [src, count] of bucket.sources.entries()) {
        if (
          count > topSourceCount ||
          (count === topSourceCount && src.localeCompare(topSource) < 0)
        ) {
          topSource = src;
          topSourceCount = count;
        }
      }
      return {
        text: bestDisplay,
        count: bucket.count,
        nightCount: bucket.nightCount,
        topSource,
        topSourcePct: bucket.count > 0 ? roundOneDecimal((topSourceCount / bucket.count) * 100) : 0
      };
    });

  for (const item of [...phraseSummary]
    .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text))
    .slice(0, 10)) {
    top_catchphrases.push({
      text: item.text,
      count: item.count,
      top_source: item.topSource,
      top_source_pct: item.topSourcePct,
      night_count: item.nightCount
    });
  }

  for (const item of phraseSummary
    .filter((entry) => entry.nightCount >= 2)
    .sort(
      (a, b) => b.nightCount - a.nightCount || b.count - a.count || a.text.localeCompare(b.text)
    )
    .slice(0, 8)) {
    night_catchphrases.push({
      text: item.text,
      count: item.nightCount,
      total_count: item.count,
      top_source: item.topSource
    });
  }

  correctionCandidates.sort((a, b) => b.ts - a.ts || a.id.localeCompare(b.id));
  for (const item of correctionCandidates.slice(0, 12)) {
    operator_corrections.push({
      id: item.id,
      text: item.text,
      source: item.source,
      date: item.date,
      session_id: item.session_id,
      seq: item.seq
    });
  }

  return {
    top_catchphrases,
    night_catchphrases,
    commit_night_stat,
    operator_corrections,
    prompt_compression,
    repeated_template_prefixes: Array.from(repeatedTemplatePrefixes)
  };
}
