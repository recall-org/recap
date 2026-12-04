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
  isProtocolMachineText
} from "./human-filter.js";
import { roundOneDecimal, toNonNegativeInt } from "./metrics.js";
import { normalizeTimestampMs } from "./recall-cli.js";
import { scrubSecrets, truncateScrubbed } from "./scrub.js";

export interface SqlitePreparedStatement {
  all(...params: unknown[]): unknown[];
}

export interface SqliteDatabaseHandle {
  exec(sql: string): void;
  prepare(sql: string): SqlitePreparedStatement;
  close(): void;
}

export interface SqliteYearBounds {
  year: number;
  yearStartMs: number;
  yearEndMs: number;
  yearStartSec: number;
  yearEndSec: number;
}

export interface SqliteMessagesResult {
  used: boolean;
  top_catchphrases: Catchphrase[];
  night_catchphrases: NightCatchphrase[];
  commit_night_stat: CommitNightStat;
  operator_corrections: OperatorCorrection[];
  prompt_compression: PromptCompression[];
  repeated_template_prefixes: string[];
}

const COMMIT_PROMPT_PATTERN =
  /(?:\bgit\s+commit\b|(?:^|\s)\/commit\b|\bcommit\b|提交代码|帮我提交|提交一下|打个\s*commit)/i;
