/** Shapes returned by the Sales Assistant routes (backend app/schemas/sales.py). */

export interface SalesFieldDef {
  key: string;
  label: string;
  type: string;
  options?: string[];
  description_for_ai?: string | null;
  required_to_qualify?: boolean;
  /** Lead fields only: the common slot this field fills, for the inbox and analytics. */
  role?: "budget" | "expected_date" | "requirements" | null;
  /** Lead fields only: the weakest source that counts toward qualifying and the rules. */
  trust?: "ai" | "customer" | "owner";
}

export interface SalesStageDef {
  key: string;
  label: string;
  kind: "open" | "won" | "lost";
  /** Whether the assistant may move a lead here by itself. Left out: yes for open and lost, no for won. */
  ai_may_set?: boolean | null;
}

export interface SalesCondition {
  field: string;
  op: "present" | "equals" | "in" | "gte" | "lte";
  value?: unknown;
}

export interface SalesRule {
  stage: string;
  all: SalesCondition[];
}

export interface SalesConfig {
  business: { name: string; description?: string | null; [k: string]: unknown };
  languages: string[];
  tone: string;
  instructions: string;
  welcome_message: string;
  stop_reply: string;
  extra_stop_words: string[];
  ai_enabled: boolean;
  new_conversation_gap_hours: number;
  offering_kinds: string[];
  offering_attributes: SalesFieldDef[];
  lead_fields: SalesFieldDef[];
  pipeline_stages: SalesStageDef[];
  qualification_rules: SalesRule[];
  pause_ai_on_escalation?: boolean;
  notify_on_escalation?: boolean;
  notify_email?: string;
  start_reply?: string;
  campaign_objectives?: { key: string; label: string }[];
  [k: string]: unknown;
}

export interface SalesSettings {
  agent_id: string;
  config: SalesConfig;
  whatsapp_ready: boolean;
  whatsapp_reason: string | null;
}

export interface SalesPreset {
  id: string;
  title: string;
  for: string;
}

export interface SalesConversation {
  id: string;
  contact_id: string;
  customer_number: string;
  customer_name: string | null;
  mode: string;
  is_simulated: boolean;
  opted_out: boolean;
  needs_attention: boolean;
  attention_reason: string | null;
  unread_count: number;
  last_inbound_at: string | null;
  last_outbound_at: string | null;
  window_open: boolean;
  updated_at: string;
  campaign_id?: string | null;
  campaign_name?: string | null;
  acquisition_source?: "campaign" | "direct" | null;
  acquisition_campaign_id?: string | null;
  lead_id?: string | null;
  lead_stage?: string | null;
  lead_stage_label?: string | null;
  lead_stage_kind?: "open" | "won" | "lost" | null;
  /** Questions waiting for a person in this chat. */
  open_questions?: number;
  taken_over_at?: string | null;
  last_message?: string | null;
  last_message_at?: string | null;
}

export interface SalesMessage {
  id: string;
  direction: "in" | "out";
  sender: string;
  kind: string;
  body: string | null;
  status: string;
  error: string | null;
  created_at: string;
  sent_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  buttons: SavedButton[];
  media: { id: string; kind: string; filename: string; mime_type: string } | null;
  saved_message_name: string | null;
  tapped_button_id: string | null;
  /** The verified items an AI reply was built from (name, price, offer...). */
  facts: Record<string, string | number | null>[];
  /** For a reply typed by a person: who sent it. */
  sent_by?: string | null;
  error_code?: string | null;
}

export interface SimulateResult {
  conversation_id: string;
  replies: SalesMessage[];
  needs_attention: boolean;
  attention_reason: string | null;
  opted_out: boolean;
  ai_used: boolean;
  escalated: boolean;
  captured_details: Record<string, unknown> | null;
  open_questions: { question: string; reason?: string; at?: string }[];
  context_source: string | null;
  note: string;
}

// ---------------------------------------------------------------- phase 2

export type ButtonActionType =
  | "send_saved_message"
  | "send_text"
  | "send_media"
  | "send_link"
  | "ask_ai"
  | "request_human"
  | "opt_out";

export interface ButtonAction {
  type: ButtonActionType;
  saved_message_id?: string;
  text?: string;
  media_id?: string;
  url?: string;
  instructions?: string;
}

