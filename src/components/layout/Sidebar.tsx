import { NavLink } from "react-router-dom";
import { LogOut, X } from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { useAgentStore } from "@/stores/agentStore";
import { cn, initials } from "@/lib/utils";
import { navFor } from "./nav";
import AgentSwitcher from "./AgentSwitcher";

interface Props {
  open: boolean;
  onClose: () => void;
}

/**
 * Labelled navigation at every size. An icon-only rail was tried and dropped:
 * the labels only appeared on hover, which left the menu unreadable at a
 * glance and gave touch users nothing at all.
 */
export default function Sidebar({ open, onClose }: Props) {
  const logout = useAuthStore((s) => s.logout);
  const user = useAuthStore((s) => s.user);
  const agents = useAgentStore((s) => s.agents);
  const currentSlug = useAgentStore((s) => s.currentSlug);

  // The sidebar below the switcher belongs to the agent you are inside: in a
  // restaurant you get Orders, in a reminders agent you get the agenda.
  const currentAgent = agents.find((a) => a.slug === currentSlug) ?? null;
  // "Accounts" opens restaurant settings. Once a restaurant agent exists, its
  // own Agent config page is the way in, so the account-level link would only
  // confuse. Super admins keep it: listing accounts is their job. Older
  // accounts with no restaurant agent keep it too, or their settings would
  // have no way in at all.
  const showAccounts =
    user?.role === "super_admin" || !agents.some((a) => a.type === "restaurant");
  const sections = navFor(currentAgent?.type ?? null, currentAgent?.slug ?? null, {
    showAccounts,
  });

  return (
    <aside
      aria-label="Main navigation"
      className={cn(
        "fixed inset-y-0 left-0 z-50 flex w-60 shrink-0 flex-col border-r border-border bg-bg-card",
        "transition-transform duration-300 ease-out lg:static lg:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full",
      )}
    >
      {/* Brand */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-3 px-4">
        <div className="flex items-center gap-2.5">
          {/* Brand mark: an ink disc with a saffron voice dot. */}
          <div aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-accent">
            <span className="h-3 w-3 rounded-full bg-voice" />
          </div>
          <span className="font-display text-base font-bold tracking-tight text-text">
            Voice Agent
          </span>
        </div>
        <button
          onClick={onClose}
          aria-label="Close navigation"
          className="-mr-2 flex h-11 w-11 items-center justify-center rounded-ctl text-text-dim transition-colors hover:bg-bg-hover hover:text-text lg:hidden"
        >
          <X size={18} />
        </button>
      </div>

      {/* Which agent you are in. Absent until the account has one. */}
      <AgentSwitcher />

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 pb-2 pt-1">
        {sections.map((section) => (
          <div key={section.label} className="mb-5">
            <p className="px-3 pb-1.5 text-xs font-medium text-text-dim">{section.label}</p>
            <div className="space-y-0.5">
              {section.links.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={onClose}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-3 rounded-ctl px-3 py-2 text-sm font-medium transition-colors duration-150",
                      isActive
                        ? "bg-accent text-band-text"
                        : "text-text-muted hover:bg-bg-hover hover:text-text",
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon size={17} className="shrink-0" strokeWidth={2} />
                      {label}
                      {/* Saffron marker: the one bit of colour in the menu. */}
                      {isActive && <span aria-hidden className="ml-auto h-1.5 w-1.5 rounded-full bg-band-live" />}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Account */}
      <div className="border-t border-border p-3">
        <div className="flex items-center gap-3 px-1 py-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-bg-subtle text-xs font-semibold text-text-muted">
            {initials(user?.full_name)}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-medium text-text">{user?.full_name ?? "—"}</p>
            <p className="truncate text-xs text-text-dim">{user?.email}</p>
          </div>
          <button
            onClick={logout}
            aria-label="Log out"
            title="Log out"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-ctl text-text-dim transition-colors hover:bg-danger/10 hover:text-danger"
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </aside>
  );
}
