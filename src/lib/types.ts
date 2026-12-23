export interface PlatformStat {
  platform: string;
  count: number;
  last_scraped_at: string | null;
  count_today?: number;
  count_prev?: number;
}

export interface RelatedHashtag {
  id: string;
  title: string;
  count: number;
  bfs_depth?: number;
}

export interface KeywordVolume {
  keyword_id: string;
  movie_id?: string;
  keyword: string;
  platform: string;
  enabled: boolean;
  movie_title: string | null;
  posts_total: number;
  posts_today: number;
  posts_prev: number;
  comments_total: number;
  comments_today: number;
  comments_prev: number;
  last_scraped_at: string | null;
  related_hashtags?: RelatedHashtag[];
}

export interface TimeseriesPoint {
  day: string;
  platform: string;
  count: number;
}

export interface Post {
  id: string;
  platform: string;
  external_id: string;
  url: string | null;
  author: string | null;
  content: string | null;
  media_type: string | number | null;
  media_url: string | null;
  like_count: number;
  reply_count: number;
  repost_count: number;
  quote_count: number;
  reshare_count: number;
  view_count: number;
  posted_at: string | null;
  scraped_at: string;
  keyword_match: boolean;
  keyword: string | null;
  movie_title: string | null;
  quoted?: QuotedPost | null;
}

export interface QuotedPost {
  author?: string | null;
  content?: string | null;
  url?: string | null;
  media_url?: string | null;
}

// Keyset-paginated (sort="recent") - nextCursor is the opaque token for
// the next page, null on the last page. sort="engagement" callers
// (useTopPostsByKeyword/useTopPostsByMovie) fetch one fixed-size batch
// and never paginate, so nextCursor is simply unused there.
export interface PostPage {
  items: Post[];
  nextCursor: string | null;
}

export interface PostsQuery {
  platform?: string;
  keywordId?: string;
  movieId?: string;
  keywordMatch?: boolean;
  sort?: "recent" | "engagement";
  cursor?: string | null;
  limit: number;
  offset?: number;
}

// Facebook-only for now - see cinemark-api's get_comment_mapper.
export interface Comment {
  id: string;
  post_id: string;
  platform: string;
  external_id: string;
  message: string | null;
  author_name: string | null;
  author_id: string | null;
  author_url: string | null;
  author_profile_picture: string | null;
  reactions_count: number;
  replies_count: number;
  parent_external_id: string | null;
  parent_message: string | null;
  parent_author_name: string | null;
  posted_at: string | null;
  scraped_at: string;
  sentiment?: string | null;
}

export interface RunCommentsResponse {
  published: boolean;
}

export interface CommentWithPost extends Comment {
  post_content: string | null;
  post_url: string | null;
  post_author: string | null;
  movie_title: string | null;
  keyword?: string | null;
}

export interface CommentPage {
  items: CommentWithPost[];
  nextCursor: string | null;
}

export interface CommentsQuery {
  platform?: string;
  movieId?: string;
  keywordId?: string;
  sentiment?: string;
  cursor?: string | null;
  limit: number;
}

export interface LogTailResponse {
  ok: boolean;
  source: string;
  lines: string[];
}

export interface RunScraperResponse {
  requested: number;
  published: number;
}

export interface Keyword {
  id: string;
  movie_id: string;
  movie_title: string;
  keyword: string;
}

export interface Movie {
  id: string;
  title: string;
  slug?: string | null;
  released_at?: string | null;
  poster_url?: string | null;
  description?: string | null;
  director?: string | null;
  cast?: string | null;
  distributor?: string | null;
}

export interface MovieInput {
  title: string;
  slug?: string | null;
  released_at?: string | null;
  poster_url?: string | null;
  description?: string | null;
  director?: string | null;
  cast?: string | null;
  distributor?: string | null;
}

export interface RunScraperParams {
  keyword_id?: string;
  start_date?: string;
  end_date?: string;
  recent_post?: boolean;
  max_pages?: number;
  bfs_depth?: number;
}


