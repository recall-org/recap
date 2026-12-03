export const PAYLOAD_SCHEMA_VERSION = 1 as const;

export type PayloadMode = "local" | "demo";

export interface TokenBreakdown {
  total_tokens: number;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
  reasoning_tokens: number;
  models_count: number;
}

export interface AgentStat {
  source: string;
  sessions: number;
  messages: number;
  tokens: number;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
}

export interface FavoriteModel {
  model: string;
  provider: string;
  tokens: number;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  sessions: number;
  events: number;
  sources: string[];
}

export interface QuarterlySourceShare {
  source: string;
  sessions: number;
  pct: number;
}

export interface QuarterlyMix {
  quarter: string;
  total_sessions: number;
  top: QuarterlySourceShare[];
}

export interface PromptEcho {
  date: string;
  time: string;
  source: string;
  text: string;
  session_id: string;
  project: string;
}

export interface PromptCompression {
  quarter: string;
  median_chars: number;
  samples: number;
}

export interface Catchphrase {
  text: string;
  count: number;
  top_source: string;
  top_source_pct: number;
  night_count: number;
}

export interface NightCatchphrase {
  text: string;
  count: number;
  total_count: number;
  top_source: string;
}

export interface NightBeat {
  time: string;
  source: string;
  snippet: string;
  events: number;
  session_id: string;
}

export interface LongestNight {
  date: string;
  window: string;
  duration_label: string;
  duration_min: number;
  project: string;
  agents: string[];
  sessions: number;
  messages: number;
  beats: NightBeat[];
}

export interface LostPrototype {
  project: string;
  date_range: string;
  days_dormant: number;
  sessions: number;
  messages: number;
  sources: string[];
  opening_prompt: string;
  last_session_id: string;
}

export interface OperatorCorrection {
  id: string;
  text: string;
  source: string;
  date: string;
  session_id: string;
  seq: number;
}

export interface UnfinishedThread {
  project: string;
  date: string;
  source: string;
  title: string;
  messages: number;
  session_id: string;
}

export interface HardestFile {
  repo: string;
  file: string;
  ext: string;
  agents: number;
  sessions: number;
  span: string;
}

export interface RepoStat {
  repo: string;
  sessions: number;
  agents: number;
}

export interface CommitNightStat {
  night: number;
  total: number;
  pct: number;
}

export interface PersonaData {
  label: string;
  year: number;
  date_window: string;
  coverage_warning: string | null;
  total_sessions: number;
  active_days: number;
  longest_streak: number;
  agents_count: number;
  hosts_count: number;
  parent_links: number;
  night_share_pct: number;
  cache_reuse_pct: number;
  total_tokens: number;
  core_skills: number;
  occasional_skills: number;
  token_breakdown: TokenBreakdown;
  top_sources: AgentStat[];
  favorite_models: FavoriteModel[];
  quarterly_mix: QuarterlyMix[];
  first_prompt: PromptEcho;
  latest_prompt: PromptEcho;
  prompt_compression: PromptCompression[];
  top_catchphrases: Catchphrase[];
  night_catchphrases: NightCatchphrase[];
  longest_night: LongestNight;
  lost_prototypes: LostPrototype[];
  operator_corrections: OperatorCorrection[];
  unfinished_q4: UnfinishedThread[];
  hardest_file: HardestFile;
  monthly_sessions: number[];
  monthly_tokens: number[];
  hourly_sessions: number[];
  daily_heatmap: Record<string, [number, number]>;
  top_repos: RepoStat[];
  commit_night_stat: CommitNightStat;
}

export interface RewindPayload {
  schema_version: typeof PAYLOAD_SCHEMA_VERSION;
  mode: PayloadMode;
  default_persona: string;
  extracted_seconds: number;
  personas: Record<string, PersonaData>;
}
