import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import type {
  Catchphrase,
  CommitNightStat,
  HardestFile,
  NightCatchphrase,
  OperatorCorrection,
  PromptCompression
} from "../contracts/payload.js";
import type { ModelUsageInput, SourceAggregateInput } from "./metrics.js";
import {
  type SqliteDatabaseHandle,
  extractSqliteMessages,
  getTableColumns
} from "./sqlite-messages.js";
import { extractSqliteMetrics } from "./sqlite-metrics.js";

export interface SqliteEnrichmentResult {
  top_catchphrases: Catchphrase[];
  night_catchphrases: NightCatchphrase[];
  commit_night_stat: CommitNightStat;
  operator_corrections: OperatorCorrection[];
  hardest_file: HardestFile | null;
  prompt_compression: PromptCompression[];
  repeated_template_prefixes?: string[];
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

function extractInfoDbCandidate(infoJson: unknown): string | null {
  if (!infoJson || typeof infoJson !== "object" || Array.isArray(infoJson)) {
    return null;
  }
  const obj = infoJson as Record<string, unknown>;
  const candidates: unknown[] = [
    obj.db_path,
    obj.database_path,
    obj.paths && typeof obj.paths === "object" && !Array.isArray(obj.paths)
      ? (obj.paths as Record<string, unknown>).database
      : null,
    obj.database && typeof obj.database === "object" && !Array.isArray(obj.database)
      ? (obj.database as Record<string, unknown>).path
      : null
  ];
  for (const item of candidates) {
    if (typeof item === "string" && item.trim().length > 0) {
      return item.trim();
    }
  }
  return null;
}

export function discoverRecallDbPath(
  infoJson: unknown,
  explicitPath?: string | false
): string | null {
  if (explicitPath === false) {
    return null;
  }
  if (typeof explicitPath === "string" && explicitPath.trim().length > 0) {
    return explicitPath.trim();
  }
  const envPath = process.env.RECALL_DB_PATH?.trim();
  if (envPath && envPath.length > 0) {
    return envPath;
  }
  const infoCandidate = extractInfoDbCandidate(infoJson);
  if (infoCandidate && fs.existsSync(infoCandidate)) {
    return infoCandidate;
  }

  const home = os.homedir();
  const candidates: string[] = [];
  if (process.platform === "darwin") {
    candidates.push(
      path.join(home, "Library", "Application Support", "recall", "recall.db"),
      path.join(home, ".local", "share", "recall", "recall.db"),
      path.join(home, ".recall", "recall.db")
    );
  } else if (process.platform === "win32") {
    if (process.env.APPDATA) {
      candidates.push(path.join(process.env.APPDATA, "recall", "recall.db"));
    }
    if (process.env.LOCALAPPDATA) {
      candidates.push(path.join(process.env.LOCALAPPDATA, "recall", "recall.db"));
    }
    candidates.push(path.join(home, ".recall", "recall.db"));
  } else {
    if (process.env.XDG_DATA_HOME) {
      candidates.push(path.join(process.env.XDG_DATA_HOME, "recall", "recall.db"));
    }
    candidates.push(
      path.join(home, ".local", "share", "recall", "recall.db"),
      path.join(home, ".recall", "recall.db")
    );
  }

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

export async function enrichFromSqlite(
  dbPath: string,
  year: number
): Promise<SqliteEnrichmentResult | null> {
  let db: SqliteDatabaseHandle | undefined;
  try {
    if (!fs.existsSync(dbPath) || !fs.statSync(dbPath).isFile()) {
      return null;
    }

    const sqliteMod = await import("node:sqlite");
    const DatabaseSyncCtor = sqliteMod.DatabaseSync as unknown as new (
      location: string,
      options: { open: boolean; readOnly: boolean }
    ) => SqliteDatabaseHandle;

    db = new DatabaseSyncCtor(dbPath, { open: true, readOnly: true });
    db.exec("PRAGMA query_only = ON;");

    const tableRows = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all() as Array<{ name?: string }>;
    const tables = new Set<string>();
    for (const row of tableRows) {
      if (typeof row.name === "string") {
        tables.add(row.name);
      }
    }

    const knownTables = [
      "sessions",
      "messages",
      "usage_rollups",
      "event_files",
      "session_events",
      "session_skill_usage",
      "session_parent_links",
      "session_locations"
    ];
    if (!knownTables.some((name) => tables.has(name))) {
      return null;
    }

    const yearStartMs = new Date(year, 0, 1, 0, 0, 0, 0).getTime();
    const yearEndMs = new Date(year + 1, 0, 1, 0, 0, 0, 0).getTime();
    const bounds = {
      year,
      yearStartMs,
      yearEndMs,
      yearStartSec: Math.floor(yearStartMs / 1000),
      yearEndSec: Math.floor(yearEndMs / 1000)
    };

    const sessionCols = tables.has("sessions") ? getTableColumns(db, "sessions") : new Set<string>();
    const hasValidSessions =
      sessionCols.has("id") && sessionCols.has("source") && sessionCols.has("started_at");

    const msgResult = extractSqliteMessages(db, tables, hasValidSessions, bounds);
    const metricsResult = extractSqliteMetrics(db, tables, sessionCols, hasValidSessions, bounds);

    if (!msgResult.used && !metricsResult.used) {
      return null;
    }

    return {
      top_catchphrases: msgResult.top_catchphrases,
      night_catchphrases: msgResult.night_catchphrases,
      commit_night_stat: msgResult.commit_night_stat,
      operator_corrections: msgResult.operator_corrections,
      hardest_file: metricsResult.hardest_file,
      prompt_compression: msgResult.prompt_compression,
      repeated_template_prefixes: msgResult.repeated_template_prefixes,
      core_skills: metricsResult.core_skills,
      occasional_skills: metricsResult.occasional_skills,
      parent_links: metricsResult.parent_links,
      hosts_count: metricsResult.hosts_count,
      has_usage_rollups: metricsResult.has_usage_rollups,
      year_usage_by_source: metricsResult.year_usage_by_source,
      year_usage_by_model: metricsResult.year_usage_by_model,
      year_usage_tokens: metricsResult.year_usage_tokens
    };
  } catch {
    return null;
  } finally {
    if (db) {
      try {
        db.close();
      } catch {
      }
    }
  }
}
