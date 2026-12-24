import {
  Clock,
  Send,
  Package,
  MessageSquareText,
  LayoutDashboard,
  Building2,
  MessageSquare,
  ShoppingCart,
  Mic,
  Settings,
  BookOpen,
  MonitorSmartphone,
  BellRing,
  ListChecks,
  Users,
  IndianRupee,
  FileText,
  SlidersHorizontal,
  Radio,
  MessageCircle,
  FlaskConical,
  Store,
  Megaphone,
  Target,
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
  { showAccounts = true }: { showAccounts?: boolean } = {},
): NavSection[] {
  // No agent chosen: the account-level view. This is also what a super admin
  // sees, whose job is accounts rather than any one agent.
  //
  // `showAccounts` is decided by the sidebar, which knows the user's role and
  // agents. It defaults to true so NAV_SECTIONS below still holds every page
  // for titleFor.
  if (!agentType || !slug) {
    return [
      {
        label: "Overview",
        links: [
          { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
          ...(showAccounts
            ? [{ to: "/accounts", label: "Accounts", icon: Building2 }]
            : []),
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
          { to: `${base}/my-reminders`, label: "My reminders", icon: ListChecks },
          { to: `${base}/people`, label: "People", icon: Users },
          { to: `${base}/config`, label: "Agent config", icon: SlidersHorizontal },
          { to: `${base}/channels`, label: "Channel config", icon: Radio },
        ],
      },
      {
        label: "Account",
        links: [{ to: "/settings", label: "Settings", icon: Settings }],
      },
    ];
  }

  if (agentType === "sales") {
    return [
      {
        label: "Sales",
        links: [
          { to: `${base}/sales-overview`, label: "Overview", icon: LayoutDashboard },
          { to: `${base}/sales-chats`, label: "Conversations", icon: MessageCircle },
          { to: `${base}/sales-leads`, label: "Leads", icon: Target },
          { to: `${base}/sales-test`, label: "Test chat", icon: FlaskConical },
          { to: `${base}/sales-messages`, label: "Messages", icon: MessageSquareText },
          { to: `${base}/sales-followups`, label: "Follow-ups", icon: Clock },
          { to: `${base}/sales-broadcasts`, label: "Broadcasts", icon: Send },
          { to: `${base}/sales-catalog`, label: "Catalogue", icon: Package },
          { to: `${base}/sales-campaigns`, label: "Campaigns", icon: Megaphone },
          { to: `${base}/sales-settings`, label: "Sales settings", icon: Store },
          { to: `${base}/channels`, label: "Channel config", icon: Radio },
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
          { to: `${base}/config`, label: "Agent config", icon: SlidersHorizontal },
          { to: `${base}/channels`, label: "Channel config", icon: Radio },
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
        { to: `${base}/config`, label: "Agent config", icon: SlidersHorizontal },
      ],
    },
    {
      label: "Account",
      links: [{ to: "/settings", label: "Settings", icon: Settings }],
    },
  ];
}

/**
 * The page an agent opens on: the first link in its own sidebar. Used when a
 * URL names a page that belongs to a different kind of agent.
 */
export function homeFor(agentType: AgentType, slug: string): string {
  return navFor(agentType, slug)[0].links[0].to;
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
    if (tail === "my-reminders") return "My reminders";
    if (tail === "reminders/new") return "New reminder";
    if (tail.startsWith("reminders/")) return "Edit reminder";
    if (tail === "people") return "People";
    if (tail === "outstanding") return "Outstanding";
    if (tail === "invoices") return "Invoices";
    if (tail === "customers") return "Customers";
    if (tail === "config") return "Agent config";
    if (tail === "channels") return "Channel config";
    if (tail === "sales-chats") return "Conversations";
    if (tail === "sales-overview") return "Overview";
    if (tail === "sales-leads") return "Leads";
    if (tail === "sales-test") return "Test chat";
    if (tail === "sales-messages") return "Messages";
    if (tail === "sales-followups") return "Follow-ups";
    if (tail === "sales-broadcasts") return "Broadcasts";
    if (tail === "sales-catalog") return "Catalogue";
    if (tail === "sales-campaigns") return "Campaigns";
    if (tail === "sales-settings") return "Sales settings";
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
