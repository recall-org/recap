import path from "node:path";

import type { HardestFile } from "../contracts/payload.js";
import {
  type ModelUsageInput,
  type SourceAggregateInput,
  toNonNegativeInt
} from "./metrics.js";
import { normalizeTimestampMs } from "./recall-cli.js";
import { sanitizeFilePath, scrubSecrets } from "./scrub.js";
import {
  type SqliteDatabaseHandle,
  type SqliteYearBounds,
  formatLocalDate,
  getTableColumns,
  isInTargetYear
} from "./sqlite-messages.js";

export interface SqliteMetricsResult {
  used: boolean;
  hardest_file: HardestFile | null;
  core_skills: number;
  occasional_skills: number;
  parent_links: number | null;
  hosts_count: number | null;
  has_usage_rollups: boolean;
  year_usage_by_source: SourceAggregateInput[];
  year_usage_by_model: ModelUsageInput[];
  year_usage_tokens: {
    input_tokens: number;
    output_tokens: number;
    cache_read_tokens: number;
    cache_write_tokens: number;
    reasoning_tokens: number;
  } | null;
}

const IGNORED_FILE_SEGMENTS = ["node_modules/", ".git/", "dist/", "build/", "tmp/"];

function cleanRepoName(repoSlug: unknown, repoName: unknown, directory: unknown): string {
  const slug = typeof repoSlug === "string" ? repoSlug.trim() : "";
  if (slug.length > 0) {
    return scrubSecrets(sanitizeFilePath(slug));
  }
  const name = typeof repoName === "string" ? repoName.trim() : "";
  if (name.length > 0) {
    return scrubSecrets(sanitizeFilePath(name));
  }
  const dir = typeof directory === "string" ? sanitizeFilePath(directory) : "";
  if (dir.length > 0) {
    const parts = dir.split("/").filter((seg) => seg.length > 0);
    return parts.length > 0 ? parts[parts.length - 1] : "";
  }
  return "";
}

function makeRelativeHardestFile(sanitizedPath: string, repo: string): string {
  if (repo.length > 0) {
    const repoBase = repo.includes("/") ? repo.split("/").pop() ?? repo : repo;
    const marker = `/${repoBase}/`;
    const idx = sanitizedPath.lastIndexOf(marker);
    if (idx !== -1) {
      return sanitizedPath.slice(idx + marker.length);
    }
    if (sanitizedPath.startsWith(`${repoBase}/`)) {
      return sanitizedPath.slice(repoBase.length + 1);
    }
  }
  return sanitizedPath;
}

function extractExtension(filePath: string): string {
  const base = path.posix.basename(filePath);
  const dot = base.lastIndexOf(".");
  if (dot <= 0 || dot === base.length - 1) {
    return "";
  }
  return base.slice(dot + 1).toLowerCase();
}

function isIgnoredFilePath(sanitizedPath: string): boolean {
  if (sanitizedPath.length === 0) {
    return true;
  }
  const lowered = sanitizedPath.toLowerCase();
  if (lowered.startsWith("tmp/") || lowered.startsWith("var/folders/")) {
    return true;
  }
  for (const segment of IGNORED_FILE_SEGMENTS) {
    if (lowered.includes(`/${segment}`) || lowered.startsWith(segment)) {
      return true;
    }
  }
  return false;
}