const CORRECTION_PATTERN =
  /(?:不要|别再|别用|别改|别加|不用|禁止|永远不要|改成|不是这样|不对|错了吧|停下|先别|\b(?:don't|do not|never|stop|instead|always|wrong|please don't|do not add|don't touch)\b)/i;
const TRAILING_PUNCT_PATTERN = /[.!?。！？,，:：;；]+$/g;

export function getTableColumns(db: SqliteDatabaseHandle, tableName: string): Set<string> {
  const rows = db.prepare(`PRAGMA table_info("${tableName}")`).all() as Array<{ name?: string }>;
  const cols = new Set<string>();
  for (const row of rows) {
    if (typeof row.name === "string") {
      cols.add(row.name);
    }
  }
  return cols;
}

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
  return text
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(TRAILING_PUNCT_PATTERN, "")
    .trim();
}

export function extractSqliteMessages(
  db: SqliteDatabaseHandle,
  tables: Set<string>,
  hasValidSessions: boolean,
  bounds: SqliteYearBounds
): SqliteMessagesResult {
  const top_catchphrases: Catchphrase[] = [];
  const night_catchphrases: NightCatchphrase[] = [];
  let commit_night_stat: CommitNightStat = { night: 0, total: 0, pct: 0 };
  const operator_corrections: OperatorCorrection[] = [];
  const prompt_compression: PromptCompression[] = ["Q1", "Q2", "Q3", "Q4"].map((quarter) => ({
    quarter,
    median_chars: 0,
    samples: 0
  }));

  if (!hasValidSessions || !tables.has("messages")) {
    return {
      used: false,
      top_catchphrases,
      night_catchphrases,
      commit_night_stat,
      operator_corrections,
      prompt_compression,
      repeated_template_prefixes: []
    };
  }

  const msgCols = getTableColumns(db, "messages");
  if (
    !msgCols.has("session_id") ||
    !msgCols.has("role") ||
    !msgCols.has("content") ||
    !msgCols.has("timestamp") ||
    !msgCols.has("seq")
  ) {
    return {
      used: false,
      top_catchphrases,
      night_catchphrases,
      commit_night_stat,
      operator_corrections,
      prompt_compression,
      repeated_template_prefixes: []
    };
  }

  const sessionCols = getTableColumns(db, "sessions");
  const hasOrigin = msgCols.has("origin");
  const hasSourceKind = msgCols.has("source_kind");
  const hasThreadRole = sessionCols.has("thread_role");
  const hasSourceId = sessionCols.has("source_id");

  const lineageBySessionId = new Map<string, string>();
  if (tables.has("session_parent_links")) {
    const linkCols = getTableColumns(db, "session_parent_links");
    if (
      linkCols.has("session_id") &&
      linkCols.has("relation") &&
      linkCols.has("parent_source") &&
      linkCols.has("parent_source_id")
    ) {
      const linkRows = db
        .prepare(
          `SELECT session_id, relation, parent_source, parent_source_id
           FROM session_parent_links
           WHERE lower(relation) IN ('fork', 'resume')`
        )
        .all() as Array<{
        session_id: unknown;
        relation: unknown;
        parent_source: unknown;
        parent_source_id: unknown;
      }>;
      for (const link of linkRows) {
        const sid = typeof link.session_id === "string" ? link.session_id.trim() : "";
        const pSrc = typeof link.parent_source === "string" ? link.parent_source.trim() : "";
        const pId = typeof link.parent_source_id === "string" ? link.parent_source_id.trim() : "";
        if (sid.length > 0 && pSrc.length > 0 && pId.length > 0 && !lineageBySessionId.has(sid)) {
          lineageBySessionId.set(sid, `${pSrc}:${pId}`);
        }
      }
    }
  }

  const originFilter = hasOrigin
    ? "AND (origin IS NULL OR lower(origin) NOT IN ('context', 'automation', 'tool', 'system'))"
    : "";
  const sourceKindFilter = hasSourceKind
    ? "AND (source_kind IS NULL OR lower(source_kind) NOT IN ('tool_result', 'tool', 'system', 'context', 'automation'))"
    : "";
  const threadRoleFilter = hasThreadRole
    ? "AND (s.thread_role IS NULL OR lower(s.thread_role) != 'subagent')"
    : "";
  const originSelect = hasOrigin ? "m.origin" : "NULL";
  const sourceKindSelect = hasSourceKind ? "m.source_kind" : "NULL";
  const sourceIdSelect = hasSourceId ? "s.source_id" : "NULL";
  const trimmedAsstExpr = "ltrim(m.content, ' ' || char(9) || char(10) || char(13))";

  const msgRows = db
    .prepare(
      `WITH ordered AS (
         SELECT
           m.session_id,
           m.role,
           CASE WHEN m.role = 'user' THEN substr(m.content, 1, 512) ELSE '' END AS content,
           CASE WHEN m.role = 'user' THEN length(m.content) ELSE 0 END AS content_len,
           m.timestamp,
           m.seq,
           ${originSelect} AS origin,
           ${sourceKindSelect} AS source_kind,
           s.source,
           ${sourceIdSelect} AS source_id,
           s.started_at,
           MAX(
             CASE WHEN m.role = 'assistant' THEN
               m.seq * 2 + (
                 CASE
                   WHEN substr(${trimmedAsstExpr}, 1, 1) = '['
                     AND instr(substr(${trimmedAsstExpr}, 1, 50), '] {') > 2
                     AND substr(
                       ${trimmedAsstExpr},
                       2,
                       instr(substr(${trimmedAsstExpr}, 1, 50), '] {') - 2
                     ) NOT GLOB '*[^A-Za-z0-9_.:-]*'
                   THEN 1
                   ELSE 0
                 END
               )
             END
           ) OVER (
             PARTITION BY m.session_id
             ORDER BY m.seq
             ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
           ) AS last_asst_marker
         FROM messages m
         JOIN sessions s ON s.id = m.session_id
         WHERE 1 = 1
           ${threadRoleFilter}
           AND (
             (COALESCE(m.timestamp, s.started_at) >= ? AND COALESCE(m.timestamp, s.started_at) < ?)
             OR (COALESCE(m.timestamp, s.started_at) >= ? AND COALESCE(m.timestamp, s.started_at) < ?)
           )
       )
       SELECT session_id, content, content_len, timestamp, seq, source, source_id, started_at
       FROM ordered
       WHERE role = 'user'
         ${originFilter}
         ${sourceKindFilter}
         AND (last_asst_marker IS NULL OR (last_asst_marker % 2) = 0)`
    )
    .all(
      bounds.yearStartMs,
      bounds.yearEndMs,
      bounds.yearStartSec,
      bounds.yearEndSec
    ) as Array<{
    session_id: string;
    content: unknown;
    content_len: unknown;
    timestamp: unknown;
    seq: unknown;
    source: unknown;
    source_id: unknown;
    started_at: unknown;
  }>;

  interface PreparedRow {
    session_id: string;
    conversationKey: string;
    scrubbed: string;
    rawLen: number;
    ts: number;
    seq: number;
    source: string;
  }

  const seenMessageTurnKeys = new Set<string>();
  const preparedRows: PreparedRow[] = [];
  for (const row of msgRows) {
    const rawContent = typeof row.content === "string" ? row.content : "";
    const collapsedRaw = rawContent.replace(/\s+/g, " ").trim();
    if (isProtocolMachineText(collapsedRaw)) {
      continue;
    }
    const ts = normalizeTimestampMs(row.timestamp) ?? normalizeTimestampMs(row.started_at);
    if (!isInTargetYear(ts, bounds.year)) {
      continue;
    }
    const scrubbed = scrubSecrets(collapsedRaw).replace(/\s+/g, " ").trim();
    if (isProtocolMachineText(scrubbed)) {
      continue;
    }
    const sessionId = typeof row.session_id === "string" ? row.session_id : "";
    const source = typeof row.source === "string" ? row.source.trim() : "unknown";
    const sourceId = typeof row.source_id === "string" ? row.source_id.trim() : "";
    const seq = toNonNegativeInt(typeof row.seq === "number" ? row.seq : Number(row.seq));
    const conversationKey =
      lineageBySessionId.get(sessionId) ??
      (sourceId.length > 0 ? `${source}:${sourceId}` : `${source}:${sessionId}`);
    const turnDedupKey = `${conversationKey}\u0000${seq}\u0000${scrubbed}`;
    if (seenMessageTurnKeys.has(turnDedupKey)) {
      continue;
    }
    seenMessageTurnKeys.add(turnDedupKey);
    preparedRows.push({
      session_id: sessionId,
      conversationKey,
      scrubbed,
      rawLen: toNonNegativeInt(typeof row.content_len === "number" ? row.content_len : Number(row.content_len)),
      ts,
      seq,
      source
    });
  }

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
        bucket.displayCounts.set(
          item.scrubbed,
          (bucket.displayCounts.get(item.scrubbed) ?? 0) + 1
        );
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
        topSourcePct:
          bucket.count > 0 ? roundOneDecimal((topSourceCount / bucket.count) * 100) : 0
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
      (a, b) =>
        b.nightCount - a.nightCount ||
        b.count - a.count ||
        a.text.localeCompare(b.text)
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
    used: true,
    top_catchphrases,
    night_catchphrases,
    commit_night_stat,
    operator_corrections,
    prompt_compression,
    repeated_template_prefixes: Array.from(repeatedTemplatePrefixes)
  };
}
