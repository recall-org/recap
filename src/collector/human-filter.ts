const TOOL_CALL_EXACT_PATTERN = /^\[[A-Za-z0-9_.:-]{1,46}\] \{/;

const PROTOCOL_XML_TAG_PATTERN = /^<[a-z][a-z0-9_-]{2,}(?:\s[^>]*)?>/i;

const CLI_STATUS_PLACEHOLDER_PATTERN =
  /^(?:\(Bash completed with no output\)|\[Request interrupted by user(?:\s+for tool use)?\]|No files found|No matches found|Exit code \d+|Command exited with code \d+|Launching skill:|Updated task #\d+ status|Prettier:\s+All files formatted|New session\s*-\s*\d{4}-\d{2}-\d{2}|diff --git\s|@@\s*-\d|```|[A-Za-z0-9._-]+@[A-Za-z0-9._-]+\s+\S+\s+[%$#]\s+)/i;

const JSON_PAYLOAD_PATTERN = /^(?:\{\s*"[^"]+"\s*:|\[\s*[\{"\d])/;

const NON_INTERACTIVE_ENTRYPOINTS = new Set([
  "agent",
  "sdk",
  "sdk-ts",
  "sdk-py",
  "sdk-cli",
  "headless",
  "automation"
]);

export const TEMPLATE_MIN_CHARS = 28;
export const TEMPLATE_PREFIX_LEN = 36;
export const TEMPLATE_MIN_SESSIONS = 2;

export function isToolCallMessage(text: string): boolean {
  const trimmed = text.replace(/^[ \t\r\n]+/, "");
  return TOOL_CALL_EXACT_PATTERN.test(trimmed);
}

export function isNonInteractiveEntrypoint(entrypoint: string): boolean {
  const normalized = entrypoint.trim().toLowerCase();
  return normalized.length > 0 && NON_INTERACTIVE_ENTRYPOINTS.has(normalized);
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

export function isProtocolMachineText(text: string): boolean {
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (collapsed.length === 0) {
    return true;
  }
  if (PROTOCOL_XML_TAG_PATTERN.test(collapsed)) {
    return true;
  }
  if (CLI_STATUS_PLACEHOLDER_PATTERN.test(collapsed)) {
    return true;
  }
  if (isPureJsonPayload(collapsed)) {
    return true;
  }
  return false;
}

export function templatePrefixKey(text: string): string {
  const collapsed = text.replace(/\s+/g, " ").trim().toLowerCase();
  if (collapsed.length < TEMPLATE_MIN_CHARS) {
    return "";
  }
  return collapsed.slice(0, TEMPLATE_PREFIX_LEN);
}

export function collectRepeatedTemplatePrefixes(
  entries: Iterable<{ sessionId: string; text: string }>,
  minSessions: number = TEMPLATE_MIN_SESSIONS
): Set<string> {
  const sessionsByPrefix = new Map<string, Set<string>>();
  for (const entry of entries) {
    if (!entry.sessionId) {
      continue;
    }
    const key = templatePrefixKey(entry.text);
    if (key.length === 0) {
      continue;
    }
    let bucket = sessionsByPrefix.get(key);
    if (!bucket) {
      bucket = new Set<string>();
      sessionsByPrefix.set(key, bucket);
    }
    bucket.add(entry.sessionId);
  }
  const repeated = new Set<string>();
  for (const [key, bucket] of sessionsByPrefix.entries()) {
    if (bucket.size >= minSessions) {
      repeated.add(key);
    }
  }
  return repeated;
}

export function hasRepeatedTemplatePrefix(
  text: string,
  repeatedPrefixes?: ReadonlySet<string>
): boolean {
  if (!repeatedPrefixes || repeatedPrefixes.size === 0) {
    return false;
  }
  const key = templatePrefixKey(text);
  return key.length > 0 && repeatedPrefixes.has(key);
}

export function isHumanNarrativeText(
  text: string,
  repeatedPrefixes?: ReadonlySet<string>
): boolean {
  if (isProtocolMachineText(text)) {
    return false;
  }
  if (hasRepeatedTemplatePrefix(text, repeatedPrefixes)) {
    return false;
  }
  return true;
}

export function isHumanCatchphrase(
  text: string,
  repeatedPrefixes?: ReadonlySet<string>
): boolean {
  if (!isHumanNarrativeText(text, repeatedPrefixes)) {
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

export function isHumanCorrection(
  text: string,
  repeatedPrefixes?: ReadonlySet<string>
): boolean {
  if (!isHumanNarrativeText(text, repeatedPrefixes)) {
    return false;
  }
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (collapsed.length < 8 || collapsed.length > 280) {
    return false;
  }
  return true;
}
