import client from "./client";
import type {
  Campaign,
  CampaignAnalytics,
  CampaignInput,
  CampaignLink,
  ConversationDetail,
  Escalation,
  Lead,
  LeadAnalytics,
  LeadDetail,
  LeadPatch,
  ManualReplyIn,
  ManualReplyResult,
  SalesNote,
  TeamMember,
  ImportResult,
  Knowledge,
  Offer,
  OfferInput,
  Offering,
  OfferingInput,
  SalesMedia,
  SavedMessage,
  SavedMessageInput,
  SalesConfig,
  SalesConversation,
  SalesMessage,
  SalesPreset,
  SalesSettings,
  SimulateResult,
  DataScope,
  SalesOverview,
  Broadcast,
  BroadcastDetail,
  BroadcastInput,
  BroadcastPreview,
  ChatAutomation,
  ConsentView,
  Followup,
  FollowupRule,
  FollowupRuleInput,
  TemplateButtonAction,
  TemplateCatalog,
  TemplatePreview,
  VariableSource,
} from "@/types/sales";

export async function listSalesPresets(): Promise<SalesPreset[]> {
  const { data } = await client.get<SalesPreset[]>("/api/v1/sales/presets");
  return data;
}

export async function getSalesSettings(agentId: string): Promise<SalesSettings> {
  const { data } = await client.get<SalesSettings>(`/api/v1/agents/${agentId}/sales/settings`);
  return data;
}

export async function saveSalesSettings(
  agentId: string,
  config: SalesConfig,
  stageMoves: Record<string, string> = {},
): Promise<SalesSettings> {
  const { data } = await client.put<SalesSettings>(`/api/v1/agents/${agentId}/sales/settings`, {
    config,
    stage_moves: stageMoves,
  });
  return data;
}

export async function applySalesPreset(agentId: string, preset: string): Promise<SalesSettings> {
  const { data } = await client.post<SalesSettings>(
    `/api/v1/agents/${agentId}/sales/settings/apply-preset`,
    { preset },
  );
  return data;
}

export async function listSalesConversations(agentId: string): Promise<SalesConversation[]> {
  const { data } = await client.get<SalesConversation[]>(
    `/api/v1/agents/${agentId}/sales/conversations`,
  );
  return data;
}

export async function listSalesMessages(
  agentId: string,
  conversationId: string,
): Promise<SalesMessage[]> {
  const { data } = await client.get<SalesMessage[]>(
    `/api/v1/agents/${agentId}/sales/conversations/${conversationId}/messages`,
  );
  return data;
}

/** A pretend customer's message, through the real pipeline. Nothing reaches WhatsApp. */
export async function simulateSales(
  agentId: string,
  body: {
    text?: string;
    button_id?: string;
    button_title?: string;
    customer: string;
    customer_name?: string;
    /** Pretend the customer came from a click-to-WhatsApp ad with this id. */
    ad_id?: string;
  },
): Promise<SimulateResult> {
  const { data } = await client.post<SimulateResult>(
    `/api/v1/agents/${agentId}/sales/simulate`,
    body,
  );
  return data;
}

// ---------------------------------------------------------------- phase 2

const base = (agentId: string) => `/api/v1/agents/${agentId}/sales`;

/** List, create, update and delete for one kind of business record. */
function crud<T, In>(path: string) {
  return {
    list: async (agentId: string): Promise<T[]> => (await client.get<T[]>(`${base(agentId)}/${path}`)).data,
    create: async (agentId: string, body: In): Promise<T> =>
      (await client.post<T>(`${base(agentId)}/${path}`, body)).data,
    update: async (agentId: string, id: string, body: Partial<In>): Promise<T> =>
      (await client.patch<T>(`${base(agentId)}/${path}/${id}`, body)).data,
    remove: async (agentId: string, id: string): Promise<void> => {
      await client.delete(`${base(agentId)}/${path}/${id}`);
    },
  };
}

export const offeringsApi = crud<Offering, OfferingInput>("offerings");
export const knowledgeApi = crud<Knowledge, { title: string; body: string; is_active?: boolean }>("knowledge");
export const offersApi = crud<Offer, OfferInput>("offers");
export const savedMessagesApi = crud<SavedMessage, SavedMessageInput>("saved-messages");

