import client from "./client";

/**
 * The AI instruction builder: one call is one turn of a short interview about
 * how a reminder agent's calls should sound. The conversation lives in the
 * dashboard and is sent whole each time; the server stores nothing and saves
 * nothing. See app/services/instruction_builder.py on the backend.
 */

export interface BuilderMessage {
  role: "user" | "assistant";
  content: string;
}

export interface BuilderProposal {
  tone?: "warm" | "formal" | "gentle";
  caller?: string;
  facts?: string;
  openings?: Record<string, string>;
}

export interface BuilderTurn {
  reply: string;
  proposal: BuilderProposal | null;
}

export async function builderTurn(
  agentId: string,
  history: BuilderMessage[],
  proposal: BuilderProposal | null,
): Promise<BuilderTurn> {
  const { data } = await client.post<BuilderTurn>(
    `/api/v1/agents/${agentId}/instruction-builder`,
    { history, proposal },
  );
  return data;
}