export interface SavedButton {
  /** Empty for a new button. Made on save, never changes after. */
  id: string;
  title: string;
  action?: ButtonAction;
}

export interface SavedMessage {
  id: string;
  name: string;
  body: string;
  media_id: string | null;
  link_url: string;
  buttons: SavedButton[];
  updated_at: string;
}

export type SavedMessageInput = Omit<SavedMessage, "id" | "updated_at">;

export interface Offering {
  id: string;
  kind: string;
  code: string | null;
  name: string;
  description: string;
  category: string;
  price: string | null;
  currency: string;
  price_unit: string;
  stock_qty: number | null;
  is_available: boolean;
  attributes: Record<string, unknown>;
  link: string;
  is_active: boolean;
  photo_count: number;
  final_price: string | null;
  offer_name: string | null;
  updated_at: string;
}

export type OfferingInput = Partial<Omit<Offering, "id" | "photo_count" | "final_price" | "offer_name" | "updated_at">> & {
  name: string;
};

export interface ImportResult {
  created: number;
  updated: number;
  saved: boolean;
  errors: { row: number; error: string }[];
  unknown_columns: string[];
}

export interface Knowledge {
  id: string;
  kind: string;
  title: string;
  body: string;
  is_active: boolean;
  updated_at: string;
}

export interface Offer {
  id: string;
  name: string;
  discount_type: "percent" | "flat" | "fixed_price";
  value: string;
  applies_to: { all?: boolean; categories?: string[]; offering_ids?: string[]; kinds?: string[] };
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  /** Only for customers who came through a live campaign listing this offer. */
  campaign_only?: boolean;
  live_now: boolean;
  updated_at: string;
}

export type OfferInput = Omit<Offer, "id" | "live_now" | "updated_at">;

export interface SalesMedia {
  id: string;
  kind: "image" | "document";
  filename: string;
  mime_type: string;
  size_bytes: number;
  offering_id: string | null;
  created_at: string;
}

// ---------------------------------------------------------------- phase 3: campaigns

export type CampaignState = "live" | "not_started" | "expired" | "inactive" | "archived";

export const CAMPAIGN_SOURCES = [
  { value: "instagram_ad", label: "Instagram ad" },
  { value: "facebook_ad", label: "Facebook ad" },
  { value: "website", label: "Website" },
  { value: "poster", label: "Poster or print" },
  { value: "social_post", label: "Social media post" },
  { value: "other", label: "Other" },
] as const;

export interface Campaign {
  id: string;
  name: string;
  description: string;
  code: string;
  objective: string;
  objective_label: string;
  source: string;
  source_detail: string;
  ad_ids: string[];
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  archived_at: string | null;
  state: CampaignState;
  prefilled_message: string;
  welcome_text: string;
  welcome_saved_message_id: string | null;
  offering_ids: string[];
  offer_ids: string[];
  ai_instructions: string;
  enquiries: number;
  created_at: string;
  updated_at: string;
}

export type CampaignInput = Pick<
  Campaign,
  | "name"
  | "description"
  | "code"
  | "objective"
  | "source"
  | "source_detail"
  | "ad_ids"
  | "starts_at"
  | "ends_at"
  | "is_active"
  | "prefilled_message"
  | "welcome_text"
  | "welcome_saved_message_id"
  | "offering_ids"
  | "offer_ids"
  | "ai_instructions"
>;

export interface CampaignLink {
  ready: boolean;
  reason: string | null;
  number: string | null;
  prefilled_text: string;
  url: string | null;
}

export interface CampaignStats {
  campaign_id: string | null;
  name: string;
  code: string | null;
  state: CampaignState | null;
  enquiries: number;
  unique_customers: number;
  new_customers: number;
  returning_customers: number;
  engaged_conversations: number;
  messages_from_customers: number;
  replies_sent: number;
  needed_human: number;
  ignored_arrivals: number;
  leads?: number;
  confirmed_conversions?: number;
}

export interface CampaignAnalytics {
  since: string | null;
  until: string | null;
  definitions: Record<string, string>;
  campaigns: CampaignStats[];
  not_from_campaigns: CampaignStats;
  note: string;
  data: DataScope;
  data_note: string;
}