export async function importOfferingsCsv(agentId: string, file: File, dryRun: boolean): Promise<ImportResult> {
  const form = new FormData();
  form.append("file", file);
  form.append("dry_run", String(dryRun));
  const { data } = await client.post<ImportResult>(`${base(agentId)}/offerings/import`, form);
  return data;
}

export async function listMedia(agentId: string): Promise<SalesMedia[]> {
  return (await client.get<SalesMedia[]>(`${base(agentId)}/media`)).data;
}

export async function uploadMedia(agentId: string, file: File, offeringId?: string): Promise<SalesMedia> {
  const form = new FormData();
  form.append("file", file);
  if (offeringId) form.append("offering_id", offeringId);
  return (await client.post<SalesMedia>(`${base(agentId)}/media`, form)).data;
}

export async function deleteMedia(agentId: string, id: string): Promise<void> {
  await client.delete(`${base(agentId)}/media/${id}`);
}

/** The file itself, as a local URL the page can show. Needs the login, so not a plain <img src>. */
export async function mediaObjectUrl(agentId: string, id: string): Promise<string> {
  const { data } = await client.get<Blob>(`${base(agentId)}/media/${id}/file`, { responseType: "blob" });
  return URL.createObjectURL(data);
}

/** One problem the server found in a form, as a sentence: which field, and what is wrong with it. */
function formProblem(p: { loc?: unknown[]; msg?: string; type?: string; ctx?: { max_length?: number; min_length?: number } }): string {
  const last = [...(p.loc ?? [])].reverse().find((x) => typeof x === "string" && x !== "body");
  const field = last ? String(last).replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : "This";
  if (p.type === "missing" || (p.type === "string_too_short" && (p.ctx?.min_length ?? 1) <= 1)) return `${field} is needed.`;
  if (p.type === "string_too_long") return `${field} is too long (at most ${p.ctx?.max_length} characters).`;
  const msg = (p.msg ?? "is not valid").replace(/^Value error, /, "");
  // The server's own sentences already say what is wrong; only generic ones need the field's name.
  return p.type === "value_error" ? msg : `${field}: ${msg}`;
}

