// Response shapes of the backend API (LinkedIn-MCP-Engine-Backend/src/api).
// Each type names the backend file it mirrors. Change both together.

export type PipelineTab = "Jobs_Pipeline" | "Pipeline";

/** src/api/services/sheet-rows.ts → PipelineRow */
export interface PipelineRow {
  tab: PipelineTab;
  row_number: number;
  company: string;
  domain: string;
  name: string;
  title: string;
  email: string;
  research: string;
  status: string;
  subject: string;
  body: string;
  thread_id: string;
  /** When the draft was written to the Sheet (ISO, from the backend ledger). Missing for rows older than the ledger. */
  drafted_at?: string;
  /** The campaign that wrote the row (from the ledger). */
  campaign?: string;
  /** Parsed from the Research cell when the row came from a job post. */
  signal?: { role: string; posted?: string; url?: string };
  /** The Status cell as written in the Sheet. `status` is what to show: "Send Error" when AutoBooker recorded a failed send. */
  sheet_status?: string;
  /** AutoBooker's own columns; empty until it has handled the row. */
  send_state?: string;
  notes?: string;
  sent_at?: string;
  /** When the person last answered, and the first lines of that answer (AutoBooker columns M and P). */
  last_reply_at?: string;
  last_reply?: string;
}

/** src/api/services/sheet-rows.ts → QuarantineRow ("left out") */
export interface LeftOutRow {
  tab: string;
  row_number: number;
  company: string;
  domain: string;
  name: string;
  title: string;
  email: string;
  location: string;
  failed_gate: string;
  reason: string;
  campaign: string;
  run_id: string;
  /** The reason in plain words. */
  why: string;
}

/** GET /api/pipeline/summary */
export interface Summary {
  by_status: Record<string, number>;
  quarantined: number;
  by_reason: Record<string, number>;
}

/** GET /api/health */
export interface Health { ok: boolean; sheet: boolean; auth: boolean; accounts?: boolean; mail?: boolean }

// ---- accounts (SUPERUSER_EMAIL mode) ----
export type Role = "admin" | "member";
export interface AuthUser {
  id: string; email: string; full_name: string; role: Role; status: "pending" | "active" | "disabled";
  two_factor: boolean; created_at: string; approved_at: string | null; last_sign_in_at: string | null;
  superuser?: boolean; approved_by?: string | null;
}
/** GET /api/auth/me */
export interface Me { stage: "password" | "enroll" | "full"; user: AuthUser; superuser: boolean; pending_users?: number }
export type LoginNext = { next: "totp" } | { next: "enroll"; otpauth_url: string; secret: string };
export interface AuditRow { id: number; at: string; actor: string; action: string; target: string | null; detail: string | null; ip: string | null }

/** src/core/jobs/job-search.ts → JobView */
export interface JobView {
  job_title: string;
  company: string;
  company_domain?: string;
  location: string;
  posted_date_unconfirmed: string | null;
  description: string;
  url: string;
  email: string | null;
  email_source: "seamless_poster" | "seamless_recruiter" | "not_found" | "lookup_limit" | "seamless_off" | "lookup_error";
  /** Board the post was read from: indeed, linkedin, monster, monster_apify, google_jobs. */
  board?: string;
  /** Every site the post is listed on, when known. */
  boards?: string[];
  contact_name?: string;
  contact_title?: string;
}

export type SearchStage = "starting" | "searching" | "emails" | "syncing" | "verifying" | "drafting" | "exporting" | "done";

/** src/core/jobs/job-search.ts → JobSearchRecord (GET /api/search/:id) */
export interface SearchRecord {
  search_id: string;
  status: "RUNNING" | "DONE" | "FAILED";
  started_at: string;
  updated_at: string;
  error?: string;
  progress?: {
    stage: SearchStage; message: string; searches_done: number; searches_max: number;
    jobs_found: number; with_email: number; lookups_used: number;
  };
  jobs_so_far?: JobView[];
  log: string[];
  result?: {
    searched_at: string;
    searches: number;
    total: number;
    with_email: number;
    seamless_lookups_used: number;
    jobs: JobView[];
    /** Posts each board returned, before any skipping. */
    posts_by_board?: Record<string, number>;
    posts_on_monster?: number;
    /** Why posts were not kept, counted by reason. */
    skipped_by_reason?: Record<string, number>;
    outreach?: {
      contacts: number; passed: number; quarantined: number; drafts_ready: number;
      pipeline_added: number; quarantined_added: number;
      pipeline_already_present?: number; drafts_need_rewrite?: number; draft_errors?: number;
    };
    outreach_error?: string;
  };
}