export interface Account {
  id: number;
  platform: string;
  account_id: string;
  password: string;
  totp_secret: string;
  cookie: string;
  token: string;
  email: string;
  email_password: string;
  enabled: boolean;
  created_at: string;
  updated_at: string;
  // Written by POST /settings/accounts/{id}/check (see cinemark-api's
  // app/services/account_health.py) - null until the first check ever
  // runs. status is a plain string ("ok" | "warning" | "disabled" |
  // "unknown"), not an enum, matching the Postgres column.
  last_checked_at: string | null;
  last_check_status: string | null;
  // AI-generated diagnosis (spider-hub's clients/ai.
  // diagnose_account_failure) whenever this account gets hard-disabled -
  // null once it's healthy again.
  last_check_note: string | null;
  // Pool / circuit-breaker + sticky proxy pinning - written by spider-hub
  // (services/pool.py, services/db.py), read-only here. pool_status is
  // "active" | "checkpoint" (see db.record_account_outcome) - a
  // *different* signal from last_check_status above (that one's a manual/
  // periodic health check; this one's the live acquire/release outcome
  // from the account's actual last crawl attempt).
  pool_status: string;
  cooldown_until: string | null;
  consecutive_failures: number;
  last_used_at: string | null;
  // The secret fields above always come back "" from the list/update
  // endpoints - this names which ones actually hold a value. Real values:
  // api.accountCredentials (GET /settings/accounts/{id}/credentials).
  secrets_set?: string[];
  // Pool mà tài khoản thuộc về (null = chưa có pool, tài khoản sẽ KHÔNG chạy).
  pool_id: string | null;
}

export interface AccountCredentials {
  id: number;
  password: string;
  totp_secret: string;
  cookie: string;
  token: string;
  email_password: string;
  user_agent: string;
}

export interface IngestFunnel {
  platform: string;
  received: number;
  new: number;
  updated: number;
  dropped: Record<string, number>;
}

export interface HourlyPoint {
  hour: string;
  platform: string;
  posts: number;
  comments: number;
}

export type AccountInput = Partial<
  Omit<
    Account,
    | "id"
    | "created_at"
    | "updated_at"
    | "last_checked_at"
    | "last_check_status"
    | "last_check_note"
    | "pool_status"
    | "cooldown_until"
    | "consecutive_failures"
    | "last_used_at"
  >
> & {
  // Facebook/Threads: UA of the browser that produced the cookie. cinemark-api
  // stores it inside the cookie as useragent=<base64>; empty = keep as is.
  user_agent?: string;
};

export type ProxyIpType = "unknown" | "static" | "rotating";

export interface Proxy {
  id: number;
  platform: string;
  proxy_url: string;
  username: string;
  password: string;
  login_use_proxy: boolean;
  // Set by hand to tell static and rotating IPs apart; the pool never reads it.
  ip_type: ProxyIpType;
  enabled: boolean;
  created_at: string;
  updated_at: string;
  // Pool / circuit-breaker - written by spider-hub (services/db.py),
  // read-only here. pool_status is "active" | "degraded".
  pool_status: string;
  cooldown_until: string | null;
  consecutive_failures: number;
  last_used_at: string | null;
  // How many accounts are currently sticky-pinned to this proxy - see
  // cinemark-api's platform_config_db.list_proxies.
  // Which vendor source owns this proxy row (null = hand-entered/static) - the
  // source is one reset link + one key, so there is no per-vendor adapter.
  provider_key: string | null;
  // Per-port id in the vendor's own system - filled into the {ref} placeholder
  // of that source's reset link.
  provider_ref: string | null;
  // When the owning source was last called, and how it went.
  provider_last_used_at: string | null;
  provider_last_status: string | null;
  // Pool mà proxy thuộc về (null = chưa có pool).
  pool_id: string | null;
}

export type ProxyInput = Partial<
  Omit<
    Proxy,
    | "id"
    | "created_at"
    | "updated_at"
    | "pool_status"
    | "cooldown_until"
    | "consecutive_failures"
    | "last_used_at"
    | "provider_last_used_at"
    | "provider_last_status"
  >
>;

// Generic (not platform-scoped) content filter - movie-relevant vs
// spam/off-topic keywords, see cinemark-api's app/services/
// platform_config_db.py (filter_keywords table) and spider-hub's own read
// side (services/db.py's get_filter_keywords).
export type FilterKeywordCategory = "movie_relevant" | "spam_offtopic";