export function extractSqliteMetrics(
  db: SqliteDatabaseHandle,
  tables: Set<string>,
  sessionCols: Set<string>,
  hasValidSessions: boolean,
  bounds: SqliteYearBounds
): SqliteMetricsResult {
  let used = false;
  let hardest_file: HardestFile | null = null;

  if (hasValidSessions && tables.has("event_files") && tables.has("session_events")) {
    const efCols = getTableColumns(db, "event_files");
    const seCols = getTableColumns(db, "session_events");
    if (
      efCols.has("event_id") &&
      efCols.has("path") &&
      seCols.has("id") &&
      seCols.has("session_id") &&
      seCols.has("timestamp")
    ) {
      used = true;
      const repoSlugExpr = sessionCols.has("repo_slug") ? "s.repo_slug" : "NULL";
      const repoNameExpr = sessionCols.has("repo_name") ? "s.repo_name" : "NULL";
      const dirExpr = sessionCols.has("directory") ? "s.directory" : "NULL";
      const fileRows = db
        .prepare(
          `SELECT ef.path, se.session_id, COALESCE(se.source, s.source) AS agent_source,
                  COALESCE(se.timestamp, s.started_at) AS event_ts,
                  ${repoSlugExpr} AS repo_slug,
                  ${repoNameExpr} AS repo_name,
                  ${dirExpr} AS directory
           FROM event_files ef
           JOIN session_events se ON se.id = ef.event_id
           JOIN sessions s ON s.id = se.session_id
           WHERE (
             (COALESCE(se.timestamp, s.started_at) >= ? AND COALESCE(se.timestamp, s.started_at) < ?)
             OR (COALESCE(se.timestamp, s.started_at) >= ? AND COALESCE(se.timestamp, s.started_at) < ?)
           )`
        )
        .all(
          bounds.yearStartMs,
          bounds.yearEndMs,
          bounds.yearStartSec,
          bounds.yearEndSec
        ) as Array<{
        path: unknown;
        session_id: unknown;
        agent_source: unknown;
        event_ts: unknown;
        repo_slug: unknown;
        repo_name: unknown;
        directory: unknown;
      }>;

      interface FileBucket {
        sanitizedPath: string;
        sessions: Set<string>;
        agents: Set<string>;
        repoCounts: Map<string, number>;
        minTs: number;
        maxTs: number;
      }
      const fileBuckets = new Map<string, FileBucket>();

      for (const row of fileRows) {
        const ts = normalizeTimestampMs(row.event_ts);
        if (!isInTargetYear(ts, bounds.year)) {
          continue;
        }
        const sanitized = sanitizeFilePath(typeof row.path === "string" ? row.path : "");
        if (isIgnoredFilePath(sanitized)) {
          continue;
        }
        const sessionId = typeof row.session_id === "string" ? row.session_id : "";
        const agent = typeof row.agent_source === "string" ? row.agent_source.trim() : "";
        const repo = cleanRepoName(row.repo_slug, row.repo_name, row.directory);

        let bucket = fileBuckets.get(sanitized);
        if (!bucket) {
          bucket = {
            sanitizedPath: sanitized,
            sessions: new Set(),
            agents: new Set(),
            repoCounts: new Map(),
            minTs: ts,
            maxTs: ts
          };
          fileBuckets.set(sanitized, bucket);
        }
        if (sessionId.length > 0) {
          bucket.sessions.add(sessionId);
        }
        if (agent.length > 0) {
          bucket.agents.add(agent);
        }
        if (repo.length > 0) {
          bucket.repoCounts.set(repo, (bucket.repoCounts.get(repo) ?? 0) + 1);
        }
        if (ts < bucket.minTs) {
          bucket.minTs = ts;
        }
        if (ts > bucket.maxTs) {
          bucket.maxTs = ts;
        }
      }

      const rankedFiles = Array.from(fileBuckets.values()).sort(
        (a, b) =>
          b.agents.size - a.agents.size ||
          b.sessions.size - a.sessions.size ||
          a.sanitizedPath.localeCompare(b.sanitizedPath)
      );
      if (rankedFiles.length > 0) {
        const top = rankedFiles[0];
        let topRepo = "";
        let topRepoCount = -1;
        for (const [repo, count] of top.repoCounts.entries()) {
          if (count > topRepoCount || (count === topRepoCount && repo.localeCompare(topRepo) < 0)) {
            topRepo = repo;
            topRepoCount = count;
          }
        }
        const relativeFile = makeRelativeHardestFile(top.sanitizedPath, topRepo);
        const minDate = formatLocalDate(top.minTs);
        const maxDate = formatLocalDate(top.maxTs);
        hardest_file = {
          repo: topRepo,
          file: relativeFile,
          ext: extractExtension(relativeFile),
          agents: top.agents.size,
          sessions: top.sessions.size,
          span: minDate === maxDate ? minDate : `${minDate} .. ${maxDate}`
        };
      }
    }
  }

  let core_skills = 0;
  let occasional_skills = 0;
  if (hasValidSessions && tables.has("session_skill_usage")) {
    const skillCols = getTableColumns(db, "session_skill_usage");
    if (skillCols.has("session_id") && skillCols.has("raw_skill")) {
      used = true;
      const tsExpr = skillCols.has("max_timestamp")
        ? "COALESCE(u.max_timestamp, s.started_at)"
        : "s.started_at";
      const skillRows = db
        .prepare(
          `SELECT u.session_id, u.raw_skill, ${tsExpr} AS skill_ts
           FROM session_skill_usage u
           JOIN sessions s ON s.id = u.session_id
           WHERE (
             (${tsExpr} >= ? AND ${tsExpr} < ?)
             OR (${tsExpr} >= ? AND ${tsExpr} < ?)
           )`
        )
        .all(
          bounds.yearStartMs,
          bounds.yearEndMs,
          bounds.yearStartSec,
          bounds.yearEndSec
        ) as Array<{
        session_id: unknown;
        raw_skill: unknown;
        skill_ts: unknown;
      }>;

      const skillSessions = new Map<string, Set<string>>();
      for (const row of skillRows) {
        const ts = normalizeTimestampMs(row.skill_ts);
        if (!isInTargetYear(ts, bounds.year)) {
          continue;
        }
        const skill = typeof row.raw_skill === "string" ? row.raw_skill.trim().toLowerCase() : "";
        const sessionId = typeof row.session_id === "string" ? row.session_id : "";
        if (skill.length === 0 || sessionId.length === 0) {
          continue;
        }
        let set = skillSessions.get(skill);
        if (!set) {
          set = new Set();
          skillSessions.set(skill, set);
        }
        set.add(sessionId);
      }

      for (const set of skillSessions.values()) {
        if (set.size >= 5) {
          core_skills += 1;
        } else if (set.size >= 1) {
          occasional_skills += 1;
        }
      }
    }
  }

  let parent_links: number | null = null;
  if (hasValidSessions && tables.has("session_parent_links")) {
    const linkCols = getTableColumns(db, "session_parent_links");
    if (linkCols.has("session_id")) {
      used = true;
      const linkRows = db
        .prepare(
          `SELECT s.started_at
           FROM session_parent_links l
           JOIN sessions s ON s.id = l.session_id
           WHERE (
             (s.started_at >= ? AND s.started_at < ?)
             OR (s.started_at >= ? AND s.started_at < ?)
           )`
        )
        .all(
          bounds.yearStartMs,
          bounds.yearEndMs,
          bounds.yearStartSec,
          bounds.yearEndSec
        ) as Array<{ started_at: unknown }>;
      let count = 0;
      for (const row of linkRows) {
        if (isInTargetYear(normalizeTimestampMs(row.started_at), bounds.year)) {
          count += 1;
        }
      }
      parent_links = count;
    }
  }

  let hosts_count: number | null = null;
  if (hasValidSessions && tables.has("session_locations")) {
    const locCols = getTableColumns(db, "session_locations");
    if (locCols.has("session_id") && locCols.has("host_id")) {
      used = true;
      const hostRows = db
        .prepare(
          `SELECT l.host_id, s.started_at
           FROM session_locations l
           JOIN sessions s ON s.id = l.session_id
           WHERE l.host_id IS NOT NULL AND l.host_id != ''
             AND (
               (s.started_at >= ? AND s.started_at < ?)
               OR (s.started_at >= ? AND s.started_at < ?)
             )`
        )
        .all(
          bounds.yearStartMs,
          bounds.yearEndMs,
          bounds.yearStartSec,
          bounds.yearEndSec
        ) as Array<{
        host_id: unknown;
        started_at: unknown;
      }>;
      const hostIds = new Set<string>();
      for (const row of hostRows) {
        if (isInTargetYear(normalizeTimestampMs(row.started_at), bounds.year)) {
          const hostId = typeof row.host_id === "string" ? row.host_id.trim() : "";
          if (hostId.length > 0) {
            hostIds.add(hostId);
          }
        }
      }
      hosts_count = hostIds.size;
    }
  }

  let has_usage_rollups = false;
  const year_usage_by_source: SourceAggregateInput[] = [];
  const year_usage_by_model: ModelUsageInput[] = [];
  let year_usage_tokens: SqliteMetricsResult["year_usage_tokens"] = null;

  if (tables.has("usage_rollups")) {
    const rollupCols = getTableColumns(db, "usage_rollups");
    if (
      rollupCols.has("bucket_ms") &&
      rollupCols.has("source") &&
      rollupCols.has("input_tokens") &&
      rollupCols.has("output_tokens")
    ) {
      used = true;
      has_usage_rollups = true;
      const providerExpr = rollupCols.has("provider") ? "provider" : "''";
      const modelExpr = rollupCols.has("model") ? "model" : "''";
      const sessionExpr = rollupCols.has("session_id") ? "session_id" : "''";
      const eventsExpr = rollupCols.has("events") ? "events" : "0";
      const cacheReadExpr = rollupCols.has("cache_read_tokens") ? "cache_read_tokens" : "0";
      const cacheWriteExpr = rollupCols.has("cache_write_tokens") ? "cache_write_tokens" : "0";
      const reasoningExpr = rollupCols.has("reasoning_tokens") ? "reasoning_tokens" : "0";

      const rollupRows = db
        .prepare(
          `SELECT bucket_ms, source, ${providerExpr} AS provider, ${modelExpr} AS model,
                  ${sessionExpr} AS session_id, ${eventsExpr} AS events,
                  input_tokens, output_tokens,
                  ${cacheReadExpr} AS cache_read_tokens,
                  ${cacheWriteExpr} AS cache_write_tokens,
                  ${reasoningExpr} AS reasoning_tokens
           FROM usage_rollups
           WHERE (
             (bucket_ms >= ? AND bucket_ms < ?)
             OR (bucket_ms >= ? AND bucket_ms < ?)
           )`
        )
        .all(
          bounds.yearStartMs,
          bounds.yearEndMs,
          bounds.yearStartSec,
          bounds.yearEndSec
        ) as Array<{
        bucket_ms: unknown;
        source: unknown;
        provider: unknown;
        model: unknown;
        session_id: unknown;
        events: unknown;
        input_tokens: unknown;
        output_tokens: unknown;
        cache_read_tokens: unknown;
        cache_write_tokens: unknown;
        reasoning_tokens: unknown;
      }>;

      const sourceMap = new Map<
        string,
        {
          sessions: Set<string>;
          input_tokens: number;
          output_tokens: number;
          cache_read_tokens: number;
          cache_write_tokens: number;
          reasoning_tokens: number;
        }
      >();
      const modelMap = new Map<
        string,
        {
          source: string;
          provider: string;
          model: string;
          sessions: Set<string>;
          events: number;
          input_tokens: number;
          output_tokens: number;
          cache_read_tokens: number;
          cache_write_tokens: number;
          reasoning_tokens: number;
        }
      >();
      const totals = {
        input_tokens: 0,
        output_tokens: 0,
        cache_read_tokens: 0,
        cache_write_tokens: 0,
        reasoning_tokens: 0
      };

      for (const row of rollupRows) {
        const ts = normalizeTimestampMs(row.bucket_ms);
        if (!isInTargetYear(ts, bounds.year)) {
          continue;
        }
        const source = typeof row.source === "string" ? row.source.trim() : "";
        const provider = typeof row.provider === "string" ? row.provider.trim() : "";
        const model = typeof row.model === "string" ? row.model.trim() : "";
        const sessionId = typeof row.session_id === "string" ? row.session_id.trim() : "";
        const events = toNonNegativeInt(Number(row.events));
        const inputTokens = toNonNegativeInt(Number(row.input_tokens));
        const outputTokens = toNonNegativeInt(Number(row.output_tokens));
        const cacheReadTokens = toNonNegativeInt(Number(row.cache_read_tokens));
        const cacheWriteTokens = toNonNegativeInt(Number(row.cache_write_tokens));
        const reasoningTokens = toNonNegativeInt(Number(row.reasoning_tokens));

        totals.input_tokens += inputTokens;
        totals.output_tokens += outputTokens;
        totals.cache_read_tokens += cacheReadTokens;
        totals.cache_write_tokens += cacheWriteTokens;
        totals.reasoning_tokens += reasoningTokens;

        if (source.length > 0) {
          let sBucket = sourceMap.get(source);
          if (!sBucket) {
            sBucket = {
              sessions: new Set(),
              input_tokens: 0,
              output_tokens: 0,
              cache_read_tokens: 0,
              cache_write_tokens: 0,
              reasoning_tokens: 0
            };
            sourceMap.set(source, sBucket);
          }
          if (sessionId.length > 0) {
            sBucket.sessions.add(sessionId);
          }
          sBucket.input_tokens += inputTokens;
          sBucket.output_tokens += outputTokens;
          sBucket.cache_read_tokens += cacheReadTokens;
          sBucket.cache_write_tokens += cacheWriteTokens;
          sBucket.reasoning_tokens += reasoningTokens;
        }

        if (model.length > 0) {
          const key = `${source}\u0000${provider}\u0000${model}`;
          let mBucket = modelMap.get(key);
          if (!mBucket) {
            mBucket = {
              source,
              provider,
              model,
              sessions: new Set(),
              events: 0,
              input_tokens: 0,
              output_tokens: 0,
              cache_read_tokens: 0,
              cache_write_tokens: 0,
              reasoning_tokens: 0
            };
            modelMap.set(key, mBucket);
          }
          if (sessionId.length > 0) {
            mBucket.sessions.add(sessionId);
          }
          mBucket.events += events;
          mBucket.input_tokens += inputTokens;
          mBucket.output_tokens += outputTokens;
          mBucket.cache_read_tokens += cacheReadTokens;
          mBucket.cache_write_tokens += cacheWriteTokens;
          mBucket.reasoning_tokens += reasoningTokens;
        }
      }

      for (const [source, bucket] of sourceMap.entries()) {
        year_usage_by_source.push({
          source,
          sessions: bucket.sessions.size,
          messages: 0,
          input_tokens: bucket.input_tokens,
          output_tokens: bucket.output_tokens,
          cache_read_tokens: bucket.cache_read_tokens,
          cache_write_tokens: bucket.cache_write_tokens,
          reasoning_tokens: bucket.reasoning_tokens
        });
      }

      for (const bucket of modelMap.values()) {
        year_usage_by_model.push({
          source: bucket.source,
          provider: bucket.provider,
          model: bucket.model,
          sessions: bucket.sessions.size,
          events: bucket.events,
          input_tokens: bucket.input_tokens,
          output_tokens: bucket.output_tokens,
          cache_read_tokens: bucket.cache_read_tokens,
          cache_write_tokens: bucket.cache_write_tokens,
          reasoning_tokens: bucket.reasoning_tokens
        });
      }

      year_usage_tokens = totals;
    }
  }

  return {
    used,
    hardest_file,
    core_skills,
    occasional_skills,
    parent_links,
    hosts_count,
    has_usage_rollups,
    year_usage_by_source,
    year_usage_by_model,
    year_usage_tokens
  };
}
