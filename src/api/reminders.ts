import client from "./client";
import type {
  Agenda,
  Agent,
  AgentCreate,
  AgentUpdate,
  AnswerResult,
  Delivery,
  Person,
  PersonCreate,
  PersonUpdate,
  Reminder,
  ReminderCreate,
  ReminderSaved,
  ReminderUpdate,
  ReminderCatalogue,
  WhatsAppPreview,
  WhatsAppTemplateStatus,
} from "@/types/reminder";

// ---- Agents ----

export async function listAgents(): Promise<Agent[]> {
  const { data } = await client.get<Agent[]>("/api/v1/agents");
  return data;
}

export async function createAgent(payload: AgentCreate): Promise<Agent> {
  const { data } = await client.post<Agent>("/api/v1/agents", payload);
  return data;
}

export async function updateAgent(
  agentId: string,
  payload: AgentUpdate,
): Promise<Agent> {
  const { data } = await client.patch<Agent>(`/api/v1/agents/${agentId}`, payload);
  return data;
}

export interface AgentDeleted {
  id: string;
  name: string;
  /** Reminders and payment chases that were waiting and now will not go out. */
  cancelled: number;
}

export async function deleteAgent(agentId: string): Promise<AgentDeleted> {
  const { data } = await client.delete<AgentDeleted>(`/api/v1/agents/${agentId}`);
  return data;
}

// ---- People ----

export async function listPeople(agentId: string): Promise<Person[]> {
  const { data } = await client.get<Person[]>(`/api/v1/agents/${agentId}/people`);
  return data;
}

export async function createPerson(
  agentId: string,
  payload: PersonCreate,
): Promise<Person> {
  const { data } = await client.post<Person>(
    `/api/v1/agents/${agentId}/people`,
    payload,
  );
  return data;
}

export async function updatePerson(
  agentId: string,
  personId: string,
  payload: PersonUpdate,
): Promise<Person> {
  const { data } = await client.patch<Person>(
    `/api/v1/agents/${agentId}/people/${personId}`,
    payload,
  );
  return data;
}

// ---- Reminders ----

export async function listReminders(agentId: string): Promise<Reminder[]> {
  const { data } = await client.get<Reminder[]>(
    `/api/v1/agents/${agentId}/reminders`,
  );
  return data;
}

export async function createReminder(
  agentId: string,
  payload: ReminderCreate,
): Promise<ReminderSaved> {
  const { data } = await client.post<ReminderSaved>(
    `/api/v1/agents/${agentId}/reminders`,
    payload,
  );
  return data;
}

export async function updateReminder(
  agentId: string,
  reminderId: string,
  payload: ReminderUpdate,
): Promise<ReminderSaved> {
  const { data } = await client.patch<ReminderSaved>(
    `/api/v1/agents/${agentId}/reminders/${reminderId}`,
    payload,
  );
  return data;
}

export async function deleteReminder(
  agentId: string,
  reminderId: string,
): Promise<{ deleted: boolean; occurrences_cancelled: number }> {
  const { data } = await client.delete(
    `/api/v1/agents/${agentId}/reminders/${reminderId}`,
  );
  return data;
}

/**
 * The test button. Nobody trusts a reminder system until they have seen one
 * arrive once, so this writes a single occurrence due now and lets the normal
 * sending path handle it.
 */
export async function sendNow(
  agentId: string,
  reminderId: string,
): Promise<{ occurrence_id: string; message: string }> {
  const { data } = await client.post(
    `/api/v1/agents/${agentId}/reminders/${reminderId}/send-now`,
  );
  return data;
}

// ---- Agenda and answers ----

export async function getAgenda(
  agentId: string,
  days = 30,
  includeClosed = false,
): Promise<Agenda> {
  const { data } = await client.get<Agenda>(
    `/api/v1/agents/${agentId}/agenda`,
    { params: { days, include_closed: includeClosed } },
  );
  return data;
}

export async function markDone(occurrenceId: string): Promise<AnswerResult> {
  const { data } = await client.post<AnswerResult>(
    `/api/v1/occurrences/${occurrenceId}/done`,
  );
  return data;
}

export async function snooze(
  occurrenceId: string,
  minutes = 60,
): Promise<AnswerResult> {
  const { data } = await client.post<AnswerResult>(
    `/api/v1/occurrences/${occurrenceId}/snooze`,
    { minutes },
  );
  return data;
}

/**
 * Why a reminder is marked missed. The delivery log is the honest answer:
 * which channels were tried, what each one said, and what it cost.
 */
export async function getDeliveries(occurrenceId: string): Promise<Delivery[]> {
  const { data } = await client.get<Delivery[]>(
    `/api/v1/occurrences/${occurrenceId}/deliveries`,
  );
  return data;
}

// ---- Tests from Agent config ----

export interface TestCallStart {
  token: string;
  room: string;
  livekit_url: string;
  language: string;
  opening: string;
}

/**
 * Starts a reminder call that rings in the browser instead of a phone.
 * Nothing is recorded: answering "done" does not close the real reminder.
 */
export async function startTestCall(agentId: string, reminderId: string): Promise<TestCallStart> {
  const { data } = await client.post<TestCallStart>(`/api/v1/agents/${agentId}/test-call`, {
    reminder_id: reminderId,
  });
  return data;
}

export interface TestSendResult {
  status: "sent" | "failed" | "skipped";
  channel: string;
  recipient: string | null;
  detail: string | null;
}

/** Sends one reminder through one channel, now. Nothing is recorded. */
export async function sendTestReminder(
  agentId: string,
  reminderId: string,
  channel: "call" | "whatsapp" | "email",
): Promise<TestSendResult> {
  const { data } = await client.post<TestSendResult>(`/api/v1/agents/${agentId}/test-send`, {
    reminder_id: reminderId,
    channel,
  });
  return data;
}


// ---- Catalogue, live WhatsApp previews and template approvals ----

/** Intents, their fields, and the 190 presets. Served by the backend, not copied here. */
export async function getReminderCatalogue(): Promise<ReminderCatalogue> {
  const { data } = await client.get<ReminderCatalogue>("/api/v1/reminder-catalogue");
  return data;
}

/**
 * What WhatsApp would send for a reminder that is not saved yet. Uses the same
 * resolver as real delivery, so what the owner sees is what goes out. Saves
 * and sends nothing.
 */
export async function previewWhatsAppDraft(
  agentId: string,
  draft: ReminderCreate & { language?: string | null },
  signal?: AbortSignal,
): Promise<WhatsAppPreview> {
  const { data } = await client.post<WhatsAppPreview>(
    `/api/v1/agents/${agentId}/reminders/whatsapp-preview`,
    draft,
    { signal },
  );
  return data;
}

export async function getWhatsAppTemplates(agentId: string): Promise<WhatsAppTemplateStatus> {
  const { data } = await client.get<WhatsAppTemplateStatus>(
    `/api/v1/agents/${agentId}/whatsapp-templates`,
  );
  return data;
}

/** Re-read approvals from Meta now. Read-only at Meta. A failure keeps the last good statuses. */
export async function syncWhatsAppTemplates(agentId: string): Promise<{
  templates: number;
  approved: number;
  checked_with_meta_at: string;
}> {
  const { data } = await client.post(`/api/v1/agents/${agentId}/whatsapp-templates/sync`);
  return data;
}

export async function setAllowMarketingTemplates(
  agentId: string,
  allow: boolean,
): Promise<{ allow_marketing: boolean }> {
  const { data } = await client.put(`/api/v1/agents/${agentId}/whatsapp-templates/settings`, {
    allow_marketing: allow,
  });
  return data;
}
