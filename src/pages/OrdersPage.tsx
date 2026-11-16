import { useEffect, useState } from "react";
import { ShoppingCart, Inbox } from "lucide-react";
import { listOrders } from "@/api/analytics";
import { listAccounts } from "@/api/accounts";
import { useAuthStore } from "@/stores/authStore";
import type { OrderEvent } from "@/types/analytics";
import type { Account } from "@/types/account";
import PageHeader from "@/components/shared/PageHeader";
import Badge, { toneFor } from "@/components/shared/Badge";
import Pagination from "@/components/shared/Pagination";
import { Card } from "@/components/shared/Card";
import { Skeleton } from "@/components/shared/Skeleton";
import { Table, TableWrap, Th, Td, Tr, TableEmpty } from "@/components/shared/Table";
import SegmentedControl from "@/components/shared/SegmentedControl";
import OrderTicket from "@/components/shared/OrderTicket";
import { formatDate, formatCurrency } from "@/lib/utils";

type View = "tickets" | "table";
const VIEWS: { value: View; label: string }[] = [
  { value: "tickets", label: "Tickets" },
  { value: "table", label: "Table" },
];

const EVENT_TYPES = [
  { value: "", label: "All events" },
  { value: "created", label: "Created" },
  { value: "checked", label: "Checked" },
  { value: "cancelled", label: "Cancelled" },
];

export default function OrdersPage() {
  const user = useAuthStore((s) => s.user);
  const [orders, setOrders] = useState<OrderEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [eventType, setEventType] = useState("");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [view, setView] = useState<View>(() => {
    try {
      return localStorage.getItem("orders-view") === "table" ? "table" : "tickets";
    } catch {
      return "tickets";
    }
  });
  const limit = 20;

  function changeView(v: View) {
    setView(v);
    try {
      localStorage.setItem("orders-view", v);
    } catch {
      /* storage blocked: the choice just won't persist */
    }
  }

  const isSuperAdmin = user?.role === "super_admin";

  useEffect(() => {
    if (!user) return;
    if (isSuperAdmin) {
      listAccounts(1, 100)
        .then((res) => {
          setAccounts(res.accounts);
          if (res.accounts.length > 0) setSelectedAccountId(res.accounts[0].id);
          else setLoading(false);
        })
        .catch(() => setLoading(false));
    } else if (user.account_id) {
      setSelectedAccountId(user.account_id);
    } else {
      setLoading(false);
    }
  }, [user, isSuperAdmin]);

  useEffect(() => {
    if (!selectedAccountId) return;
    setLoading(true);
    listOrders(selectedAccountId, page, limit, eventType || undefined)
      .then((res) => {
        setOrders(res.events ?? []);
        setTotal(res.total ?? 0);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [selectedAccountId, page, eventType]);

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="animate-fade-up space-y-6">
      <PageHeader
        title="Orders"
        subtitle={`${total.toLocaleString("en-IN")} order ${total === 1 ? "event" : "events"} recorded`}
        actions={
          <>
            {isSuperAdmin && accounts.length > 0 && (
              <select
                value={selectedAccountId}
                onChange={(e) => {
                  setSelectedAccountId(e.target.value);
                  setPage(1);
                }}
                aria-label="Select workspace"
                className="h-9 text-sm"
              >
                {accounts.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
            <select
              value={eventType}
              onChange={(e) => {
                setEventType(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by event type"
              className="h-9 text-sm"
            >
              {EVENT_TYPES.map((et) => (
                <option key={et.value} value={et.value}>
                  {et.label}
                </option>
              ))}
            </select>
            <SegmentedControl aria-label="Layout" value={view} onChange={changeView} options={VIEWS} />
          </>
        }
      />

      {view === "tickets" && (
        <div>
          {loading ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-[168px] rounded-[10px]" />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <div className="flex flex-col items-center rounded-card border border-dashed border-border-light px-6 py-14 text-center">
              <Inbox size={20} className="text-text-dim" />
              <p className="mt-3 text-sm font-medium text-text">
                {eventType ? "No orders match this filter" : "No orders yet"}
              </p>
              <p className="mt-1 text-sm text-text-muted">
                {eventType
                  ? "Switch the filter to “All events” to see everything."
                  : "Orders appear here as tickets once the agent completes a checkout."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {orders.map((o, i) => (
                <OrderTicket key={o.id} order={o} isNew={page === 1 && i === 0 && !eventType} />
              ))}
            </div>
          )}
          {totalPages > 1 && (
            <div className="mt-4 overflow-hidden rounded-card border border-border bg-bg-card">
              <Pagination page={page} totalPages={totalPages} total={total} onChange={setPage} />
            </div>
          )}
        </div>
      )}

      {view === "table" && (
      <Card className="overflow-hidden">
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Order ID</Th>
                <Th>Items</Th>
                <Th align="right">Value</Th>
                <Th>Event</Th>
                <Th>Session</Th>
                <Th>Date</Th>
              </tr>
            </thead>
            <tbody>
              {loading &&
                Array.from({ length: 6 }).map((_, i) => (
                  <Tr key={`s${i}`}>
                    {Array.from({ length: 6 }).map((__, j) => (
                      <Td key={j}>
                        <Skeleton className="h-3.5 w-full max-w-[120px]" />
                      </Td>
                    ))}
                  </Tr>
                ))}

              {!loading &&
                orders.map((o) => {
                  const items = (o.items as { name: string }[] | null) ?? [];
                  return (
                    <Tr key={o.id}>
                      <Td className="font-mono text-xs text-text-muted">
                        {(o.external_order_id || o.id).slice(0, 16)}
                      </Td>
                      <Td>
                        <span className="flex items-center gap-1.5 text-text">
                          <ShoppingCart size={13} className="text-text-dim" />
                          {items.length > 0
                            ? `${items.length} ${items.length === 1 ? "item" : "items"}`
                            : "—"}
                        </span>
                        {items.length > 0 && (
                          <p className="mt-0.5 max-w-[220px] truncate text-xs text-text-dim">
                            {items.map((i) => i.name).join(", ")}
                          </p>
                        )}
                      </Td>
                      <Td align="right" className="tabular font-medium text-text">
                        {o.order_value != null ? formatCurrency(o.order_value) : "—"}
                      </Td>
                      <Td>
                        <Badge tone={toneFor(o.event_type)}>{o.event_type}</Badge>
                      </Td>
                      <Td className="font-mono text-xs text-text-dim">
                        {o.session_id?.slice(0, 12) || "—"}
                      </Td>
                      <Td className="whitespace-nowrap text-text-muted">
                        {formatDate(o.created_at)}
                      </Td>
                    </Tr>
                  );
                })}

              {!loading && orders.length === 0 && (
                <TableEmpty
                  colSpan={6}
                  icon={<Inbox size={18} />}
                  title="No orders yet"
                  description={
                    eventType
                      ? "No orders match this filter. Try “All events”."
                      : "Orders appear here once the voice agent completes a checkout."
                  }
                />
              )}
            </tbody>
          </Table>
        </TableWrap>

        <Pagination page={page} totalPages={totalPages} total={total} onChange={setPage} />
      </Card>
      )}
    </div>
  );
}
