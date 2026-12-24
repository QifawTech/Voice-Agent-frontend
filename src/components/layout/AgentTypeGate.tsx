import type { ReactNode } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { Ghost } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import Button from "@/components/shared/Button";
import { useAgentStore } from "@/stores/agentStore";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import { homeFor } from "@/components/layout/nav";
import type { AgentType } from "@/types/reminder";

interface Props {
  allow: AgentType[];
  children: ReactNode;
}

/**
 * Keeps each agent's pages inside that agent.
 *
 * The problem: every page was mounted under every agent. The sidebar only
 * linked the right ones, but typing /a/my-reminders/dashboard showed
 * restaurant calls and revenue inside a reminders agent, and
 * /a/my-restaurant/config offered reminder settings to a restaurant that
 * sends no reminders. A page that opens is a page someone will trust.
 *
 * So a page for the wrong kind of agent sends you to that agent's own home
 * page instead.
 *
 * An agent that does not exist — usually one that was deleted, opened from an
 * old bookmark — gets one clear page saying so. Left to the pages themselves,
 * the Agenda showed "No reminders yet", which reads as "this agent is fine
 * and empty" rather than "this agent is gone".
 */
export default function AgentTypeGate({ allow, children }: Props) {
  const { slug } = useParams<{ slug: string }>();
  const loaded = useAgentStore((s) => s.loaded);
  const agent = useAgentStore((s) => s.agents.find((a) => a.slug === slug) ?? null);

  if (!loaded) return <LoadingSpinner />;
  if (!agent) {
    return (
      <EmptyState
        icon={<Ghost size={22} />}
        title="This agent no longer exists"
        description="It may have been deleted. Nothing is sent from a deleted agent, and its history is kept."
        action={
          <Link to="/dashboard">
            <Button variant="primary">Go to the dashboard</Button>
          </Link>
        }
      />
    );
  }
  if (!allow.includes(agent.type)) {
    return <Navigate to={homeFor(agent.type, agent.slug)} replace />;
  }
  return <>{children}</>;
}
