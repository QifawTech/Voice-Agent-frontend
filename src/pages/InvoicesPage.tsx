import { useCallback, useEffect, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { Check, FileText, HelpCircle, Plus, XCircle } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Button from "@/components/shared/Button";
import Badge from "@/components/shared/Badge";
import Field from "@/components/shared/Field";
import EmptyState from "@/components/shared/EmptyState";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import { listAgents } from "@/api/reminders";
import {
  changeInvoiceStatus,
  listCustomers,
  listInvoices,
  markPaid,
  raiseInvoice,
} from "@/api/vasool";
import { rupees, overdueWords } from "@/lib/money";
import type { Customer, Invoice, InvoiceStatus } from "@/types/vasool";

/**
 * Every amount owed, and the one button that matters.
 *
 * "Mark paid" is always available whatever the payment link says. Customers
 * pay in cash, by an old UPI habit, or by a bank transfer nobody told this
 * platform about, and a product that cannot record those keeps chasing people
 * who have already paid — which is the single fastest way to lose them.
 */

const inputClass =
  "w-full rounded-ctl border border-border bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-accent";

function statusTone(status: InvoiceStatus) {
  switch (status) {
    case "paid":
      return "success" as const;
    case "partly_paid":
      return "info" as const;
    case "disputed":
      return "warning" as const;
    case "written_off":
      return "neutral" as const;
    default:
      return "neutral" as const;
  }
}

function statusWord(invoice: Invoice): string {
  switch (invoice.status) {
    case "paid":
      return "paid";
    case "partly_paid":
      return "part paid";
    case "written_off":
      return "written off";
    case "disputed":
      return "disputed";
    default:
      return overdueWords(invoice.days_overdue);
  }
}

export default function InvoicesPage() {
  const { slug } = useParams<{ slug: string }>();
  const { pathname } = useLocation();
  const [agentId, setAgentId] = useState<string | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // "New invoice" on the Outstanding page links to /invoices/new. Without
  // this, that link landed on the plain list and the owner had to press
  // "New invoice" a second time to get the form they had already asked for.
  const wantsNew = pathname.endsWith("/invoices/new");
  const [adding, setAdding] = useState(wantsNew);
  useEffect(() => {
    if (wantsNew) setAdding(true);
  }, [wantsNew]);
  const [customerId, setCustomerId] = useState("");
  const [amount, setAmount] = useState("");
  const [dueOn, setDueOn] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function resolve() {
      try {
        const agents = await listAgents();
        if (cancelled) return;
        const hit = agents.find((a) => a.slug === slug);
        setAgentId(hit?.id ?? null);
        if (!hit) setLoading(false);
      } catch {
        if (!cancelled) {
          setError("Could not load this agent.");
          setLoading(false);
        }
      }
    }
    void resolve();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const refresh = useCallback(async () => {
    if (!agentId) return;
    try {
      const [list, roster] = await Promise.all([
        listInvoices(agentId),
        listCustomers(agentId),
      ]);
      setInvoices(list);
      setCustomers(roster);
      setError(null);
    } catch {
      setError("Could not load the invoices.");
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  useEffect(() => {
    if (agentId) void refresh();
  }, [agentId, refresh]);

  async function handlePaid(invoice: Invoice) {
    setBusyId(invoice.id);
    try {
      await markPaid(invoice.id, {});
      await refresh();
    } catch {
      setError("That did not save. Try again.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleWriteOff(invoice: Invoice) {
    setBusyId(invoice.id);
    try {
      await changeInvoiceStatus(invoice.id, "written_off");
      await refresh();
    } catch {
      setError("That did not save. Try again.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRaise() {
    if (!agentId) return;
    setBusyId("new");
    setError(null);
    try {
      await raiseInvoice(agentId, {
        customer_id: customerId,
        amount,
        due_on: dueOn,
        description: description || undefined,
      });
      setAdding(false);
      setCustomerId("");
      setAmount("");
      setDueOn("");
      setDescription("");
      await refresh();
    } catch (err) {
      const detail = (err as { response?: { data?: { detail?: unknown } } })
        ?.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "That did not save.");
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <LoadingSpinner />;

  const active = customers.filter((c) => !c.archived_at && !c.opted_out_at);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invoices"
        subtitle="Every amount owed, and what has been done about it"
        actions={
          <Button
            variant="primary"
            icon={<Plus size={15} />}
            onClick={() => setAdding(!adding)}
          >
            New invoice
          </Button>
        }
      />

      {error && (
        <div
          role="alert"
          className="rounded-ctl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      )}

      {adding && (
        <div className="space-y-4 rounded-xl border border-border bg-bg-card p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Who owes it">
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className={inputClass}
              >
                <option value="">Choose a customer…</option>
                {active.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="What it is for" hint="The words the customer hears.">
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={inputClass}
                placeholder="October fees"
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount">
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={inputClass}
                placeholder="4500"
              />
            </Field>
            <Field label="Due on" hint="The chase is built around this date.">
              <input
                type="date"
                value={dueOn}
                onChange={(e) => setDueOn(e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="flex gap-2.5">
            <Button
              variant="primary"
              loading={busyId === "new"}
              disabled={!customerId || !amount || !dueOn}
              onClick={() => void handleRaise()}
            >
              Raise it
            </Button>
            <Button variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </div>
          {active.length === 0 && (
            <p className="text-xs text-text-dim">
              No customer can be invoiced yet. Add one first — archived
              customers and anyone who opted out are not listed.
            </p>
          )}
        </div>
      )}

      {invoices.length === 0 ? (
        <EmptyState
          icon={<FileText size={22} />}
          title="No invoices yet"
          description="Raise one here, or set a monthly amount on a customer and they raise themselves on their billing day."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-bg-card">
          <ul className="divide-y divide-border">
            {invoices.map((invoice) => {
              const settled = ["paid", "written_off", "disputed"].includes(
                invoice.status,
              );
              return (
                <li
                  key={invoice.id}
                  className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-text">
                      {invoice.customer_name}
                      <span className="ml-2 text-xs font-normal text-text-dim">
                        {invoice.description || invoice.number}
                      </span>
                    </p>
                    <p className="truncate text-xs text-text-dim">
                      {invoice.number} · due {invoice.due_on}
                      {invoice.chase_steps_left > 0 &&
                        ` · ${invoice.chase_steps_left} ${
                          invoice.chase_steps_left === 1 ? "step" : "steps"
                        } left`}
                    </p>
                    {invoice.customer_says_paid_at && !settled && (
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-warning">
                        <HelpCircle size={11} />
                        They say this is paid. Chasing has stopped while you
                        check.
                      </p>
                    )}
                  </div>

                  <div className="w-28 shrink-0 text-right text-sm tabular-nums">
                    {/*
                      A paid invoice shows what it was for, not what is
                      left. "₹0 · paid" read as "nothing was paid", when
                      Kumar had paid ₹4,500 in full.
                    */}
                    <p className="font-medium text-text">
                      {rupees(invoice.status === "paid" ? invoice.amount : invoice.outstanding)}
                    </p>
                    {invoice.paid_amount &&
                      Number(invoice.paid_amount) > 0 &&
                      invoice.status !== "paid" && (
                        <p className="text-xs text-text-dim">
                          of {rupees(invoice.amount)}
                        </p>
                      )}
                  </div>

                  {/*
                    normal-case because Badge title-cases what it is given,
                    which is right for "part paid" and wrong for "due in 7
                    days" — that came out as "Due In 7 Days".
                  */}
                  <Badge
                    tone={statusTone(invoice.status)}
                    className="normal-case"
                  >
                    {statusWord(invoice)}
                  </Badge>

                  {!settled && (
                    <div className="flex shrink-0 gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busyId === invoice.id}
                        icon={<Check size={13} />}
                        onClick={() => void handlePaid(invoice)}
                      >
                        Mark paid
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busyId === invoice.id}
                        icon={<XCircle size={13} />}
                        onClick={() => void handleWriteOff(invoice)}
                      >
                        Write off
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
