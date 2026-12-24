import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, Plus } from "lucide-react";
import { useAgentStore } from "@/stores/agentStore";
import { homeFor as agentHome } from "@/components/layout/nav";
import { cn } from "@/lib/utils";
import { AGENT_TYPE_INFO, AgentTypeIcon } from "@/lib/agentTypes";
import type { Agent } from "@/types/reminder";

/**
 * Switching between the jobs one account owns.
 *
 * Cross-agent urgency lives here rather than in any dashboard body: if the
 * reminders agent has something overdue while you are looking at the
 * restaurant, the only honest place to say so is the control that takes you
 * there. A red dot on the switcher, not a number dropped into a page about
 * something else.
 */

// One rule for where an agent opens, shared with the page gate. This used to
// send payment-reminder agents to the restaurant dashboard.
function homeFor(agent: Agent): string {
  return agentHome(agent.type, agent.slug);
}

interface Props {
  /** Agent ids with something overdue, so the dot means something. */
  needsAttention?: Set<string>;
}

export default function AgentSwitcher({ needsAttention }: Props) {
  const navigate = useNavigate();
  const agents = useAgentStore((s) => s.agents);
  const currentSlug = useAgentStore((s) => s.currentSlug);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  const current = agents.find((a) => a.slug === currentSlug) ?? null;
  const others = agents.filter((a) => a.slug !== currentSlug);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  // With no agents yet there is nothing to switch between — but this is also
  // the only place in the sidebar that leads to the switchboard, so hiding it
  // leaves a new account with no way to create their first agent at all. It
  // becomes a plain "Add an agent" button instead.
  if (agents.length === 0) {
    return (
      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={() => navigate("/agents/new")}
          className={cn(
            "flex w-full items-center gap-2 rounded-ctl border border-dashed border-border px-3 py-2",
            "text-left text-sm font-medium text-text-muted transition-colors",
            "hover:border-accent hover:bg-bg-hover hover:text-text",
          )}
        >
          <Plus size={15} className="shrink-0" strokeWidth={2} />
          Add an agent
        </button>
      </div>
    );
  }

  const elsewhereNeedsAttention = others.some((a) => needsAttention?.has(a.id));

  return (
    <div ref={boxRef} className="relative px-3 pb-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(
          "flex w-full items-center gap-2 rounded-ctl border border-border px-3 py-2",
          "text-left text-sm font-medium text-text transition-colors hover:bg-bg-hover",
        )}
      >
        {current && <AgentTypeIcon type={current.type} />}
        <span className="min-w-0 flex-1">
          <span className="block truncate">{current?.name ?? "Choose an agent"}</span>
          {current && (
            <span className="block truncate text-xs font-normal text-text-dim">
              {AGENT_TYPE_INFO[current.type].title}
            </span>
          )}
        </span>
        {elsewhereNeedsAttention && (
          <span
            aria-label="Another agent needs attention"
            title="Another agent needs attention"
            className="h-2 w-2 shrink-0 rounded-full bg-danger"
          />
        )}
        <ChevronDown
          size={15}
          className={cn(
            "shrink-0 text-text-dim transition-transform duration-150",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-3 z-50 mt-1 w-80 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-ctl border border-border bg-bg-card shadow-lg"
        >
          {agents.map((agent) => {
            const isCurrent = agent.slug === currentSlug;
            const overdue = needsAttention?.has(agent.id);
            return (
              <button
                key={agent.id}
                role="menuitem"
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate(homeFor(agent));
                }}
                className={cn(
                  "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors",
                  isCurrent
                    ? "bg-accent/10 text-accent"
                    : "text-text-muted hover:bg-bg-hover hover:text-text",
                )}
              >
                <AgentTypeIcon type={agent.type} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{agent.name}</span>
                  {/* What it does, so "tution fees" and "personal assistant"
                      can be told apart without opening each one. */}
                  <span className="block text-xs leading-snug text-text-dim">
                    {AGENT_TYPE_INFO[agent.type].title} · {AGENT_TYPE_INFO[agent.type].does}
                  </span>
                </span>
                {overdue && !isCurrent && (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-danger" />
                )}
              </button>
            );
          })}

          <button
            role="menuitem"
            type="button"
            onClick={() => {
              setOpen(false);
              navigate("/agents/new");
            }}
            className="flex w-full items-center gap-2 border-t border-border px-3 py-2 text-left text-sm text-text-muted transition-colors hover:bg-bg-hover hover:text-text"
          >
            <Plus size={14} className="shrink-0" strokeWidth={2} />
            New agent
          </button>
        </div>
      )}
    </div>
  );
}