export interface FilterKeyword {
  id: number;
  keyword: string;
  category: FilterKeywordCategory;
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export type FilterKeywordInput = Partial<Omit<FilterKeyword, "id" | "created_at" | "updated_at">>;

// Per-platform daily crawl time - dashboard-editable (see cinemark-api's
// GET/PUT /settings/crawl-schedule + app/services/scheduler.py, an
// in-process scheduler that replaced both an OS crontab entry and
// cinemark-scraper's Cloudflare Cron Triggers). run_time is "HH:MM",
// interpreted in a fixed Asia/Ho_Chi_Minh timezone server-side.
// Current 2FA code for one account, computed server-side from its own
// stored totp_secret (see cinemark-api's POST /settings/accounts/{id}/
// totp-code) - for a human completing a manual login themselves, never
// typed in automatically.
export interface TotpCodeResponse {
  code: string;
  expires_in_seconds: number;
}

export interface CrawlSchedule {
  platform: string;
  /** First run of the day (kept for older API builds) - the full list is run_times. */
  run_time: string;
  /** 1-3 daily run times "HH:mm", sorted. */
  run_times?: string[];
  enabled: boolean;
  last_triggered_date: string | null;
  nurture_before: boolean;
  nurture_after: boolean;
  updated_at: string;
}

export interface CrawlScheduleInput {
  run_times: string[];
  enabled: boolean;
  nurture_before: boolean;
  nurture_after: boolean;
}

// Separate daily schedule for the comments sweep - independent of
// CrawlSchedule (posts) above, see cinemark-api's
// app/services/scheduler.py::_comments_tick. For every enabled keyword on
// that platform, queues a comments crawl for its top `top_n`-by-engagement
// posts that still have zero comments stored.
export interface CommentSchedule {
  platform: string;
  run_time: string;
  enabled: boolean;
  top_n: number;
  last_triggered_date: string | null;
  updated_at: string;
}

export interface CommentScheduleInput {
  run_time: string;
  enabled: boolean;
  top_n: number;
}

// Settings-editable knobs for the daily irrelevant-post purge
// (cinemark-api's app/services/cleanup.py + scheduler.py). Mirrors
// cinemark-api/app/schemas/settings.py's CleanupSettings/CleanupSettingsOut.
export interface CleanupSettings {
  run_time: string;
  enabled: boolean;
  grace_hours: number;
}

export interface CleanupRunSummary {
  id: number;
  started_at: string;
  finished_at: string | null;
  dry_run: boolean;
  triggered_by: "schedule" | "manual";
  posts_deleted: number;
  comments_deleted: number;
  snapshots_deleted: number;
  batches: number;
  remaining_posts: number | null;
  error: string | null;
}

// Công tắc "AI tự thêm nguồn cào" (cinemark-api /settings/discovery): tắt = chỉ cào từ khoá / trang nguồn đang có.
export interface DiscoverySettings {
  enabled: boolean;
  updated_at: string | null;
}

export interface CleanupSettingsResponse {
  values: CleanupSettings;
  defaults: CleanupSettings;
  last_run_at: string | null;
  last_run_summary: CleanupRunSummary | null;
  running: boolean;
  updated_at: string | null;
}

export type CleanupSettingsInput = Partial<CleanupSettings>;

export interface AiPrompt {
  task: string;
  system_prompt: string;
  default_system_prompt: string;
}

/** AI đã bỏ (2026-10-21) - report luôn do Bee viết; trường này chỉ còn để tương thích API. */
export interface AiSettings {
  enabled: boolean;
  // Model of the active provider ("" when none is active).
  model: string;
  // The active provider has base URL, API key and model.
  configured: boolean;
  prompts: AiPrompt[];
  // The provider every AI call uses ("" when none is chosen).
  active_provider: string;
  updated_at: string | null;
}

// Only the ingest-time AI switch and per-task prompts live here; provider/model are chosen in the providers card.
export interface AiSettingsInput {
  enabled: boolean;
  prompts: Record<string, string>;
}

// One AI provider (OpenAI-compatible): base URL, API key and model. api_key is never sent back by the API, only whether
// one is stored. Exactly one provider is active and serves every AI task.
export interface AiProvider {
  key: string;
  base_url: string;
  api_key_set: boolean;
  model: string;
  reasoning_effort: string;
  active: boolean;
  updated_at: string | null;
}

export interface AiProviderInput {
  base_url: string;
  // Omit or blank to keep whatever secret is already stored.
  api_key?: string;
  model: string;
  // Mức suy luận cho model suy luận; "" = không gửi.
  reasoning_effort?: string;
}

// Ask the provider for its model list (GET {base_url}/models); a blank api_key uses the stored key of `key`.
export interface AiModelsRequest {
  base_url: string;
  api_key?: string;
  key?: string;
}

// Proxy behavior tunables spider-hub reads (cinemark-api /settings/proxy).
// Field names/defaults mirror spider-hub's services/proxy_settings.py.
export interface ProxySettings {
  repin_after_consecutive_failures: number;
  cooldown_base_minutes: number;
  cooldown_max_minutes: number;
  health_check_ping_url: string;
  health_check_timeout_seconds: number;
  health_check_alert_after_failures: number;
  health_check_streak_ttl_hours: number;
  provider_request_timeout_seconds: number;
  provider_min_call_interval_seconds: number;
  provider_max_cooldown_wait_seconds: number;
  exhausted_backoff_base_seconds: number;
  exhausted_backoff_growth_factor: number;
  exhausted_backoff_max_seconds: number;
  exhausted_max_requeues: number;
  tiktok_synthetic_provider: string;
  tiktok_hashtag_max_attempts: number;
  tiktok_probe_requests: number;
  tiktok_comments_max_attempts: number;
  lanes_total: number;
  public_pages_workers: number;
  youtube_lanes: number;
  tiktok_lanes: number;
  youtube_filter_concurrency: number;
  youtube_search_pages: number;
  youtube_reply_pages: number;
  public_pages_per_proxy: number;
  public_pages_gap_seconds: number;
  threads_channel_workers: number;
  public_pages_queue_target: number;
  threads_channels_queue_target: number;
  youtube_comments_per_round: number;
  comments_min_count: number;
  author_model_threshold: number;
  tiktok_combine_search: boolean;
  youtube_continuous: boolean;
  tiktok_continuous: boolean;
  youtube_transcripts: boolean;
  threads_channels_continuous: boolean;
  public_comments_proxy_id: number;
  public_comments_daily_cap: number;
  public_comments_interval_seconds: number;
  public_comments_max_requests: number;
  facebook_page_feed_enabled: boolean;
  facebook_page_feed_max_age_hours: number;
  fb_daily_request_cap: number;
  fb_cap_rest_until: string;
  fb_budget_periods: string;
  fb_fresh_share: number;
  fb_hourly_request_cap: number;
  threads_hourly_request_cap: number;
  fb_fresh_periods: string;
  fb_deep_periods: string;
  fb_new_account_ramp: string;
  fb_new_account_daily_cap: number;
  fb_restart_daily_caps: string;
  fb_restart_idle_days: number;
  fb_run_max_requests: number;
  fb_run_max_seconds: number;
  fb_run_rest_seconds: number;
  meta_quiet_hours: string;
  facebook_job_pause_min_seconds: number;
  facebook_job_pause_max_seconds: number;
  facebook_comments_pause_min_seconds: number;
  facebook_comments_pause_max_seconds: number;
  threads_job_pause_min_seconds: number;
  threads_job_pause_max_seconds: number;
  other_job_pause_min_seconds: number;
  other_job_pause_max_seconds: number;
  facebook_stale_job_hours: number;
  facebook_fresh_stale_job_hours: number;
  facebook_deep_stale_job_hours: number;
  fb_public_discovery_proxy_id: number;
  fb_public_pages_block_strikes: number;
  fb_public_pages_cooldown_minutes: number;
  fb_public_pages_max_pages: number;
  fb_public_pages_since_days: number;
  fb_public_pages_window_days: number;
  fb_public_pages_ip_check_seconds: number;
  fb_public_pages_request_interval: number;
  fb_public_pages_max_pace: number;
  fb_public_pages_min_rest_seconds: number;
  fb_public_pages_doc_id: string;
  fb_public_yield_to_search: boolean;
  threads_channel_since_days: number;
  threads_channel_max_pages: number;
  threads_channel_request_interval: number;
  threads_channel_cooldown_minutes: number;
  threads_channel_rotating_retries: number;
  fb_logged_out_proxy_ids: string;
  fb_logged_out_delay_seconds: number;
  fb_logged_out_jitter_seconds: number;
  fb_logged_out_block_strikes: number;
  fb_logged_out_cooldown_minutes: number;
  youtube_proxy_rest_seconds: number;
  // Núm mới chuyển từ .env (spider-hub chạy được khi cinemark-api chưa khai báo; ô nhập chỉ hiện khi API trả về khoá).
  facebook_lanes?: number;
  facebook_request_interval_seconds?: number;
  facebook_request_jitter_seconds?: number;
  facebook_long_pause_chance?: number;
  facebook_long_pause_min_seconds?: number;
  facebook_long_pause_max_seconds?: number;
  facebook_no_new_pages?: number;
  facebook_videos_pages?: number;
  facebook_daily_sweep_days?: number;
  facebook_deep_window_days?: number;
  facebook_deep_windows_per_job?: number;
  facebook_deep_floor_days?: number;
  facebook_deep_empty_windows_done?: number;
  page_feed_overlap_hours?: number;
  threads_request_interval_seconds?: number;
  threads_request_jitter_seconds?: number;
  threads_long_pause_chance?: number;
  threads_long_pause_min_seconds?: number;
  threads_long_pause_max_seconds?: number;
  threads_max_pages?: number;
  threads_empty_new_pages?: number;
  threads_seen_only_pages?: number;
  youtube_search_modes?: string;
  youtube_seen_only_pages?: number;
  youtube_max_consecutive_junk?: number;
  youtube_meta_concurrency?: number;
  youtube_comments_max?: number;
  youtube_channel_max_videos?: number;
  youtube_block_rest_seconds?: number;
  youtube_seen_posts_ttl_seconds?: number;
  youtube_transcript_exit_rest_seconds?: number;
  youtube_transcript_concurrency?: number;
}

// Cảnh báo về proxy công khai mà cài đặt đang trỏ tới (cinemark-api services/accounts/public_proxy_check.py); không chứa thông tin đăng nhập.
export type ProxyWarningCode = "missing" | "disabled" | "wrong_platform" | "shared_with_meta";

export interface ProxySettingWarning {
  key: string;
  proxy_id: number;
  code: ProxyWarningCode;
  message: string;
}

export interface ProxySettingsResponse {
  values: ProxySettings;
  defaults: ProxySettings;
  updated_at: string | null;
  warnings?: ProxySettingWarning[];
}

export interface ProxyProvider {
  key: string;
  // The reset link of this source - may contain the {token} / {proxy} /
  // {username} / {password} / {ref} placeholders.
  api_url: string;
  token_set: boolean;
  updated_at: string | null;
  // Lần spider-hub thực sự dùng nguồn này và kết quả ("ok" / "error: ...").
  last_used_at: string | null;
  last_status: string | null;
  // How many proxies currently belong to this source.
  proxy_count: number;
}

export interface ProxyProviderInput {
  api_url: string;
  // Omit or blank to keep whatever key is already stored.
  token?: string;
}

export type NurturePlatform = "threads" | "all";

export interface NurtureInput {
  platform?: NurturePlatform;
  account_id?: number;
  visits?: number;
}

export interface NurtureResponse {
  ok: boolean;
  queued: number;
}

// AI-assisted bulk import (see cinemark-api's app/ai/tasks/import_parser.py +
// POST /settings/import/parse|commit) - paste raw account/proxy data plus a
// plain-language description of its shape, get back structured rows to
// review before committing. ImportRow's exact keys depend on `target`
// (account_id/password/... vs proxy_url/username/...) - kept loose here
// since the UI renders whichever keys came back generically.
export type ImportTarget = "accounts" | "proxies";
export type ImportRow = Record<string, string | boolean>;

export interface ImportParseParams {
  target: ImportTarget;
  format_hint: string;
  content: string;
}

export interface ImportParseResponse {
  rows: ImportRow[];
}

export interface ImportCommitParams {
  target: ImportTarget;
  platform: string;
  rows: ImportRow[];
  // Pool gán cho mọi dòng nhập vào; bỏ trống = không gán.
  pool_id?: string | null;
}

export interface ImportCommitResponse {
  created: number;
  failed: number;
  // Số dòng nhập vào mà không có pool.
  without_pool: number;
  // Cảnh báo proxy công khai sau khi nhập proxy (không làm hỏng việc nhập).
  warnings?: ProxySettingWarning[];
}

export interface TriggerTokenRefreshResponse {
  ok: boolean;
}

export interface TokenStatus {
  valid: boolean;
  account: string | null;
  expires_in_seconds: number | null;
}

export interface JobStatus {
  running: boolean;
  keyword: string | null;
  keyword_id: string | null;
  started_at: number | null;
  type: string | null;
  account?: string | null;
  post_id?: string | null;
  username?: string | null;
}

export interface JobTask {
  id: string;
  platform: string;
  type: string;
  label: string;
  keyword_id?: string | null;
  post_id?: string | null;
  status: string;
  queued_at?: number | null;
  started_at?: number | null;
  finished_at?: number | null;
  error?: string | null;
}

export interface JobsSnapshot {
  running: JobTask[];
  queued: JobTask[];
  history: JobTask[];
}

// Real, broker-computed backlog per Kafka consumer group (cinemark-api's
// GET /jobs/kafka-lag) - a different, ground-truth number from
// JobsSnapshot.queued above, which is app-tracked bookkeeping that can get
// stuck if a consumer never gets to clear an entry. lag is null when the
// broker couldn't be reached or the topic wasn't found (see `error`).
export interface KafkaLagEntry {
  label: string;
  topic: string;
  group_id: string;
  lag: number | null;
  // Số consumer đang đọc group: 0 = không tiến trình nào đọc (nền tảng đang tắt), null/thiếu = không hỏi được broker.
  members?: number | null;
  error: string | null;
}

export interface OpsMetricPoint {
  ts: number;
  load_1: number;
  load_5?: number;
  load_15?: number;
  rss_mb: number;
  running: number;
  queued: number;
  done_15m?: number;
  failed_15m?: number;
}

export interface OpsMetricsResponse {
  current: OpsMetricPoint;
  series: OpsMetricPoint[];
}

export interface StopScraperResponse {
  stopped: boolean;
}

/** Body lỗi phẳng của cinemark-api: { error: <message tiếng Anh>, code, request_id }. */
export interface ApiErrorBody {
  error?: string;
  code?: string;
  // Mã cụ thể trong danh mục lỗi của cinemark-api (vd proxy_in_use_by_settings).
  error_code?: string;
  request_id?: string;
}

// Live progress of a triggered token refresh, streamed over
// /<platform>/refresh-token/ws - see cinemark-api/app/services/refresh_tracker.py.
export type RefreshStatus = "idle" | "running" | "success" | "failed";

export type RefreshSocketMessage =
  | { type: "snapshot"; status: RefreshStatus; started_at: string | null; finished_at: string | null; lines: string[] }
  | { type: "line"; line: string }
  | { type: "status"; status: RefreshStatus; finished_at?: string | null };

// GET /omar/status (cinemark-api app/api/routes/omar.py).
export interface OmarHashtagProgress {
  keyword_id: string;
  hashtag: string;
  movie: string | null;
  pages: number;
  cursor: string | null;
  done_at: string | null;
  fresh_at: string | null;
  video_count: number | null;
  view_count: number | null;
  info_at: string | null;
  missing_at: string | null;
  /** Ngày bản chụp quy mô TikTok mới nhất (search_hashtags); null = chưa chụp, video_count là số của hashtag_info. */
  scale_day: string | null;
  /** Số bài TikTok đã lưu cho hashtag (khác số video đã lấy về: bài bị loại do không liên quan không tính). */
  crawled_posts: number;
}

/** Một hashtag trong kết quả GET /omar/hashtags/search. */
export interface OmarHashtagMatch {
  hashtag_id: string | null;
  name: string;
  video_count: number;
  view_count: number;
  description: string;
  /** Đã là từ khoá TikTok của một phim. */
  tracked: boolean;
}

export interface OmarHashtagSearch {
  query: string;
  /** Hashtag trùng tên chính xác (không phân biệt hoa thường), nếu có. */
  exact: OmarHashtagMatch | null;
  /** Các biến thể chứa tên, nhiều video nhất trước. */
  related: OmarHashtagMatch[];
}

export interface OmarCommentsJob {
  week: string;
  trigger: string;
  queued_at: string;
  hashtags: number;
  videos: number;
  kept_from_before: number;
  finished_at: string | null;
  comments: number;
  replies: number;
  published: number;
}

/** GET /usage của Omar: giới hạn ngày / phút của gói. */
export interface OmarUsage {
  plan: string | null;
  status: string | null;
  expires_at: string | null;
  day?: { limit?: number; used: number; remaining?: number; resets_in: number };
  minute?: { limit: number; used: number; remaining: number; resets_in: number };
}

export interface OmarStatus {
  key_set: boolean;
  /** GET /usage đọc được = key dùng được; null khi chưa có key. */
  key_valid: boolean | null;
  usage: OmarUsage | null;
  /** Giới hạn người dùng đặt ở tab Omar; 0 = theo gói / mặc định. */
  requests_per_minute: number;
  daily_requests: number;
  concurrency: number;
  default_concurrency: number;
  /** Lượt Omar đang dừng chờ hạn mức reset (quota) hoặc key mới (key); null khi chạy bình thường. */
  paused?: { reason: "quota" | "key"; until: string; at: string } | null;
  round: {
    running: boolean;
    trigger: string | null;
    started_at: string | null;
    finished_at: string | null;
    stop_requested: boolean;
    stats: {
      budget?: number;
      requests?: number;
      videos?: number;
      published?: number;
      skipped_seen?: number;
      keywords?: number;
      failed?: number;
      stopped?: string;
      comment_videos?: number;
      comment_requests?: number;
      comments?: number;
      comment_replies?: number;
      comments_published?: number;
    };
  };
  mode: "continuous" | "spread_daily";
  hashtags: OmarHashtagProgress[];
  comments: {
    last: OmarCommentsJob | null;
    pending_videos: number;
    weekday: number;
    time: string;
    top_per_hashtag: number;
    cadence?: string;
  };
  totals: { hashtags: number; finished: number; started: number; pages: number; tiktok_videos: number };
}

/** PUT /settings/omar-api: key đã lưu, giới hạn và (khi vừa đổi key) kết quả kiểm tra key. */
export interface OmarApiSettings {
  api_key_set: boolean;
  base_url: string;
  requests_per_minute: number;
  daily_requests: number;
  concurrency: number;
  key_valid: boolean | null;
  usage: OmarUsage | null;
}

/** Hiệu quả một từ khoá Facebook/Threads 14 ngày qua (cinemark-api app/services/keyword_yield.py). */
export interface KeywordYield {
  id: string;
  keyword: string;
  movie_title: string;
  enabled: boolean;
  /** Bị tự tắt vì tỉ lệ bài liên quan quá thấp. */
  auto_paused: boolean;
  stored?: number;
  relevant?: number;
  matched?: number;
  dropped?: number;
  sample: number;
  /** 0-1, null = chưa có dữ liệu. */
  ratio: number | null;
}

/** Trang nguồn Facebook (cinemark-api app/services/source_pages.py). movie_id null = trang chung nhiều phim. */
export interface SourcePage {
  id: string;
  url: string;
  page_id: string | null;
  name: string | null;
  movie_id: string | null;
  movie_title: string | null;
  enabled: number;
  last_queued_at: string | null;
  created_at: string;
  /** "ai" = AI (Bee) tự duyệt thêm, "manual" = người thêm. */
  added_by: string | null;
  ai_reason: string | null;
  /** Số lượt cào liền không có bài mới - lịch cào giãn gấp đôi mỗi lượt (tối đa x8). */
  quiet_runs: number;
}

export interface SourcePageSuggestion {
  kind: "film" | "shared";
  movie_id: string | null;
  movie_title: string | null;
  name: string;
  url: string;
  posts: number;
  engagement: number;
  films: string[];
}

// Pool tài khoản + proxy: gom tài khoản và proxy của cùng một nền tảng thành
// một nhóm chạy cùng nhau. Một pool thuộc đúng một nền tảng; một tài khoản /
// proxy nằm tối đa trong một pool. Tài khoản không có pool sẽ KHÔNG chạy.
export interface ProxyPool {
  id: string;
  name: string;
  platform: string;
  note: string | null;
  account_count: number;
  proxy_count: number;
  created_at: string;
  updated_at: string;
}

export interface ProxyPoolCreateInput {
  name: string;
  platform: string;
  note?: string;
  // Id của tài khoản / proxy dạng chuỗi theo hợp đồng API.
  account_ids: string[];
  proxy_ids: string[];
}

export interface ProxyPoolUpdateInput {
  name?: string;
  note?: string;
}

export interface ProxyPoolMembersInput {
  account_ids: string[];
  proxy_ids: string[];
}

// Kết quả xoá pool: số tài khoản bị bỏ lại không có pool (sẽ ngừng chạy).
export interface ProxyPoolDeleteResult {
  ok?: boolean;
  orphaned_accounts?: number;
}
