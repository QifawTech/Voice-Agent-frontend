import client from "./client";
import type {
  Tool,
  ToolCreate,
  ToolListResponse,
  ToolPresetListResponse,
  ToolTestRequest,
  ToolTestResponse,
  ToolUpdate,
} from "@/types/tool";

// ---------------------------------------------------------------------------
// Tools
//
// The function tools an account's voice agent can call. Unlike sub-tenants,
// these are ours to create and delete: the account authors them here, and the
// agent picks up a change on its next call.
// ---------------------------------------------------------------------------

export async function listTools(accountId: string): Promise<ToolListResponse> {
  const { data } = await client.get<ToolListResponse>(
    `/api/v1/accounts/${accountId}/tools`,
  );
  return data;
}

export async function createTool(
  accountId: string,
  payload: ToolCreate,
): Promise<Tool> {
  const { data } = await client.post<Tool>(
    `/api/v1/accounts/${accountId}/tools`,
    payload,
  );
  return data;
}

/** Partial update — only the fields present in `payload` change. */
export async function updateTool(
  accountId: string,
  toolId: string,
  payload: ToolUpdate,
): Promise<Tool> {
  const { data } = await client.put<Tool>(
    `/api/v1/accounts/${accountId}/tools/${toolId}`,
    payload,
  );
  return data;
}

export async function deleteTool(
  accountId: string,
  toolId: string,
): Promise<void> {
  await client.delete(`/api/v1/accounts/${accountId}/tools/${toolId}`);
}

/** Discard edits to a built-in tool and restore its shipped definition. */
export async function resetTool(
  accountId: string,
  toolId: string,
): Promise<Tool> {
  const { data } = await client.post<Tool>(
    `/api/v1/accounts/${accountId}/tools/${toolId}/reset`,
  );
  return data;
}

// ---- Presets ----

/** The standard restaurant tools, and which this account already has. */
export async function listToolPresets(
  accountId: string,
): Promise<ToolPresetListResponse> {
  const { data } = await client.get<ToolPresetListResponse>(
    `/api/v1/accounts/${accountId}/tools/presets`,
  );
  return data;
}

/**
 * Install presets. Omit `names` to install every missing one.
 * Already-installed tools are left untouched — this never overwrites an edit.
 */
export async function installToolPresets(
  accountId: string,
  names?: string[],
): Promise<ToolListResponse> {
  const { data } = await client.post<ToolListResponse>(
    `/api/v1/accounts/${accountId}/tools/install-presets`,
    { names: names ?? null },
  );
  return data;
}

// ---- Test ----

/**
 * Run a tool against the account's real API, as the agent would.
 *
 * This is a live call, not a dry run: testing create_order places an order.
 */
export async function testTool(
  accountId: string,
  toolId: string,
  payload: ToolTestRequest,
): Promise<ToolTestResponse> {
  const { data } = await client.post<ToolTestResponse>(
    `/api/v1/accounts/${accountId}/tools/${toolId}/test`,
    payload,
  );
  return data;
}
