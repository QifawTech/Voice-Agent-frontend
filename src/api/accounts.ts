import client from "./client";
import type {
  Account,
  AccountCreate,
  AccountUpdate,
  AccountListResponse,
  SubTenant,
  SubTenantUpdate,
  SubTenantListResponse,
  SubTenantSyncResponse,
} from "@/types/account";

export async function listAccounts(page = 1, pageSize = 20): Promise<AccountListResponse> {
  const { data } = await client.get<AccountListResponse>("/api/v1/accounts", {
    params: { page, page_size: pageSize },
  });
  return data;
}

export async function getAccount(id: string): Promise<Account> {
  const { data } = await client.get<Account>(`/api/v1/accounts/${id}`);
  return data;
}

export async function createAccount(payload: AccountCreate): Promise<Account> {
  const { data } = await client.post<Account>("/api/v1/accounts", payload);
  return data;
}

export async function updateAccount(id: string, payload: AccountUpdate): Promise<Account> {
  const { data } = await client.put<Account>(`/api/v1/accounts/${id}`, payload);
  return data;
}

export async function regenerateKey(id: string): Promise<Account> {
  const { data } = await client.post<Account>(`/api/v1/accounts/${id}/regenerate-key`);
  return data;
}

export async function testConnection(id: string): Promise<{ success: boolean; response_time_ms?: number; error?: string }> {
  const { data } = await client.post(`/api/v1/accounts/${id}/test-connection`);
  return data;
}

export async function getEmbedCode(id: string): Promise<{ embed_code: string; api_key: string }> {
  const { data } = await client.get(`/api/v1/accounts/${id}/embed-code`);
  return data;
}


// ---------------------------------------------------------------------------
// Sub-tenants
//
// There is no create or delete: the customer's API owns the list. A sub-tenant
// appears by being returned from their listing endpoint, and disappears by
// being dropped from it (which deactivates our row, preserving call history).
// ---------------------------------------------------------------------------

/** Pull the sub-tenant list from the customer's API and reconcile it. */
export async function syncSubTenants(accountId: string): Promise<SubTenantSyncResponse> {
  const { data } = await client.post<SubTenantSyncResponse>(
    `/api/v1/accounts/${accountId}/sub-tenants/sync`,
  );
  return data;
}

/** Call their listing endpoint and report what came back. Writes nothing. */
export async function testListingEndpoint(accountId: string): Promise<SubTenantSyncResponse> {
  const { data } = await client.post<SubTenantSyncResponse>(
    `/api/v1/accounts/${accountId}/sub-tenants/test-endpoint`,
  );
  return data;
}

export async function listSubTenants(
  accountId: string,
  includeInactive = true,
): Promise<SubTenantListResponse> {
  const { data } = await client.get<SubTenantListResponse>(
    `/api/v1/accounts/${accountId}/sub-tenants`,
    { params: { include_inactive: includeInactive } },
  );
  return data;
}

/** Update display overrides. name and slug cannot be changed here. */
export async function updateSubTenantOverrides(
  accountId: string,
  subTenantId: string,
  payload: SubTenantUpdate,
): Promise<SubTenant> {
  const { data } = await client.put<SubTenant>(
    `/api/v1/accounts/${accountId}/sub-tenants/${subTenantId}`,
    payload,
  );
  return data;
}

export async function getSubTenantEmbedCode(
  accountId: string,
  subTenantId: string,
): Promise<{ embed_code: string; api_key: string; sub_tenant_slug: string }> {
  const { data } = await client.get(
    `/api/v1/accounts/${accountId}/sub-tenants/${subTenantId}/embed-code`,
  );
  return data;
}
