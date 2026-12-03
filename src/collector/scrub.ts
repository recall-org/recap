const PEM_CLOSED_PATTERN =
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g;
const PEM_OPEN_PATTERN = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*/g;
const URL_CREDENTIAL_PATTERN = new RegExp(
  "([a-z][a-z0-9+.-]*:\\x2f\\x2f)([^\\s@:\\x2f]+):([^\\s@\\x2f]+)@",
  "gi"
);
const BEARER_PATTERN = /\b(Bearer)\s+[A-Za-z0-9._~+/=-]{8,}/gi;
const AUTH_HEADER_PATTERN = /\b(Authorization\s*:\s*(?:Basic|Token))\s+[A-Za-z0-9._~+/=-]{8,}/gi;
const BARE_JWT_PATTERN = /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
const SK_ANTHROPIC_OR_PROJ_PATTERN = /\bsk-(?:ant|proj)-[A-Za-z0-9_-]{12,}\b/g;
const SK_GENERIC_PATTERN = /\bsk-[A-Za-z0-9_-]{16,}\b/g;
const STRIPE_SECRET_PATTERN = /\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{12,}\b/g;
const GITHUB_CLASSIC_PATTERN = /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{16,}\b/g;
const GITHUB_PAT_PATTERN = /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g;
const AWS_KEY_PATTERN = /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g;
const SLACK_TOKEN_PATTERN = /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g;
const GOOGLE_API_KEY_PATTERN = /\bAIza[0-9A-Za-z_-]{35}\b/g;
const KV_SECRET_PATTERN =
  /(\b[A-Za-z0-9_-]*(?:api[_-]?key|secret|token|password|passwd)\b['"]?\s*[:=]\s*['"]?)(?!\[REDACTED(?:_PEM_KEY)?\])([^\s'",}\]]{6,})(['"]?)/gi;
const CLI_FLAG_SECRET_PATTERN =
  /(--(?:password|passwd|token|api-key|secret)(?:\s+|=)['"]?)(?!\[REDACTED(?:_PEM_KEY)?\])([^\s'",}\]]{6,})(['"]?)/gi;

const UNIX_HOME_PREFIX_PATTERN = new RegExp("^(?:\\x2fUsers|\\x2fhome)\\x2f[^\\x2f]+(?:\\x2f|$)", "i");
const UNIX_HOME_INLINE_PATTERN = new RegExp(
  "(\\x2f(?:Users|home)\\x2f)(?!\\[REDACTED\\])([^\\x2f\\s\"'`<>()\\]{},;]+)",
  "gi"
);
const WINDOWS_HOME_PREFIX_PATTERN = /^[A-Za-z]:\\Users\\[^\\]+(?:\\|$)/i;
const WINDOWS_HOME_INLINE_PATTERN = /([A-Za-z]:\\Users\\)(?!\[REDACTED\])([^\\\s"'`<>()\]}.,;]+)/gi;

function redactPreservingPlaceholder(prefix: string, value: string, suffix: string): string {
  if (value === "[REDACTED]" || value === "[REDACTED_PEM_KEY]") {
    return `${prefix}${value}${suffix}`;
  }
  return `${prefix}[REDACTED]${suffix}`;
}

export function scrubSecrets(input: string): string {
  if (typeof input !== "string") {
    return "";
  }
  if (input.length === 0) {
    return "";
  }
  try {
    let text = input;
    text = text.replace(PEM_CLOSED_PATTERN, "[REDACTED_PEM_KEY]");
    text = text.replace(PEM_OPEN_PATTERN, "[REDACTED_PEM_KEY]");
    text = text.replace(URL_CREDENTIAL_PATTERN, "$1[REDACTED]@");
    text = text.replace(BEARER_PATTERN, "$1 [REDACTED]");
    text = text.replace(AUTH_HEADER_PATTERN, "$1 [REDACTED]");
    text = text.replace(BARE_JWT_PATTERN, "[REDACTED]");
    text = text.replace(SK_ANTHROPIC_OR_PROJ_PATTERN, "[REDACTED]");
    text = text.replace(SK_GENERIC_PATTERN, "[REDACTED]");
    text = text.replace(STRIPE_SECRET_PATTERN, "[REDACTED]");
    text = text.replace(GITHUB_CLASSIC_PATTERN, "[REDACTED]");
    text = text.replace(GITHUB_PAT_PATTERN, "[REDACTED]");
    text = text.replace(AWS_KEY_PATTERN, "[REDACTED]");
    text = text.replace(SLACK_TOKEN_PATTERN, "[REDACTED]");
    text = text.replace(GOOGLE_API_KEY_PATTERN, "[REDACTED]");
    text = text.replace(CLI_FLAG_SECRET_PATTERN, (_m, prefix: string, value: string, suffix: string) =>
      redactPreservingPlaceholder(prefix, value, suffix)
    );
    text = text.replace(KV_SECRET_PATTERN, (_m, prefix: string, value: string, suffix: string) =>
      redactPreservingPlaceholder(prefix, value, suffix)
    );
    text = text.replace(UNIX_HOME_INLINE_PATTERN, (_m, prefix: string, segment: string) =>
      segment === "[REDACTED]" ? `${prefix}${segment}` : `${prefix}[REDACTED]`
    );
    text = text.replace(WINDOWS_HOME_INLINE_PATTERN, (_m, prefix: string, segment: string) =>
      segment === "[REDACTED]" ? `${prefix}${segment}` : `${prefix}[REDACTED]`
    );
    return text;
  } catch {
    return "[REDACTED]";
  }
}

export function sanitizeFilePath(inputPath: string): string {
  if (typeof inputPath !== "string") {
    return "";
  }
  const trimmed = inputPath.trim();
  if (trimmed.length === 0) {
    return "";
  }
  try {
    let cleaned = trimmed;
    cleaned = cleaned.replace(WINDOWS_HOME_PREFIX_PATTERN, "");
    cleaned = cleaned.replace(WINDOWS_HOME_INLINE_PATTERN, "$1[REDACTED]");
    cleaned = cleaned.replace(/\\/g, "/");
    cleaned = cleaned.replace(UNIX_HOME_PREFIX_PATTERN, "");
    cleaned = cleaned.replace(UNIX_HOME_INLINE_PATTERN, "$1[REDACTED]");
    cleaned = cleaned.replace(/^\.\/+/, "");
    cleaned = cleaned.replace(/^\/+/, "");
    return scrubSecrets(cleaned);
  } catch {
    return "[REDACTED]";
  }
}

export function truncateScrubbed(input: string, maxChars: number): string {
  const scrubbed = scrubSecrets(input).replace(/\s+/g, " ").trim();
  if (maxChars <= 0 || scrubbed.length <= maxChars) {
    return scrubbed;
  }
  if (maxChars <= 3) {
    return scrubbed.slice(0, maxChars);
  }
  return `${scrubbed.slice(0, maxChars - 3).trimEnd()}...`;
}
