import {
  LayoutDashboard,
  Building2,
  MessageSquare,
  ShoppingCart,
  Mic,
  Settings,
  BookOpen,
  MonitorSmartphone,
  type LucideIcon,
} from "lucide-react";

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
 */
export const NAV_SECTIONS: NavSection[] = [
  {
    label: "Overview",
    links: [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/accounts", label: "Accounts", icon: Building2 },
    ],
  },
  {
    label: "Operations",
    links: [
      { to: "/conversations", label: "Conversations", icon: MessageSquare },
      { to: "/orders", label: "Orders", icon: ShoppingCart },
      { to: "/voice-test", label: "Voice test", icon: Mic },
      { to: "/widget", label: "Widget preview", icon: MonitorSmartphone },
      { to: "/integration-guide", label: "Integration guide", icon: BookOpen },
    ],
  },
  {
    label: "Account",
    links: [{ to: "/settings", label: "Settings", icon: Settings }],
  },
];

export function titleFor(pathname: string): string {
  for (const section of NAV_SECTIONS) {
    const hit = section.links.find((l) => l.to === pathname);
    if (hit) return hit.label;
  }
  if (pathname.startsWith("/accounts/")) return "Account detail";
  return "Console";
}
