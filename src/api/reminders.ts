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
