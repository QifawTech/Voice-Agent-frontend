import type { OrderEvent } from "@/types/analytics";
import { cn, formatCurrency, formatTimeAgo } from "@/lib/utils";

interface OrderItem {
  name?: string;
  item_name?: string;
  quantity?: number;
  qty?: number;
}

const EVENT: Record<string, { label: string; className: string }> = {
  created: { label: "Placed", className: "bg-success/10 text-success" },
  checked: { label: "Checked", className: "bg-info/10 text-info" },
  cancelled: { label: "Cancelled", className: "bg-danger/10 text-danger" },
};

function itemsOf(order: OrderEvent): { name: string; qty: number }[] {
  const raw = (order.items as OrderItem[] | null) ?? [];
  return raw
    .map((i) => ({
      name: i?.name ?? i?.item_name ?? "",
      qty: Number(i?.quantity ?? i?.qty ?? 1) || 1,
    }))
    .filter((i) => i.name);
}

/**
 * An order as a kitchen ticket: header, item lines, a tear line, then the
 * total. The notches at each end of the tear are cut in the page colour, so
 * the ticket must sit on `bg-bg`.
 */
export default function OrderTicket({ order, isNew }: { order: OrderEvent; isNew?: boolean }) {
  const items = itemsOf(order);
  const event = EVENT[order.event_type] ?? {
    label: order.event_type || "Event",
    className: "bg-bg-hover text-text-muted",
  };
  const ref = (order.external_order_id || order.id).slice(0, 10);
  const cancelled = order.event_type === "cancelled";

  return (
    <article
      className={cn(
        "relative flex h-full flex-col rounded-[10px] border bg-bg-card px-4 pb-3.5 pt-3 text-sm",
        isNew ? "border-accent ring-[3px] ring-accent/12" : "border-border",
      )}
    >
      <header className="mb-2 flex items-center justify-between gap-3">
        <p className="min-w-0 truncate">
          <span className="font-semibold text-text">#{ref}</span>
          <span className="ml-2 text-text-dim">{formatTimeAgo(order.created_at)}</span>
        </p>
        <span className={cn("shrink-0 rounded-[6px] px-2 py-0.5 text-xs font-medium", event.className)}>
          {event.label}
        </span>
      </header>

      {items.length > 0 ? (
        <ul className={cn("flex-1 space-y-0.5 leading-6 text-text-muted", cancelled && "line-through decoration-text-dim/60")}>
          {items.slice(0, 5).map((it, i) => (
            <li key={i} className="flex gap-2">
              <span className="tabular w-7 shrink-0 text-text-dim">{it.qty} ×</span>
              <span className="min-w-0 truncate">{it.name}</span>
            </li>
          ))}
          {items.length > 5 && <li className="pl-9 text-text-dim">+{items.length - 5} more</li>}
        </ul>
      ) : (
        <p className="flex-1 leading-6 text-text-dim">No item details recorded</p>
      )}

      {/* Tear line */}
      <div aria-hidden className="relative -mx-4 my-3 border-t-[1.5px] border-dashed border-border-light">
        <span className="absolute -left-[7px] -top-[7px] h-3 w-3 rounded-full border border-border bg-bg [clip-path:inset(0_0_0_50%)]" />
        <span className="absolute -right-[7px] -top-[7px] h-3 w-3 rounded-full border border-border bg-bg [clip-path:inset(0_50%_0_0)]" />
      </div>

      <footer className="flex items-baseline justify-between gap-3">
        <span className="text-xs text-text-dim">Total</span>
        <span className={cn("tabular font-display text-lg font-semibold text-text", cancelled && "text-text-dim line-through")}>
          {order.order_value != null ? formatCurrency(order.order_value) : "—"}
        </span>
      </footer>
    </article>
  );
}