// ---------------------------------------------------------------- phase 4: leads and the inbox

export type DetailSource = "ai" | "customer" | "owner";

export interface LeadField {
  key: string;
  label: string;
  type: string;
  role: string | null;
  options: string[];
  required_to_qualify: boolean;
  value: unknown;
  source: DetailSource | null;
  at: string | null;
  by: string | null;
  suggestion: { value: unknown; source?: string; at?: string; note?: string } | null;
}

export interface Escalation {
  id: string;
  conversation_id: string;
  lead_id: string | null;
  question: string;
  reason_code: string;
  reason: string;
  status: "open" | "resolved";
  times_raised: number;
  first_raised_at: string;
  last_raised_at: string;
  notify_status: string;
  resolved_at: string | null;
  resolved_by_name: string;
  resolution_note: string;
}

export interface SalesNote {
  id: string;
  author_name: string;
  body: string;
  created_at: string;
}

export interface LeadActivity {
  id: string;
  at: string;
  actor: string;
  actor_name: string;
  kind: string;
  data: Record<string, unknown>;
}

export interface NamedRef {
  id: string;
  name: string;
}

export interface Lead {
  id: string;
  conversation_id: string;
  contact_id: string;
  customer_name: string | null;
  customer_number: string;
  opted_out: boolean;
  title: string;
  stage: string;
  stage_label: string;
  stage_kind: "open" | "won" | "lost";
  owner_only_stage: boolean;
  fields: LeadField[];
  offerings: NamedRef[];
  source: string;
  first_campaign: NamedRef | null;
  current_campaign: NamedRef | null;
  acquisition_source: string | null;
  acquisition_campaign: NamedRef | null;
  assigned_user: NamedRef | null;
  created_by: "auto" | "backfill" | "owner";
  is_returning: boolean;
  previous_lead_id: string | null;
  last_interaction_at: string | null;
  qualified: boolean | null;
  qualified_at: string | null;
  won_at: string | null;
  won_value: string | null;
  won_note: string;
  lost_at: string | null;
  lost_reason: string;
  closed_at: string | null;
  created_at: string;
  summary: string;
  open_questions: Escalation[];
}

export interface LeadDetail extends Lead {
  activities: LeadActivity[];
  notes: SalesNote[];
}

export interface ReplyPermission {
  allowed: boolean;
  code: string | null;
  reason: string;
  opted_out: boolean;
  window_closes_at: string | null;
}

export interface ConversationDetail {
  conversation: SalesConversation;
  lead: Lead | null;
  escalations: Escalation[];
  notes: SalesNote[];
  reply: ReplyPermission;
  taken_over_by_name: string | null;
  other_leads: { id: string; title: string; stage: string; stage_label: string; stage_kind: string; closed: boolean; created_at: string }[];
}

export interface ManualReplyIn {
  kind: "text" | "media" | "saved";
  text?: string;
  media_id?: string;
  saved_message_id?: string;
  client_id: string;
}

export interface ManualReplyResult {
  message: SalesMessage;
  took_over: boolean;
  note: string;
}

export interface LeadPatch {
  title?: string;
  assigned_user_id?: string;
  unassign?: boolean;
  fields?: Record<string, unknown>;
  confirm?: string[];
  accept_suggestions?: string[];
  dismiss_suggestions?: string[];
  offering_ids?: string[];
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
}

export interface LeadAnalytics {
  since: string;
  until: string;
  total_leads: number;
  new_leads: number;
  returning_leads: number;
  qualified_leads: number | null;
  needs_attention: number;
  open_leads: number;
  won: number;
  lost: number;
  won_value_recorded: string | null;
  won_with_value: number;
  conversion_rate: number | null;
  by_stage: { stage: string; label: string; kind: string; leads: number }[];
  by_campaign: { campaign_id: string | null; name: string; leads: number; qualified: number; won: number; lost: number; conversion_rate: number | null }[];
  definitions: Record<string, string>;
  note: string;
  data: DataScope;
  data_note: string;
}

/** Real customers, or Test chat practice. Dashboards never add the two together. */
export type DataScope = "real" | "test";