export function errorText(e: unknown, fallback: string): string {
  const detail = (e as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return formProblem(detail[0]);
  if (detail && typeof detail === "object") {
    const d = detail as { message?: unknown; fields?: Record<string, unknown> };
    if (typeof d.message === "string") return d.message;
    if (d.fields) return Object.entries(d.fields).map(([k, v]) => `${k}: ${String(v)}`).join("; ");
  }
  return fallback;
}

// ---------------------------------------------------------------- phase 3: campaigns

export const campaignsApi = {
  list: async (agentId: string, params: { q?: string; state?: string; include_archived?: boolean } = {}) =>
    (await client.get<Campaign[]>(`${base(agentId)}/campaigns`, { params })).data,
  create: async (agentId: string, body: CampaignInput) =>
    (await client.post<Campaign>(`${base(agentId)}/campaigns`, body)).data,
  update: async (agentId: string, id: string, body: CampaignInput) =>
    (await client.patch<Campaign>(`${base(agentId)}/campaigns/${id}`, body)).data,
  archive: async (agentId: string, id: string) =>
    (await client.post<Campaign>(`${base(agentId)}/campaigns/${id}/archive`)).data,
  restore: async (agentId: string, id: string) =>
    (await client.post<Campaign>(`${base(agentId)}/campaigns/${id}/restore`)).data,
  remove: async (agentId: string, id: string): Promise<void> => {
    await client.delete(`${base(agentId)}/campaigns/${id}`);
  },
  link: async (agentId: string, id: string) =>
    (await client.get<CampaignLink>(`${base(agentId)}/campaigns/${id}/link`)).data,
  analytics: async (agentId: string, params: { since?: string; until?: string; data?: DataScope } = {}) =>
    (await client.get<CampaignAnalytics>(`${base(agentId)}/campaign-analytics`, { params })).data,
};

/** The campaign's QR code as a local URL (it needs the login, so not a plain <img src>). */
export async function campaignQrUrl(agentId: string, id: string, format: "svg" | "png" = "svg"): Promise<string> {
  const { data } = await client.get<Blob>(`${base(agentId)}/campaigns/${id}/qr`, {
    params: { format, scale: format === "png" ? 12 : 8 },
    responseType: "blob",
  });
  return URL.createObjectURL(data);
}

// ---------------------------------------------------------------- phase 4: inbox and leads

export interface InboxFilter {
  q?: string;
  show?: "all" | "unread" | "attention" | "taken_over" | "opted_out" | "test";
  stage?: string;
  campaign_id?: string;
}

export const inboxApi = {
  list: async (agentId: string, params: InboxFilter = {}) =>
    (await client.get<SalesConversation[]>(`${base(agentId)}/inbox`, { params })).data,
  detail: async (agentId: string, id: string) =>
    (await client.get<ConversationDetail>(`${base(agentId)}/inbox/${id}`)).data,
  read: async (agentId: string, id: string) =>
    (await client.post<ConversationDetail>(`${base(agentId)}/inbox/${id}/read`)).data,
  takeOver: async (agentId: string, id: string) =>
    (await client.post<ConversationDetail>(`${base(agentId)}/inbox/${id}/takeover`)).data,
  resume: async (agentId: string, id: string) =>
    (await client.post<ConversationDetail>(`${base(agentId)}/inbox/${id}/resume`)).data,
  reply: async (agentId: string, id: string, body: ManualReplyIn) =>
    (await client.post<ManualReplyResult>(`${base(agentId)}/inbox/${id}/messages`, body)).data,
  note: async (agentId: string, id: string, body: string) =>
    (await client.post<SalesNote>(`${base(agentId)}/inbox/${id}/notes`, { body })).data,
  resolve: async (agentId: string, escalationId: string, note = "") =>
    (await client.post<Escalation>(`${base(agentId)}/escalations/${escalationId}/resolve`, { note })).data,
};

export const leadsApi = {
  list: async (agentId: string, params: { q?: string; stage?: string; kind?: string; campaign_id?: string; assigned?: string; data?: DataScope | "all" } = {}) =>
    (await client.get<Lead[]>(`${base(agentId)}/leads`, { params })).data,
  get: async (agentId: string, id: string) => (await client.get<LeadDetail>(`${base(agentId)}/leads/${id}`)).data,
  create: async (agentId: string, body: { conversation_id: string; title?: string; offering_ids?: string[] }) =>
    (await client.post<LeadDetail>(`${base(agentId)}/leads`, body)).data,
  update: async (agentId: string, id: string, body: LeadPatch) =>
    (await client.patch<LeadDetail>(`${base(agentId)}/leads/${id}`, body)).data,
  move: async (agentId: string, id: string, body: { stage: string; note?: string; won_value?: string }) =>
    (await client.post<LeadDetail>(`${base(agentId)}/leads/${id}/stage`, body)).data,
  team: async (agentId: string) => (await client.get<TeamMember[]>(`${base(agentId)}/team`)).data,
  analytics: async (agentId: string, params: { since?: string; until?: string; data?: DataScope } = {}) =>
    (await client.get<LeadAnalytics>(`${base(agentId)}/lead-analytics`, { params })).data,
  /** Downloads the CSV through the signed-in client and saves it as a file. */
  exportCsv: async (agentId: string, params: { q?: string; stage?: string; kind?: string; data: DataScope }) => {
    const res = await client.get<Blob>(`${base(agentId)}/leads/export.csv`, { params, responseType: "blob" });
    const name = /filename="([^"]+)"/.exec(String(res.headers["content-disposition"] ?? ""))?.[1] ?? "leads.csv";
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  overview: async (agentId: string, params: { since?: string; until?: string; data?: DataScope } = {}) =>
    (await client.get<SalesOverview>(`${base(agentId)}/overview`, { params })).data,
};

/** A fresh id for one press of Send, so a double click or retry is one message. */
export function newClientId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

// ---------------------------------------------------------------- phase 5: templates, consent, follow-ups, broadcasts

