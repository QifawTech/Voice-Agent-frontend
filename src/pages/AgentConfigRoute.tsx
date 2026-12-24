import { useParams } from "react-router-dom";
import { useAgentStore } from "@/stores/agentStore";
import AgentConfigPage from "@/pages/AgentConfigPage";
import AccountDetailPage from "@/pages/AccountDetailPage";

/**
 * /a/<slug>/config — every agent's own settings page.
 *
 * The problem: a restaurant's settings (its API, voice, tools, widget) used to
 * be reachable only through "Accounts" in the account-level menu, where a
 * reminders user also saw them and could not make sense of them. Nudge and
 * Vasool already had their settings inside the agent. Now the restaurant does
 * too.
 *
 * A restaurant's settings are still stored on the account, not the agent, so
 * this opens the same account page, just from inside the agent. Runs behind
 * AgentTypeGate, so the agent is always loaded by the time this renders.
 */
export default function AgentConfigRoute() {
  const { slug } = useParams<{ slug: string }>();
  const agent = useAgentStore((s) => s.agents.find((a) => a.slug === slug) ?? null);

  if (agent?.type === "restaurant") {
    return <AccountDetailPage accountId={agent.account_id} embedded />;
  }
  return <AgentConfigPage />;
}