export interface AttentionChat {
  conversation_id: string;
  customer_name: string | null;
  customer_number: string;
  waiting_questions: number;
  oldest_question: string | null;
  waiting_since: string | null;
  taken_over: boolean;
  lead_stage_label: string | null;
}

export interface SalesOverview {
  data: DataScope;
  data_note: string;
  since: string;
  until: string;
  leads: LeadAnalytics;
  campaigns: CampaignStats[];
  not_from_campaigns: CampaignStats;
  attention: AttentionChat[];
  attention_total: number;
  open_leads_now: number;
  open_leads_by_stage: { stage: string; label: string; kind: string; leads: number }[];
  followups: FollowupMetrics | null;
  broadcasts: BroadcastMetrics | null;
  definitions: Record<string, string>;
}

/** Returned with 409 when a pipeline change would strand leads. */
export interface StageInUse {
  stage: string;
  kind: string;
  leads: number;
  label?: string;
  new_kind?: string;
}

// ---------------------------------------------------------------- phase 5: templates, consent, follow-ups, broadcasts

export interface Problem { code: string; message: string }

export interface TemplateSlot { key: string; part: "header" | "body" | "button"; name: string; kind: string; example: string }

/** Where one blank in a Meta template takes its value from. */
export interface VariableSource { source: string; fallback?: string; value?: string; media_id?: string }

export interface TemplateButtonAction { type: string; saved_message_id?: string }

export interface TemplateMapping {
  id: string;
  variables: Record<string, VariableSource>;
  button_actions: Record<string, TemplateButtonAction>;
  enabled: boolean;
  updated_at: string;
}

export interface MetaTemplate {
  name: string;
  language: string;
  status: string;
  category: string | null;
  rejected_reason: string | null;
  synced_at: string | null;
  header_format: string | null;
  header_text: string;
  body: string;
  footer: string;
  buttons: { type: string; text: string; url?: string; default_action?: string }[];
  slots: TemplateSlot[];
  example_text: string;
  mapping: TemplateMapping | null;
  problems: Problem[];
  unmapped: string[];
  usable: boolean;
}

export interface TemplateCatalog {
  account: string | null;
  synced_at: string | null;
  sync_state: Record<string, unknown> | null;
  whatsapp_ready: boolean;
  whatsapp_reason: string | null;
  note: string;
  templates: MetaTemplate[];
  sources: { value: string; label: string }[];
  media: { id: string; filename: string; kind: string }[];
  button_actions: { value: string; label: string }[];
}

export interface TemplatePreview {
  ok: boolean;
  text?: string;
  code?: string;
  message?: string;
  buttons?: { title: string }[];
  problems: Problem[];
  example_customer?: boolean;
}

export interface ConsentEvent {
  at: string; status: "granted" | "revoked"; source: string; scope: string; evidence: string; reason: string; by: string | null;
}

export interface ConsentView {
  contact_id: string;
  marketing: boolean;
  opted_out: boolean;
  label: string;
  since: string | null;
  source: string | null;
  history: ConsentEvent[];
}

export type FollowupTrigger = "no_reply" | "stage_stuck" | "callback_due" | "date_approaching" | "offer_expiring";

export interface FollowupRuleInput {
  name: string;
  enabled: boolean;
  trigger: FollowupTrigger;
  delay_minutes: number;
  date_field: string;
  at_time: string;
  stages: string[];
  campaign_ids: string[];
  purpose: "service" | "marketing";
  saved_message_id: string | null;
  template_id: string | null;
  max_attempts: number;
  cancel_on_reply: boolean | null;
  /** Date reminders: only for a date a person confirmed. A date the customer asked for is a request. */
  confirmed_date_only: boolean;
  quiet_start: string;
  quiet_end: string;
}

export interface FollowupRule extends FollowupRuleInput {
  id: string;
  trigger_words: string;
  cancel_on_reply: boolean;
  /** When the rule began to count. Customers already overdue at that moment are not messaged. */
  active_since: string | null;
  created_at: string;
  updated_at: string;
  counts: Record<string, number>;
}

/** How we know a reply was to this message: WhatsApp told us, or it was the last thing we had sent. */
export type ReplyMatch = "exact" | "inferred" | null;