export const templatesApi = {
  list: async (agentId: string) => (await client.get<TemplateCatalog>(`${base(agentId)}/templates`)).data,
  /** Reads the business's templates from Meta. Reading only: nothing is sent or changed there. */
  sync: async (agentId: string) =>
    (await client.post<{ templates: number; approved: number; synced_at: string }>(`${base(agentId)}/templates/sync`)).data,
  saveMapping: async (agentId: string, body: {
    name: string; language: string; variables: Record<string, VariableSource>;
    button_actions: Record<string, TemplateButtonAction>; enabled?: boolean;
  }) => (await client.put<{ mapping: { id: string }; usable: boolean }>(`${base(agentId)}/templates/mapping`, body)).data,
  preview: async (agentId: string, templateId: string, conversationId?: string) =>
    (await client.post<TemplatePreview>(`${base(agentId)}/templates/${templateId}/preview`,
      { conversation_id: conversationId ?? null })).data,
  send: async (agentId: string, conversationId: string, templateId: string, clientId: string) =>
    (await client.post<{ message_id: string; took_over: boolean; text: string }>(
      `${base(agentId)}/conversations/${conversationId}/send-template`, { template_id: templateId, client_id: clientId })).data,
};

export const consentApi = {
  get: async (agentId: string, contactId: string) =>
    (await client.get<ConsentView>(`${base(agentId)}/contacts/${contactId}/consent`)).data,
  record: async (agentId: string, contactId: string, body: { action: "grant" | "revoke"; evidence?: string; scope?: string }) =>
    (await client.post<ConsentView>(`${base(agentId)}/contacts/${contactId}/consent`, body)).data,
};

export const followupsApi = {
  rules: async (agentId: string) =>
    (await client.get<{ rules: FollowupRule[]; triggers: { value: string; label: string }[] }>(`${base(agentId)}/followup-rules`)).data,
  createRule: async (agentId: string, body: FollowupRuleInput) =>
    (await client.post<FollowupRule>(`${base(agentId)}/followup-rules`, body)).data,
  updateRule: async (agentId: string, id: string, body: FollowupRuleInput) =>
    (await client.put<FollowupRule>(`${base(agentId)}/followup-rules/${id}`, body)).data,
  deleteRule: async (agentId: string, id: string): Promise<void> => {
    await client.delete(`${base(agentId)}/followup-rules/${id}`);
  },
  list: async (agentId: string, params: { status?: string; rule_id?: string; conversation_id?: string; data?: DataScope | "all" } = {}) =>
    (await client.get<{ followups: Followup[] }>(`${base(agentId)}/followups`, { params })).data.followups,
  cancel: async (agentId: string, id: string) =>
    (await client.post<{ cancelled: number }>(`${base(agentId)}/followups/${id}/cancel`)).data,
};

export const broadcastsApi = {
  list: async (agentId: string) =>
    (await client.get<{ broadcasts: Broadcast[]; note: string }>(`${base(agentId)}/broadcasts`)).data,
  create: async (agentId: string, body: BroadcastInput) =>
    (await client.post<Broadcast>(`${base(agentId)}/broadcasts`, body)).data,
  update: async (agentId: string, id: string, body: BroadcastInput) =>
    (await client.put<Broadcast>(`${base(agentId)}/broadcasts/${id}`, body)).data,
  get: async (agentId: string, id: string) =>
    (await client.get<BroadcastDetail>(`${base(agentId)}/broadcasts/${id}`)).data,
  preview: async (agentId: string, id: string) =>
    (await client.post<BroadcastPreview>(`${base(agentId)}/broadcasts/${id}/preview`)).data,
  /** The owner's explicit go-ahead, for exactly the people and the message they were shown. */
  schedule: async (agentId: string, id: string, body: { confirm: boolean; preview_token: string; expected_recipients: number; send_at?: string | null }) =>
    (await client.post<Broadcast>(`${base(agentId)}/broadcasts/${id}/schedule`, body)).data,
  cancel: async (agentId: string, id: string) =>
    (await client.post<Broadcast>(`${base(agentId)}/broadcasts/${id}/cancel`)).data,
};

export const chatAutomationApi = {
  get: async (agentId: string, conversationId: string) =>
    (await client.get<ChatAutomation>(`${base(agentId)}/conversations/${conversationId}/automation`)).data,
  resumePromotions: async (agentId: string, conversationId: string) =>
    (await client.post(`${base(agentId)}/conversations/${conversationId}/promotions/resume`)).data,
};
