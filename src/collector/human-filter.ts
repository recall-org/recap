const TOOL_CALL_PREFIX_PATTERN = /^\[[A-Za-z][A-Za-z0-9_.:-]{0,38}\]\s+\{/;

const SYSTEM_TAG_PATTERN = /^<[a-z][a-z0-9_-]{2,}(?:\s[^>]*)?>/i;

const MACHINE_OUTPUT_PATTERN =
  /^(?:\(Bash completed with no output\)|\[Request interrupted by user(?:\s+for tool use)?\]|No files found|No matches found|Exit code \d+|Command exited with code \d+|Launching skill:|Updated task #\d+ status|Prettier:\s+All files formatted|New session\s*-\s*\d{4}-\d{2}-\d{2}|\[gateway:[0-9a-f-]+\]|diff --git\s|@@\s*-\d|```|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}|[A-Za-z0-9._-]+@[A-Za-z0-9._-]+\s+\S+\s+[%$#]\s+|Reply with exactly OK\.?$)/i;

const DELEGATION_CALLBACK_PATTERN =
  /^(?:\[[A-Za-z][A-Za-z0-9_-]{1,20}\]\s+This message was sent by another agent\b|Review the completed results according to the current conversation request\b|The results returned by delegated work follow\b|Completed asynchronous work\b|You generate titles for coding sessions\b|All \d+\/\d+ CI checks on PR #\d+\b|续接：|接续第\s*\d+\s*轮|你上一回合在提交\s+[0-9a-f]{6,})/i;

const AGENT_ROLE_PROMPT_PATTERN =
  /^(?:你是[^。！？\n]{2,56}(?:[：:]|，(?:是本会话的主持者|担任|承担|专门负责|负责))|你是\s*PR\s*\/\s*Design\s*Doc|负责已明确授权的复杂实现与验证|You are (?:an? |the )(?:senior |expert |strict |principal |staff |top |autonomous |dedicated )?[A-Za-z][^.!?\n]{2,70}(?:\.|,|：|:))/i;

const JSON_PAYLOAD_PATTERN = /^(?:\{\s*"[^"]+"\s*:|\[\s*[\{"\d])/;

const INTERNAL_PROJECT_SEGMENTS = [
  ".lody/",
  ".lody",
  "tmp/",
  "scratch/",
  "var/folders/",
  ".cache/",
  "node_modules/"
];

const WORKTREE_SUFFIX_PATTERN =
  /^(.+?)--(feat|fix|chore|docs|refactor|test|ci|build|perf|style|revert|issue|pr|w\d+|wave|release|hotfix|codex|claude|agent|review|exp|prototype|spike|worktree)[-_].+$/i;

export function isToolCallMessage(text: string): boolean {
  const trimmed = text.trimStart();
  return TOOL_CALL_PREFIX_PATTERN.test(trimmed);
}

export function isAgentRolePrompt(text: string): boolean {
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (collapsed.length === 0) {
    return false;
  }
  return AGENT_ROLE_PROMPT_PATTERN.test(collapsed);
}

export function isDelegatedAutomationText(text: string): boolean {
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (collapsed.length === 0) {
    return false;
  }
  if (DELEGATION_CALLBACK_PATTERN.test(collapsed)) {
    return true;
  }
  if (collapsed.includes("lody://session/")) {
    return true;
  }
  return false;
}

export function isPureJsonPayload(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 2) {
    return false;
  }
  if (
    (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"))
  ) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (parsed !== null && typeof parsed === "object") {
        return true;
      }
    } catch {
      return JSON_PAYLOAD_PATTERN.test(trimmed);
    }
  }
  return JSON_PAYLOAD_PATTERN.test(trimmed);
}

export function isMachineOrSystemText(text: string): boolean {
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (collapsed.length === 0) {
    return true;
  }
  if (SYSTEM_TAG_PATTERN.test(collapsed)) {
    return true;
  }
  if (MACHINE_OUTPUT_PATTERN.test(collapsed)) {
    return true;
  }
  if (isPureJsonPayload(collapsed)) {
    return true;
  }
  return false;
}

export function isHumanNarrativeText(text: string): boolean {
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (collapsed.length === 0) {
    return false;
  }
  if (isMachineOrSystemText(collapsed)) {
    return false;
  }
  if (isAgentRolePrompt(collapsed)) {
    return false;
  }
  if (isDelegatedAutomationText(collapsed)) {
    return false;
  }
  return true;
}

export function isHumanCatchphrase(text: string): boolean {
  if (!isHumanNarrativeText(text)) {
    return false;
  }
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (collapsed.length < 2 || collapsed.length > 40) {
    return false;
  }
  if (/(?:https?:\/\/|\|\s*\w|&&|>\s*\/dev\/null|\/Users\/|~\/)/.test(collapsed)) {
    return false;
  }
  if (/^[\[\]{}()<>`~_=+*#\\|;:,.-]+$/.test(collapsed)) {
    return false;
  }
  return true;
}

export function isHumanCorrection(text: string): boolean {
  if (!isHumanNarrativeText(text)) {
    return false;
  }
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (collapsed.length < 8 || collapsed.length > 280) {
    return false;
  }
  if (/^```|diff --git\s/.test(collapsed)) {
    return false;
  }
  return true;
}

export function isInternalProjectPath(project: string): boolean {
  const normalized = project.trim().replace(/\\/g, "/").replace(/^\/+/, "").toLowerCase();
  if (normalized.length === 0 || normalized === "unknown" || normalized === "." || normalized === "/") {
    return true;
  }
  for (const segment of INTERNAL_PROJECT_SEGMENTS) {
    if (
      normalized === segment ||
      normalized.startsWith(segment) ||
      normalized.includes(`/${segment}`)
    ) {
      return true;
    }
  }
  return false;
}

export function normalizeProjectName(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\/+|\/+$/g, "")
    .replace(/\/\.dup(?:-\d+)?$/i, "");
  if (isInternalProjectPath(cleaned)) {
    return "";
  }
  const slashIdx = cleaned.lastIndexOf("/");
  const prefix = slashIdx >= 0 ? cleaned.slice(0, slashIdx + 1) : "";
  const leaf = slashIdx >= 0 ? cleaned.slice(slashIdx + 1) : cleaned;
  const worktreeMatch = leaf.match(WORKTREE_SUFFIX_PATTERN);
  if (worktreeMatch && worktreeMatch[1].length >= 2) {
    return `${prefix}${worktreeMatch[1]}`;
  }
  return cleaned;
}
