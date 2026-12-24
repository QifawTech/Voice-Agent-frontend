/**
 * The reminder engine, as the dashboard sees it.
 *
 * Two shapes matter and are easy to confuse, so they are named apart here the
 * same way they are in the database:
 *
 *   Reminder    the rule.  "BP tablet, every day, 21:00"
 *   Occurrence  one moment. "10 November, 21:00", with its own state
 *
 * Snoozing tonight closes one occurrence and writes a replacement. It never
 * touches the rule, which is why next month still happens.
 */

export type AgentType = "restaurant" | "nudge" | "vasool" | "sales";

export interface Agent {
  id: string;
  account_id: string;
  type: AgentType;
  name: string;
  slug: string;
  voice_config: Record<string, unknown> | null;
  is_active: boolean;
  created_at: string;
}

export interface AgentCreate {
  type: AgentType;
  name: string;
  slug?: string;
  voice_config?: Record<string, unknown> | null;
}

export interface AgentUpdate {
  name?: string;
  voice_config?: Record<string, unknown> | null;
  is_active?: boolean;
}

/**
 * Someone who receives reminders. Not a user: Amma has no login, no app and
 * no English, and that is the whole point of the product.
 */
export interface Person {
  id: string;
  agent_id: string;
  name: string;
  is_account_holder: boolean;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  language: string;
  timezone: string;
  quiet_hours_start: string;
  quiet_hours_end: string;
  consent_confirmed_at: string | null;
  /** Set means STOP. Read-only everywhere, by design — see PersonUpdate. */
  opted_out_at: string | null;
  opt_out_reason: string | null;
  created_at: string;
}

export interface PersonCreate {
  name: string;
  is_account_holder?: boolean;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  language?: string;
  timezone?: string;
  quiet_hours_start?: string;
  quiet_hours_end?: string;
  /** The server refuses the request without this. It is not decoration. */
  consent_confirmed: boolean;
}

/**
 * No consent_confirmed and no opted_out_at. Consent is a record of something
 * that happened, not a checkbox; and a person who said STOP stays stopped —
 * the server has no route that undoes it.
 */
export interface PersonUpdate {
  name?: string;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  language?: string;
  timezone?: string;
  quiet_hours_start?: string;
  quiet_hours_end?: string;
}

export type ScheduleKind = "repeating" | "once" | "expiry" | "balance";

export type Category =
  | "bill"
  | "medicine"
  | "renewal"
  | "document"
  | "personal";

export type Channel = "call" | "whatsapp" | "email" | "sms";

export interface Reminder {
  id: string;
  agent_id: string;
  person_id: string;
  title: string;
  category: string;
  notes: string | null;
  /** What the person is asked to do. Decides the wording and the WhatsApp template. */
  intent?: string | null;
  amount?: string | number | null;
  currency?: string | null;
  /** Why the reminder exists. Optional; a default is used when empty. */
  reason?: string | null;
  /** How to do it. Email and calls only: WhatsApp templates cannot carry it. */
  instructions?: string | null;
  /** The preset the form started from, so its default reason can be used. */
  preset_id?: string | null;
  /** Minutes before the event the reminder goes out (appointments, departures). */
  lead_minutes?: number;
  /** Days after the due date to follow up if it is still not done. */
  follow_up_days?: number[] | null;
  schedule_kind: ScheduleKind;
  /** RFC 5545 without DTSTART, e.g. FREQ=MONTHLY;BYMONTHDAY=5 */
  rrule: string | null;
  due_date: string | null;
  warn_before_days: number[] | null;
  time_of_day: string;
  timezone: string;
  channel_ladder: Channel[];
  max_attempts: number;
  grace_minutes: number;
  notify_email: string | null;
  is_paused: boolean;
  generated_through: string | null;
  created_at: string;
}

