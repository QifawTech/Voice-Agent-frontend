import client from "./client";
import type {
  AgentConfig,
  ChannelSettings,
  ChannelSettingsUpdate,
  ChannelTestResult,
  ConfigChannel,
} from "@/types/agentConfig";

const base = (agentId: string) => `/api/v1/agents/${agentId}/channel-settings`;

export async function getAgentConfig(agentId: string): Promise<AgentConfig> {
  const { data } = await client.get<AgentConfig>(base(agentId));
  return data;
}

export async function saveChannelSettings(
  agentId: string,
  channel: ConfigChannel,
  payload: ChannelSettingsUpdate,
): Promise<ChannelSettings> {
  const { data } = await client.put<ChannelSettings>(
    `${base(agentId)}/${channel}`,
    payload,
  );
  return data;
}

export async function forgetChannelSettings(
  agentId: string,
  channel: ConfigChannel,
): Promise<ChannelSettings> {
  const { data } = await client.delete<ChannelSettings>(`${base(agentId)}/${channel}`);
  return data;
}

export async function testChannelSettings(
  agentId: string,
  channel: ConfigChannel,
  to?: string,
): Promise<ChannelTestResult> {
  const { data } = await client.post<ChannelTestResult>(
    `${base(agentId)}/${channel}/test`,
    { to: to ?? null },
  );
  return data;
}
