import path from "node:path";

import type { HardestFile } from "../contracts/payload.js";
import { type ActivityRecord, normalizeTimestampMs } from "./recall-cli.js";
import { sanitizeFilePath, scrubSecrets } from "./scrub.js";
import { formatLocalDate, isInTargetYear, createMessageCollector } from "./messages.js";

const IGNORED_FILE_SEGMENTS = ["node_modules/", ".git/", "dist/", "build/", "tmp/"];

function cleanRepoName(repoSlug: unknown, repoName: unknown): string {
  const slug = typeof repoSlug === "string" ? repoSlug.trim() : "";
  if (slug.length > 0) {
    return scrubSecrets(sanitizeFilePath(slug));
  }
  const name = typeof repoName === "string" ? repoName.trim() : "";
  if (name.length > 0) {
    return scrubSecrets(sanitizeFilePath(name));
  }
  return "";
}

function makeRelativeHardestFile(sanitizedPath: string, repo: string): string {
  if (repo.length > 0) {
    const repoBase = repo.includes("/") ? (repo.split("/").pop() ?? repo) : repo;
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

export function createActivityCollector(year: number) {
  const messages = createMessageCollector(year);
  const skillSessions = new Map<string, Set<string>>();
  interface FileBucket {
    sanitizedPath: string;
    sessions: Set<string>;
    agents: Set<string>;
    repoCounts: Map<string, number>;
    minTs: number;
    maxTs: number;
  }
  const fileBuckets = new Map<string, FileBucket>();

  function add(record: ActivityRecord) {
    messages.add(record);
    const { session } = record;
    const sessionId = session.id;
    const repo = cleanRepoName(session.repo_slug, session.repo_name);
    for (const row of record.event_files) {
      const ts = normalizeTimestampMs(row.timestamp ?? session.started_at);
      if (!isInTargetYear(ts, year)) continue;
      const sanitized = sanitizeFilePath(row.path);
      if (isIgnoredFilePath(sanitized)) continue;
      const agent = row.source.trim();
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

    for (const row of record.skills) {
      const ts = normalizeTimestampMs(row.max_timestamp ?? session.started_at);
      if (!isInTargetYear(ts, year)) continue;
      const skill = row.raw_skill.trim().toLowerCase();
      if (!skill) continue;
      const sessions = skillSessions.get(skill) ?? new Set<string>();
      sessions.add(sessionId);
      skillSessions.set(skill, sessions);
    }
  }

  function finish() {
    let hardest_file: HardestFile = {
      repo: "",
      file: "",
      ext: "",
      agents: 0,
      sessions: 0,
      span: ""
    };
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
    const core_skills = [...skillSessions.values()].filter((s) => s.size >= 5).length;
    return {
      ...messages.finish(),
      hardest_file,
      core_skills,
      occasional_skills: skillSessions.size - core_skills
    };
  }
  return { add, finish };
}
