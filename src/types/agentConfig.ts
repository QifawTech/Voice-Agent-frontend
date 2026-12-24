export type ConfigChannel = "whatsapp" | "email" | "call";

/**
 * What a reminder on this agent uses right now:
 *   own       the agent's own details
 *   platform  the platform's shared details
 *   off       nothing; reminders skip this channel
 *   broken    own details saved, but the server can no longer read the secret
 */
export type ChannelStatus = "own" | "platform" | "off" | "broken";

export interface ChannelSettings {
  channel: ConfigChannel;
  is_enabled: boolean;
  /** Plain values only. Passwords and tokens never come back from the server. */
  values: Record<string, string | number | boolean | null>;
  /** Whether each secret is saved. Never the secret itself. */
  secrets_saved: Record<string, boolean>;
  status: ChannelStatus;
  note: string | null;
  platform_available: boolean;
  updated_at: string | null;
}

export interface AgentConfig {
  channels: ChannelSettings[];
  whatsapp_webhook_url: string;
}

export interface ChannelSettingsUpdate {
  is_enabled: boolean;
  values: Record<string, string | number | boolean | null>;
}

export interface ChannelTestResult {
  ok: boolean;
  message: string;
  source: string | null;
}