/** GET /api/search → one item in "searches" */
export interface SearchListItem {
  search_id: string;
  status: "RUNNING" | "DONE" | "FAILED";
  started_at: string;
  updated_at: string;
  total?: number;
  with_email?: number;
  drafts?: number;
}

export interface SearchDefaults { daysBack: number; maxJobs: number; maxSearches: number; maxSeamlessLookups: number }

/** src/mcp/run-store.ts → McpRunSummary (GET /api/runs) */
export interface RunSummary {
  run_id: string;
  status: string;
  campaign: string;
  leads: number;
  passed?: number;
  drafts?: number;
  created_at: string;
  updated_at: string;
}

/** src/mcp/run-view.ts → RunView (GET /api/runs/:id) */
export interface RunView {
  run_id: string;
  status: string;
  campaign: string;
  provider?: string;
  message?: string;
  error?: string;
  created_at: string;
  updated_at: string;
  counts: { sourced: number; with_email?: number; passed?: number; failed?: number; drafted?: number };
  /** One entry per lead found, with what happened to it. */
  leads?: LeadView[];
}

/** src/mcp/run-view.ts → LeadView */
export interface LeadView {
  lead_id: string;
  name: string;
  title: string;
  company: string;
  company_domain?: string;
  location: string;
  linkedin_url?: string;
  email?: string;
  email_source?: string;
  /** PASSED, NOT VERIFIED YET, or "FAILED gate 3: DOMAIN_MISMATCH". */
  result: string;
  draft_status?: string;
  email_subject?: string;
  draft_issues?: string[];
}

/** src/config/store.ts → CampaignSummary (GET /api/campaigns) */
export interface CampaignSummary { name: string; active: boolean; mode: string; status: string; rowNumber: number }
/** GET /api/campaigns: each row with its settings (or the reason it cannot be used), from one read of the tab. */
export interface CampaignDetail extends CampaignSummary { config?: Campaign; error?: string }
/** A campaign as the pages use it: the row summary plus its full settings, or the reason it cannot be read. */
export interface CampaignRow { summary: CampaignSummary; config?: Campaign; error?: string }

/** src/config/schema.ts → CampaignConfig (GET /api/campaigns/:name) */
export interface Campaign {
  campaign_name: string;
  mode: "CORPORATE" | "CANDIDATE";
  sourcing_provider: string;
  target_geography: string[];
  decision_maker_titles: string[];
  industry_keywords: string[];
  signal_query?: string;
  outreach_persona?: string;
  sender_company?: string;
  offer?: string;
  calendar_duration_minutes: number;
  daily_send_cap: number;
}

/** Every provider the backend's SourcingProvider enum accepts (src/config/schema.ts). Keep in step. */
export const PROVIDERS = ["gemini_xray", "job_search", "csv_import", "apify_or_apollo"] as const;
export type Provider = (typeof PROVIDERS)[number];

/** Body of POST /api/campaigns and PATCH /api/campaigns/:name */
export interface CampaignBody {
  name: string;
  mode: "CORPORATE" | "CANDIDATE";
  provider: Provider;
  titles: string[];
  states: string[];
  keywords: string[];
  offer: string;
  sender_company: string;
  persona?: string;
  signal_query?: string;
  meeting_minutes: number;
  daily_cap: number;
  active: boolean;
}

/** GET /api/settings */
export interface Settings {
  values: Record<string, string>;
  fields: { key: string; default: string; help: string }[];
}

// ---- SerpApi keys ----
export type SerpKeyStatus = "unknown" | "active" | "used_up" | "invalid";
export type SearchService = "serpapi" | "serper";
export interface SerpKey {
  id: string; label: string; service: SearchService; last4: string; enabled: boolean; status: SerpKeyStatus;
  searches_left: number | null; searches_per_month: number | null; used_up_until: string | null;
  checked_at: string | null; last_error: string | null; created_at: string;
}
export interface EnvKey { label: string; service: SearchService; last4: string; status: SerpKeyStatus; searches_left: number | null; last_error: string | null }
export interface SerpKeyList {
  keys: SerpKey[];
  env_keys: EnvKey[];
  services: Array<{ name: SearchService; label: string }>;
}