export interface ReminderCreate {
  person_id: string;
  title: string;
  category?: string;
  notes?: string | null;
  /** What the person is asked to do. Decides the wording and the WhatsApp template. */
  intent?: string | null;
  amount?: string | number | null;
  currency?: string | null;
  /** Why the reminder exists. Optional; a default is used when empty. */
  reason?: string | null;
  /** How to do it. Email and calls only: WhatsApp templates cannot carry it. */
  instructions?: string | null;
  /** The preset the form started from, so its default reason can be used. */
  preset_id?: string | null;
  /** Minutes before the event the reminder goes out (appointments, departures). */
  lead_minutes?: number;
  /** Days after the due date to follow up if it is still not done. */
  follow_up_days?: number[] | null;
  schedule_kind?: ScheduleKind;
  rrule?: string | null;
  due_date?: string | null;
  warn_before_days?: number[] | null;
  time_of_day?: string;
  timezone?: string | null;
  channel_ladder?: Channel[];
  max_attempts?: number;
  grace_minutes?: number;
  notify_email?: string | null;
}

export interface ReminderUpdate {
  title?: string;
  category?: string;
  notes?: string | null;
  /** What the person is asked to do. Decides the wording and the WhatsApp template. */
  intent?: string | null;
  amount?: string | number | null;
  currency?: string | null;
  /** Why the reminder exists. Optional; a default is used when empty. */
  reason?: string | null;
  /** How to do it. Email and calls only: WhatsApp templates cannot carry it. */
  instructions?: string | null;
  /** The preset the form started from, so its default reason can be used. */
  preset_id?: string | null;
  /** Minutes before the event the reminder goes out (appointments, departures). */
  lead_minutes?: number;
  /** Days after the due date to follow up if it is still not done. */
  follow_up_days?: number[] | null;
  schedule_kind?: ScheduleKind;
  rrule?: string | null;
  due_date?: string | null;
  warn_before_days?: number[] | null;
  time_of_day?: string;
  timezone?: string;
  channel_ladder?: Channel[];
  max_attempts?: number;
  grace_minutes?: number;
  notify_email?: string | null;
  is_paused?: boolean;
}

/**
 * What the server says after a reminder is created or edited.
 *
 * `occurrences_created` is the number worth looking at: a schedule that
 * produced nothing is a setup mistake, and this is where it shows up — at
 * once, rather than on the night nobody is reminded.
 */
export interface ReminderSaved {
  reminder: Reminder;
  /** The rule in plain words, built by the server. */
  schedule: string;
  occurrences_created: number;
  next_due_at: string | null;
  next_due_local: string | null;
  /** Edits only. */
  occurrences_cancelled?: number;
  schedule_changed?: boolean;
}

export type OccurrenceStatus =
  | "scheduled"
  | "claimed"
  | "sent"
  | "done"
  | "snoozed"
  | "missed"
  | "cancelled";

export interface Occurrence {
  id: string;
  reminder_id: string;
  /** The authoritative instant, in UTC. */
  due_at: string;
  /** The same moment as a wall clock where the person is. For display only. */
  local_due_at: string;
  /** Expiry reminders only: days before the due date this warning is for. */
  offset_days: number | null;
  status: OccurrenceStatus;
  attempt_no: number;
  attempts_made: number;
  next_attempt_at: string | null;
  sent_at: string | null;
  answered_at: string | null;
  snoozed_until: string | null;
  answer_channel: string | null;
  outcome_reason: string | null;
}

export interface AnswerResult {
  occurrence_id: string;
  status: string;
  /** False when it was already closed — a second click, which is normal. */
  changed: boolean;
  message: string;
}

export interface AgendaItem {
  occurrence: Occurrence;
  reminder_title: string;
  person_name: string;
  channel_ladder: Channel[];
}

/**
 * Four buckets, decided server-side. "Today" means today where the person
 * being reminded is, not where the server is — a reminder due 23:30 in
 * Chennai is today for Amma whatever date it is in UTC.
 */
export interface Agenda {
  overdue: AgendaItem[];
  today: AgendaItem[];
  this_week: AgendaItem[];
  later: AgendaItem[];
  total: number;
}

