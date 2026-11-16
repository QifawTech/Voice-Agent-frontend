import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, Plus, PhoneIncoming, PhoneOutgoing } from "lucide-react";
import { useAgentStore } from "@/stores/agentStore";
import { cn } from "@/lib/utils";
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

function homeFor(agent: Agent): string {
  return agent.type === "nudge"
    ? `/a/${agent.slug}/reminders`
    : `/a/${agent.slug}/dashboard`;
}

function DirectionIcon({ type }: { type: Agent["type"] }) {
  // The one idea the whole model rests on: a restaurant agent waits for a
  // call, a reminder agent makes one.
  return type === "restaurant" ? (
    <PhoneIncoming size={14} className="shrink-0 text-text-dim" strokeWidth={2} />
  ) : (
    <PhoneOutgoing size={14} className="shrink-0 text-text-dim" strokeWidth={2} />
  );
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
        {current && <DirectionIcon type={current.type} />}
        <span className="min-w-0 flex-1 truncate">
          {current?.name ?? "Choose an agent"}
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
          className="absolute left-3 right-3 z-50 mt-1 overflow-hidden rounded-ctl border border-border bg-bg-card shadow-lg"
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
                  "flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors",
                  isCurrent
                    ? "bg-accent/10 text-accent"
                    : "text-text-muted hover:bg-bg-hover hover:text-text",
                )}
              >
                <DirectionIcon type={agent.type} />
                <span className="min-w-0 flex-1 truncate">{agent.name}</span>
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
