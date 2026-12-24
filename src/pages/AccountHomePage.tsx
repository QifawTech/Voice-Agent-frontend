import { Link } from "react-router-dom";
import { ArrowRight, Bot, PhoneIncoming, PhoneOutgoing, Plus } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Button from "@/components/shared/Button";
import Badge from "@/components/shared/Badge";
import EmptyState from "@/components/shared/EmptyState";
import { Card } from "@/components/shared/Card";
import { useAgentStore } from "@/stores/agentStore";
import { homeFor } from "@/components/layout/nav";
import { AGENT_TYPE_INFO } from "@/lib/agentTypes";
import type { Agent } from "@/types/reminder";

/**
 * The account's home: what you see before choosing an agent.
 *
 * The problem: this page used to be the restaurant dashboard, because every
 * account used to be a restaurant. Someone with only a reminders agent logged
 * in to "Orders placed: 0" and "Revenue ₹0" — numbers about a job they never
 * set up.
 *
 * With no agent chosen you are looking at the account, not at any one job, so
 * this page answers "what do I have?" and sends you into the agent you pick.
 * Each agent's own numbers stay on that agent's own dashboard.
 */

// Shared with the agent switcher, so both describe an agent in the same words.
const TYPE_INFO = AGENT_TYPE_INFO;

function AgentCard({ agent }: { agent: Agent }) {
  const info = TYPE_INFO[agent.type];
  const Direction = info.incoming ? PhoneIncoming : PhoneOutgoing;

  return (
    <Link to={homeFor(agent.type, agent.slug)} className="group block">
      <Card interactive className="h-full p-5">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-text-dim">
          <Direction size={14} strokeWidth={2} />
          {info.incoming ? "Incoming" : "Outgoing"} · {info.title}
        </div>

        <div className="mt-3 flex items-center gap-2">
          <p className="truncate text-[15px] font-semibold text-text">{agent.name}</p>
          {!agent.is_active && <Badge tone="neutral">Paused</Badge>}
        </div>
        <p className="mt-1 text-sm text-text-muted">{info.does}</p>

        <p className="mt-4 flex items-center gap-1 text-sm font-medium text-accent">
          Open
          <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
        </p>
      </Card>
    </Link>
  );
}

export default function AccountHomePage({ accountName }: { accountName?: string }) {
  const agents = useAgentStore((s) => s.agents);

  const addButton = (
    <Link to="/agents/new">
      <Button variant="primary" icon={<Plus size={15} />}>
        Add an agent
      </Button>
    </Link>
  );

  if (agents.length === 0) {
    return (
      <div className="animate-fade-up space-y-6">
        <PageHeader title={accountName ?? "Dashboard"} />
        <EmptyState
          icon={<Bot size={22} />}
          title="No agents yet"
          description="An agent is one job your voice assistant does: answer your restaurant's phone, remind you about bills, or chase unpaid invoices."
          action={addButton}
        />
      </div>
    );
  }

  return (
    <div className="animate-fade-up space-y-6">
      <PageHeader
        title={accountName ?? "Your agents"}
        subtitle={`${agents.length} ${agents.length === 1 ? "agent" : "agents"}. Open one to see its work.`}
        actions={addButton}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {agents.map((agent) => (
          <AgentCard key={agent.id} agent={agent} />
        ))}
      </div>
    </div>
  );
}
