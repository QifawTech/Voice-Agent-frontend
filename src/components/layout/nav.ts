import {
  LayoutDashboard,
  Building2,
  MessageSquare,
  ShoppingCart,
  Mic,
  Settings,
  BookOpen,
  MonitorSmartphone,
  BellRing,
  Users,
  IndianRupee,
  FileText,
  type LucideIcon,
} from "lucide-react";
import type { AgentType } from "@/types/reminder";

export interface NavLinkDef {
  to: string;
  label: string;
  icon: LucideIcon;
}

export interface NavSection {
  label: string;
  links: NavLinkDef[];
}

/**
 * Single source for navigation. The sidebar renders it and the header derives
 * page titles from it, so a new page can't show up in one and not the other.
 *
 * The sidebar below the agent switcher belongs to the agent you are inside.
 * Switch from a restaurant to a reminders agent and Orders disappears,
 * Reminders appears. That is this function.
 *
 * Why not show both at once: a restaurant dashboard and a reminders dashboard
 * answer different questions for the same person wearing different hats.
 * "Revenue ₹48,320" next to "2 reminders overdue" compares two things that
 * cannot be compared.
 */
export function navFor(
  agentType: AgentType | null,
  slug: string | null,
): NavSection[] {
  // No agent chosen: the account-level view. This is also what a super admin
  // sees, whose job is accounts rather than any one agent.
  if (!agentType || !slug) {
    return [
      {
        label: "Overview",
        links: [
          { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
          { to: "/accounts", label: "Accounts", icon: Building2 },
        ],
      },
      {
        label: "Account",
        links: [{ to: "/settings", label: "Settings", icon: Settings }],
      },
    ];
  }

  const base = `/a/${slug}`;

  if (agentType === "nudge") {
    return [
      {
        label: "Reminders",
        links: [
          { to: `${base}/reminders`, label: "Agenda", icon: BellRing },
          { to: `${base}/people`, label: "People", icon: Users },
        ],
      },
      {
        label: "Account",
        links: [{ to: "/settings", label: "Settings", icon: Settings }],
      },
    ];
  }

  if (agentType === "vasool") {
    return [
      {
        label: "Money",
        links: [
          { to: `${base}/outstanding`, label: "Outstanding", icon: IndianRupee },
          { to: `${base}/invoices`, label: "Invoices", icon: FileText },
          { to: `${base}/customers`, label: "Customers", icon: Users },
        ],
      },
      {
        label: "Account",
        links: [{ to: "/settings", label: "Settings", icon: Settings }],
      },
    ];
  }

  // restaurant only, now that vasool has its own.
  //
  // Every link here stays inside /a/<slug>. A flat /orders would still render
  // the right page, but the URL would carry no slug, so the layout would read
  // "no agent" and the sidebar would snap back to the account-level menu — you
  // would be thrown out of the agent by clicking a tab inside it.
  return [
    {
      label: "Overview",
      links: [{ to: `${base}/dashboard`, label: "Dashboard", icon: LayoutDashboard }],
    },
    {
      label: "Operations",
      links: [
        { to: `${base}/conversations`, label: "Conversations", icon: MessageSquare },
        { to: `${base}/orders`, label: "Orders", icon: ShoppingCart },
        { to: `${base}/voice-test`, label: "Voice test", icon: Mic },
        { to: `${base}/widget`, label: "Widget preview", icon: MonitorSmartphone },
        { to: `${base}/integration-guide`, label: "Integration guide", icon: BookOpen },
      ],
    },
    {
      label: "Account",
      links: [{ to: "/settings", label: "Settings", icon: Settings }],
    },
  ];
}

/**
 * Kept for anything that still wants the account-level list without knowing
 * about agents.
 */
export const NAV_SECTIONS: NavSection[] = navFor(null, null);

export function titleFor(pathname: string): string {
  // Agent-scoped paths first: /a/<slug>/reminders is "Agenda" whatever the
  // slug is, so matching on the literal link would need the slug in hand.
  const scoped = pathname.match(/^\/a\/[^/]+\/(.+)$/);
  if (scoped) {
    const tail = scoped[1];
    if (tail === "reminders") return "Agenda";
    if (tail === "reminders/new") return "New reminder";
    if (tail.startsWith("reminders/")) return "Edit reminder";
    if (tail === "people") return "People";
    if (tail === "outstanding") return "Outstanding";
    if (tail === "invoices") return "Invoices";
    if (tail === "customers") return "Customers";
    if (tail === "dashboard") return "Dashboard";
    if (tail === "conversations") return "Conversations";
    if (tail === "orders") return "Orders";
    if (tail === "voice-test") return "Voice test";
    if (tail === "widget") return "Widget preview";
    if (tail === "integration-guide") return "Integration guide";
  }

  if (pathname === "/agents/new") return "Add an agent";

  for (const section of NAV_SECTIONS) {
    const hit = section.links.find((l) => l.to === pathname);
    if (hit) return hit.label;
  }
  if (pathname.startsWith("/accounts/")) return "Account detail";

  // The flat restaurant pages, which keep their old top-level paths.
  const flat: Record<string, string> = {
    "/conversations": "Conversations",
    "/orders": "Orders",
    "/voice-test": "Voice test",
    "/widget": "Widget preview",
    "/integration-guide": "Integration guide",
    "/settings": "Settings",
  };
  return flat[pathname] ?? "Console";
}