export type FollowupStatus = "scheduled" | "claimed" | "sent" | "cancelled" | "skipped" | "failed" | "uncertain";

export interface Followup {
  id: string;
  rule_id: string;
  rule: string;
  conversation_id: string;
  lead_id: string | null;
  customer: string;
  test_chat: boolean;
  attempt: number;
  due_at: string;
  status: FollowupStatus;
  kind: string | null;
  reason_code: string | null;
  reason: string | null;
  sent_at: string | null;
  replied_at: string | null;
  reply_match: ReplyMatch;
  finished_at: string | null;
  created_at: string;
  message_id: string | null;
}

export interface BroadcastAudience {
  data: DataScope;
  stages?: string[];
  campaign_ids?: string[];
  offering_ids?: string[];
  fields?: { field: string; op: string; value?: unknown }[];
}

export interface BroadcastInput {
  name: string;
  template_id: string | null;
  audience: BroadcastAudience;
  variables?: Record<string, VariableSource>;
  per_minute: number;
}

export interface BroadcastStats {
  recipients: number; pending: number; sent: number; delivered: number; read: number; replied: number;
  failed: number; uncertain: number; skipped: number; cancelled: number; unsubscribed: number;
  replied_exact: number; replied_inferred: number;
  skipped_reasons: { code: string; reason: string; count: number }[];
}

export interface Broadcast {
  id: string;
  name: string;
  status: "draft" | "scheduled" | "sending" | "completed" | "cancelled";
  template_id: string | null;
  template: string | null;
  audience: BroadcastAudience;
  variables: Record<string, VariableSource>;
  per_minute: number;
  scheduled_at: string | null;
  confirmed_by: string | null;
  confirmed_at: string | null;
  confirmed_recipients: number | null;
  /** What was confirmed: the template's words, its values and the audience, as they were then. */
  confirmed: { template?: { name: string; language: string; category: string | null; body: string } } | null;
  started_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  stats?: BroadcastStats;
  note?: string;
  /** Only in the answer to a confirmation: how many are going, and how many no longer qualified. */
  scheduled_now?: number;
  skipped_now?: number;
}

export interface BroadcastRecipient {
  id: string; customer: string; test_chat: boolean; conversation_id: string | null; status: string;
  message_status: string | null; delivered_at: string | null; read_at: string | null; replied_at: string | null;
  reply_match: ReplyMatch; unsubscribed_at: string | null;
  sent_at: string | null; reason_code: string | null; reason: string;
}

export interface BroadcastDetail extends Broadcast { recipients: BroadcastRecipient[] }

export interface BroadcastPreview {
  /** Names exactly this list of people and this content. The confirmation sends it back. */
  preview_token: string | null;
  matched: number;
  eligible: number;
  template_problem: Problem | null;
  excluded: { code: string; reason: string; count: number }[];
  recipients: { contact_id: string; customer: string; conversation_id: string; text: string }[];
  left_out: { contact_id: string; customer: string; code: string; reason: string }[];
  data: DataScope;
  data_note: string;
  throttle: { per_minute: number; daily_limit: number; quiet_hours: string };
}

export interface ChatAutomation {
  consent: ConsentView;
  window_open: boolean;
  window_closes_at: string | null;
  promotions_paused_at: string | null;
  followups: { id: string; rule: string; status: FollowupStatus; due_at: string; attempt: number; reason: string | null; sent_at: string | null; replied_at: string | null; reply_match: ReplyMatch }[];
  broadcasts: { id: string; name: string; status: string; sent_at: string | null; replied_at: string | null; reply_match: ReplyMatch; reason: string | null }[];
  templates: { id: string; name: string; language: string; category: string | null; marketing: boolean; allowed: boolean }[];
}

export interface FollowupMetrics {
  scheduled_now: number; sent: number; replied: number; replied_exact: number; replied_inferred: number; reply_rate: number | null; cancelled: number;
  skipped: number; failed: number; stopped_reasons: { code: string; reason: string; count: number }[];
}

export interface BroadcastMetrics {
  started: number; sent: number; delivered: number; read: number; replied: number; replied_exact: number;
  replied_inferred: number; unsubscribed: number; reply_rate: number | null;
}
