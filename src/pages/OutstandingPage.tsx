import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  Ban,
  IndianRupee,
  Plus,
  RefreshCw,
  HelpCircle,
} from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Button from "@/components/shared/Button";
import EmptyState from "@/components/shared/EmptyState";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import { listAgents } from "@/api/reminders";
import { getOutstanding, runBilling } from "@/api/vasool";
import { rupees } from "@/lib/money";
import type { OutstandingSummary } from "@/types/vasool";

/**
 * The owner's screen.
 *
 * The build plan says this is the product, and means it literally: the pile
 * of money he had written off, with a number next to it. Everything else in
 * Vasool exists so that this number goes down.
 *
 * Split by how late it is, because the figures need different things from
 * him. ₹46,000 not yet due needs nothing at all. ₹8,000 owed for forty days
 * needs him to pick up the phone himself, because four automated messages
 * have already failed.
 */

const EMPTY: OutstandingSummary = {
  total_outstanding: "0",
  total_customers: 0,
  roster_customers: 0,
  buckets: [],
  collected_this_month: "0",
  opted_out_customers: 0,
  says_paid_unconfirmed: 0,
};

/** Older money is worse money. The colour says so without a legend. */
function bucketTone(key: string): string {
  switch (key) {
    case "overdue_over_30":
      return "text-danger";
    case "overdue_8_30":
      return "text-warning";
    case "overdue_1_7":
      return "text-text";
    default:
      return "text-text-muted";
  }
}

export default function OutstandingPage() {
  const { slug } = useParams<{ slug: string }>();
  const [agentId, setAgentId] = useState<string | null>(null);
  const [summary, setSummary] = useState<OutstandingSummary>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [billing, setBilling] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      setSummary(await getOutstanding(agentId));
      setError(null);
    } catch {
      setError("Could not load what is outstanding.");
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  useEffect(() => {
    if (agentId) void refresh();
  }, [agentId, refresh]);

  async function handleBilling() {
    if (!agentId) return;
    setBilling(true);
    setNote(null);
    try {
      const raised = await runBilling(agentId);
      setNote(
        raised.length === 0
          ? "Nothing to raise today. Standing invoices go out on each customer's billing day, and nobody is billed twice in a month."
          : `Raised ${raised.length} ${raised.length === 1 ? "invoice" : "invoices"}. The chase for each one is already written.`,
      );
      await refresh();
    } catch {
      setError("The billing run did not finish.");
    } finally {
      setBilling(false);
    }
  }

  if (loading) return <LoadingSpinner />;

  const nothingOwed = Number(summary.total_outstanding) === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Outstanding"
        subtitle={
          nothingOwed
            ? summary.roster_customers > 0
              ? "Everyone has paid. Nothing is owed to you right now."
              : "Nothing is owed to you right now"
            : `${rupees(summary.total_outstanding)} across ${summary.total_customers} ${
                summary.total_customers === 1 ? "customer" : "customers"
              }`
        }
        actions={
          <div className="flex gap-2">
            <Button
              variant="secondary"
              loading={billing}
              icon={<RefreshCw size={15} />}
              onClick={() => void handleBilling()}
            >
              Run billing
            </Button>
            <Link to={`/a/${slug}/invoices/new`}>
              <Button variant="primary" icon={<Plus size={15} />}>
                New invoice
              </Button>
            </Link>
          </div>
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

      {note && (
        <div className="rounded-ctl border border-border bg-bg-hover px-4 py-3 text-sm text-text-muted">
          {note}
        </div>
      )}

      {/*
        The empty state is for a business that has not started, not for one
        that has been paid in full — those look identical if you only count
        who owes money today, and showing "add your customers" to someone who
        has just collected everything reads as the product losing their work.
      */}
      {nothingOwed && summary.roster_customers === 0 ? (
        <EmptyState
          icon={<IndianRupee size={22} />}
          title="No money owed to you here yet"
          description="Add the customers who owe you, or set up a standing monthly arrangement and the invoices raise themselves."
          action={
            <Link to={`/a/${slug}/customers`}>
              <Button variant="primary" icon={<Plus size={15} />}>
                Add customers
              </Button>
            </Link>
          }
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-xl border border-border bg-bg-card">
            <div className="flex items-baseline justify-between border-b border-border px-5 py-4">
              <div>
                <p className="text-xs uppercase tracking-wide text-text-dim">
                  Outstanding
                </p>
                <p className="mt-1 text-3xl font-semibold tabular-nums text-text">
                  {rupees(summary.total_outstanding)}
                </p>
              </div>
              <p className="text-sm text-text-dim">
                across {summary.total_customers}{" "}
                {summary.total_customers === 1 ? "customer" : "customers"}
              </p>
            </div>

            <ul className="divide-y divide-border">
              {summary.buckets.map((bucket) => (
                <li
                  key={bucket.key}
                  className="flex items-center justify-between px-5 py-3"
                >
                  <span className={`text-sm ${bucketTone(bucket.key)}`}>
                    {bucket.label}
                  </span>
                  <span className="flex items-baseline gap-4">
                    <span
                      className={`text-sm font-medium tabular-nums ${bucketTone(bucket.key)}`}
                    >
                      {rupees(bucket.amount)}
                    </span>
                    <span className="w-24 text-right text-xs text-text-dim">
                      {bucket.customers}{" "}
                      {bucket.customers === 1 ? "customer" : "customers"}
                    </span>
                  </span>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-between border-t border-border bg-bg-hover/40 px-5 py-3">
              <span className="text-sm text-text-muted">
                Collected this month
              </span>
              <span className="text-sm font-medium tabular-nums text-success">
                {rupees(summary.collected_this_month)}
              </span>
            </div>
          </div>

          {/*
            Two things that need the owner rather than the engine. Both are
            quiet by design: a number that is zero says nothing, because a
            row that is always on screen stops being read.
          */}
          {summary.says_paid_unconfirmed > 0 && (
            <Link
              to={`/a/${slug}/invoices`}
              className="flex items-center gap-3 rounded-xl border border-warning/30 bg-warning/5 px-5 py-3 text-sm text-text hover:bg-warning/10"
            >
              <HelpCircle size={16} className="shrink-0 text-warning" />
              <span>
                <strong className="font-medium">
                  {summary.says_paid_unconfirmed}
                </strong>{" "}
                {summary.says_paid_unconfirmed === 1
                  ? "customer says they have"
                  : "customers say they have"}{" "}
                already paid. Chasing has stopped while you check.
              </span>
            </Link>
          )}

          {summary.opted_out_customers > 0 && (
            <Link
              to={`/a/${slug}/customers`}
              className="flex items-center gap-3 rounded-xl border border-border bg-bg-card px-5 py-3 text-sm text-text-muted hover:bg-bg-hover"
            >
              <Ban size={16} className="shrink-0 text-danger" />
              <span>
                <strong className="font-medium text-text">
                  {summary.opted_out_customers}
                </strong>{" "}
                {summary.opted_out_customers === 1 ? "customer has" : "customers have"}{" "}
                opted out. You will need to contact them yourself.
              </span>
            </Link>
          )}

          {Number(summary.buckets.find((b) => b.key === "overdue_over_30")?.amount ?? 0) > 0 && (
            <p className="flex items-start gap-2 text-sm text-text-dim">
              <AlertTriangle size={14} className="mt-0.5 shrink-0 text-danger" />
              <span>
                Money owed for more than a month has already been through the
                whole chase. Nothing further is sent automatically — that is
                deliberate, and it is where you pick up the phone.
              </span>
            </p>
          )}
        </>
      )}
    </div>
  );
}
