import { BellRing, IndianRupee, MessageCircle, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AgentType } from "@/types/reminder";

/**
 * What each kind of agent is, in one place.
 *
 * The problem: an agent's name is whatever the owner typed — "personal
 * assistant", "tution fees", "Read". In the switcher, a reminders agent and a
 * payment-reminders agent looked identical: same phone icon, just a name. You
 * could not tell which one calls Amma about her tablet and which one chases a
 * customer about an unpaid invoice.
 *
 * So each type gets its own picture and colour, and a few words saying what
 * it does. The icons match the first tab inside each agent (the Agenda bell,
 * the Outstanding rupee), so the switcher and the menu below it agree.
 */
export const AGENT_TYPE_INFO: Record<
  AgentType,
  { title: string; does: string; incoming: boolean; icon: LucideIcon; tile: string }
> = {
  restaurant: {
    title: "Restaurant",
    does: "Answers your phone and takes orders",
    incoming: true,
    icon: UtensilsCrossed,
    tile: "bg-success/10 text-success",
  },
  nudge: {
    title: "Reminders",
    does: "Calls you about bills, medicine and renewals",
    incoming: false,
    icon: BellRing,
    tile: "bg-voice-soft text-voice-ink",
  },
  vasool: {
    title: "Payment reminders",
    does: "Calls your customers about unpaid invoices",
    incoming: false,
    icon: IndianRupee,
    tile: "bg-info/10 text-info",
  },
  sales: {
    title: "WhatsApp sales",
    does: "Answers customers who message your business",
    incoming: true,
    icon: MessageCircle,
    tile: "bg-warning/10 text-warning",
  },
};

/** The type's icon on its coloured square. */
export function AgentTypeIcon({ type, size = 28 }: { type: AgentType; size?: number }) {
  const info = AGENT_TYPE_INFO[type];
  const Icon = info.icon;
  return (
    <span
      aria-hidden
      title={info.title}
      style={{ width: size, height: size }}
      className={cn("flex shrink-0 items-center justify-center rounded-md", info.tile)}
    >
      <Icon size={Math.round(size * 0.55)} strokeWidth={2} />
    </span>
  );
}