export type DeliveryStatus =
  /** The channel took it. For a call that means a human answered. */
  | "sent"
  /** The provider or the network rejected it. `error` says what happened. */
  | "failed"
  /** Never attempted — channel not configured, or no address for it. */
  | "skipped";

/**
 * One attempt on one channel.
 *
 * These fields are exactly what `GET /occurrences/{id}/deliveries` returns,
 * which is less than the table holds: no row id and no occurrence_id, because
 * the log is only ever read as a list belonging to one occurrence. Do not add
 * them back here without the route sending them — a `key={d.id}` over
 * undefined ids silently collapses the list to one row.
 */
export interface Delivery {
  channel: string;
  provider: string | null;
  status: DeliveryStatus;
  recipient: string | null;
  provider_message_id: string | null;
  /** Already a sentence about the phone, not a SIP code. Print it as-is. */
  error: string | null;
  cost: number | null;
  attempt_no: number | null;
  created_at: string;
}


// ---- The reminder catalogue: everything the form builds itself from ----

export interface CatalogueIntent {
  key: string;
  label: string;
  /** Which optional fields this intent uses: amount, reason, instructions, lead_minutes. */
  fields: string[];
  needs_answer: boolean;
  allows_overdue: boolean;
}

export interface ReminderPreset {
  id: string;
  label: string;
  category: string;
  intent: string;
  schedule_kind: "repeating" | "once" | "expiry";
  rrule: string | null;
  warn_before_days: number[];
  follow_up_days: number[];
  lead_minutes: number;
  time_of_day: string;
  keywords: string;
  /** The default reason, used when the owner leaves the reason empty. */
  reason: string | null;
  reason_ta: string | null;
  fields: string[];
  needs_answer: boolean;
  allows_overdue: boolean;
}

export interface ReminderCatalogue {
  intents: CatalogueIntent[];
  categories: string[];
  schedule_kinds: string[];
  presets: ReminderPreset[];
}

// ---- WhatsApp previews and template approvals ----

export interface WhatsAppStagePreview {
  stage: "advance" | "due" | "overdue";
  sends_at_local: string;
  event_date: string | null;
  why_this_reminder: string | null;
  why_source: "user" | "preset" | "intent" | null;
  sendable: boolean;
  /** Why nothing would be sent, when sendable is false. */
  reason: string | null;
  warnings: string[];
  template: string | null;
  language: string | null;
  category: string | null;
  message: string | null;
  buttons: string[];
  params: Record<string, string>;
  /** Our own wording filled in, whether or not Meta approved it yet. */
  prepared: { template: string; language: string; message: string } | null;
}

export interface ApprovalInfo {
  approval_source: "synced" | "assumed";
  checked_with_meta_at: string | null;
  approval_note: string;
  approvals_stale: boolean;
  allow_marketing: boolean;
}

export interface WhatsAppPreview extends ApprovalInfo {
  whatsapp_ready: boolean;
  setup_note: string | null;
  schedule: string;
  nothing_scheduled: boolean;
  stages: WhatsAppStagePreview[];
  note: string;
}

export interface WhatsAppTemplateRow {
  name: string;
  language: string;
  language_name: string;
  intents: string[];
  stages: string[];
  part_of_submission: boolean;
  prepared_body: string | null;
  prepared_buttons: string[];
  policy_problems: string[];
  meta_status: string;
  meta_category: string | null;
  meta_body: string | null;
  meta_rejected_reason: string | null;
  usable: boolean;
  held_back_as_marketing: boolean;
}

export interface TemplateSyncState {
  last_attempt_at: string | null;
  last_success_at: string | null;
  last_error: string | null;
  last_trigger: string | null;
  failures_in_a_row: number;
  sync_every_minutes: number;
  stale_after_hours: number;
}

export interface WhatsAppTemplateStatus extends ApprovalInfo {
  whatsapp_ready: boolean;
  setup_note: string | null;
  business_account_id: string | null;
  sync: TemplateSyncState;
  templates: WhatsAppTemplateRow[];
}
