import client from "./client";
import type {
  Campaign,
  CampaignAnalytics,
  CampaignInput,
  CampaignLink,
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
} from "@/types/sales";

export async function listSalesPresets(): Promise<SalesPreset[]> {
  const { data } = await client.get<SalesPreset[]>("/api/v1/sales/presets");
  return data;
}

export async function getSalesSettings(agentId: string): Promise<SalesSettings> {
  const { data } = await client.get<SalesSettings>(`/api/v1/agents/${agentId}/sales/settings`);
  return data;
}

export async function saveSalesSettings(agentId: string, config: SalesConfig): Promise<SalesSettings> {
  const { data } = await client.put<SalesSettings>(`/api/v1/agents/${agentId}/sales/settings`, {
    config,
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

export function errorText(e: unknown, fallback: string): string {
  const detail = (e as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg);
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
  analytics: async (agentId: string, params: { since?: string; until?: string } = {}) =>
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
