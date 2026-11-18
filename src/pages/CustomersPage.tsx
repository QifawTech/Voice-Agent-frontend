import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Users, Plus, Ban, Archive, ClipboardPaste } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Button from "@/components/shared/Button";
import Badge from "@/components/shared/Badge";
import Field from "@/components/shared/Field";
import EmptyState from "@/components/shared/EmptyState";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import { listAgents } from "@/api/reminders";
import {
  archiveCustomer,
  createCustomer,
  importCustomers,
  listCustomers,
} from "@/api/vasool";
import { LANGUAGES } from "@/lib/constants";
import { rupees } from "@/lib/money";
import type { Customer, CustomerImportRow, ImportResult } from "@/types/vasool";

/**
 * Who owes this business money.
 *
 * The paste box is not a convenience. Every Indian small business already
 * keeps this list in a spreadsheet, and a form that takes one customer at a
 * time is a form abandoned at number seven — so the product is never set up
 * and never used. Pasting thirty rows is the difference.
 *
 * Opting out is shown and never editable, the same as people: if a business
 * owner can re-enable someone who said STOP, the platform's WhatsApp number
 * gets reported and every other business on it goes dark.
 */

const inputClass =
  "w-full rounded-ctl border border-border bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-accent";

/**
 * Read a pasted spreadsheet.
 *
 * Tabs are what Excel and Google Sheets put between cells on a copy, and
 * commas are what someone exporting a CSV gets, so both are accepted. A
 * header row is skipped if it looks like one, because people paste the
 * header without thinking and a customer called "Name" is not helpful.
 */
export function parsePaste(text: string): CustomerImportRow[] {
  const rows: CustomerImportRow[] = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const cells = line.split(/\t|,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((c) =>
      c.trim().replace(/^"|"$/g, ""),
    );
    if (cells.length === 0 || !cells[0]) continue;

    const first = cells[0].toLowerCase();
    if (first === "name" || first === "customer" || first === "customer name") {
      continue;
    }

    const [name, contact, language, amount, day] = cells;
    const looksLikeEmail = contact?.includes("@");

    rows.push({
      name,
      phone: looksLikeEmail ? null : contact || null,
      email: looksLikeEmail ? contact : null,
      language: (language || "english").toLowerCase(),
      billing_amount: amount ? amount.replace(/[^\d.]/g, "") || null : null,
      billing_day: day ? Number(day.replace(/[^\d]/g, "")) || null : null,
    });
  }

  return rows;
}

export default function CustomersPage() {
  const { slug } = useParams<{ slug: string }>();
  const [agentId, setAgentId] = useState<string | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<"none" | "one" | "paste">("none");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [language, setLanguage] = useState("english");
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState("");
  const [consent, setConsent] = useState(false);

  const [paste, setPaste] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);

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
      setCustomers(await listCustomers(agentId));
      setError(null);
    } catch {
      setError("Could not load your customers.");
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  useEffect(() => {
    if (agentId) void refresh();
  }, [agentId, refresh]);

  function describeError(err: unknown): string {
    const detail = (err as { response?: { data?: { detail?: unknown } } })
      ?.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail) && detail.length > 0) {
      return String((detail[0] as { msg?: string }).msg ?? "").replace(
        /^Value error,\s*/,
        "",
      );
    }
    return "That did not save.";
  }

  async function addOne() {
    if (!agentId) return;
    setSaving(true);
    setError(null);
    try {
      await createCustomer(agentId, {
        name,
        phone: phone || null,
        email: email || null,
        language,
        billing_amount: amount || null,
        billing_day: day ? Number(day) : null,
        consent_confirmed: consent,
      });
      setName("");
      setPhone("");
      setEmail("");
      setAmount("");
      setDay("");
      setConsent(false);
      setMode("none");
      await refresh();
    } catch (err) {
      setError(describeError(err));
    } finally {
      setSaving(false);
    }
  }

  async function doImport() {
    if (!agentId) return;
    const rows = parsePaste(paste);
    if (rows.length === 0) {
      setError("Nothing to import — paste at least one row.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const outcome = await importCustomers(agentId, rows, consent);
      setResult(outcome);
      setPaste("");
      setConsent(false);
      await refresh();
    } catch (err) {
      setError(describeError(err));
    } finally {
      setSaving(false);
    }
  }

  async function archive(customer: Customer) {
    if (!agentId) return;
    setSaving(true);
    try {
      await archiveCustomer(agentId, customer.id);
      await refresh();
    } catch {
      setError(`Could not archive ${customer.name}.`);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingSpinner />;

  const preview = mode === "paste" ? parsePaste(paste) : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        subtitle="Who owes you money. They need no account of their own."
        actions={
          <div className="flex gap-2">
            <Button
              variant="secondary"
              icon={<ClipboardPaste size={15} />}
              onClick={() => {
                setMode(mode === "paste" ? "none" : "paste");
                setResult(null);
              }}
            >
              Paste from Excel
            </Button>
            <Button
              variant="primary"
              icon={<Plus size={15} />}
              onClick={() => setMode(mode === "one" ? "none" : "one")}
            >
              Add customer
            </Button>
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

      {mode === "one" && (
        <div className="space-y-4 rounded-xl border border-border bg-bg-card p-5">
          <Field label="Their name">
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
              placeholder="Kumar"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Phone">
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={inputClass}
                placeholder="+91 98410 00000"
              />
            </Field>
            <Field label="Email">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
                placeholder="kumar@example.com"
              />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Language" hint="What a chase call speaks.">
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className={inputClass}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label="Monthly amount"
              hint="Leave empty for one-off invoices."
            >
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={inputClass}
                placeholder="4500"
              />
            </Field>
            <Field label="Billing day" hint="1 to 31.">
              <input
                value={day}
                onChange={(e) => setDay(e.target.value)}
                className={inputClass}
                placeholder="5"
              />
            </Field>
          </div>

          <ConsentBox checked={consent} onChange={setConsent} />

          <div className="flex gap-2.5">
            <Button
              variant="primary"
              loading={saving}
              disabled={!name.trim() || !consent || (!phone && !email)}
              onClick={() => void addOne()}
            >
              Add them
            </Button>
            <Button variant="ghost" onClick={() => setMode("none")}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {mode === "paste" && (
        <div className="space-y-4 rounded-xl border border-border bg-bg-card p-5">
          <Field
            label="Paste your spreadsheet"
            hint="Name, phone or email, language, monthly amount, billing day — one customer per line."
          >
            <textarea
              autoFocus
              rows={6}
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              className={`${inputClass} font-mono text-xs`}
              placeholder={"Kumar\t9841000000\tTamil\t4500\t5\nPriya\t9003000000\tTelugu\t3200\t5"}
            />
          </Field>

          {preview.length > 0 && (
            <p className="text-xs text-text-dim">
              {preview.length} {preview.length === 1 ? "row" : "rows"} read.
              First: <strong className="text-text-muted">{preview[0].name}</strong>
              {preview[0].billing_amount
                ? `, ${rupees(preview[0].billing_amount)} on day ${preview[0].billing_day ?? "?"}`
                : ", no standing arrangement"}
              .
            </p>
          )}

          <ConsentBox checked={consent} onChange={setConsent} />

          <div className="flex gap-2.5">
            <Button
              variant="primary"
              loading={saving}
              disabled={preview.length === 0 || !consent}
              onClick={() => void doImport()}
            >
              Import {preview.length || ""}
            </Button>
            <Button variant="ghost" onClick={() => setMode("none")}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {result && (
        <div className="space-y-2 rounded-xl border border-border bg-bg-hover px-5 py-4 text-sm">
          <p className="text-text">
            Added <strong>{result.added}</strong>{" "}
            {result.added === 1 ? "customer" : "customers"}.
          </p>
          {result.duplicates.length > 0 && (
            <div className="text-text-muted">
              <p>
                Skipped {result.duplicates.length} already here — two rows for
                one person means two invoices and two chases every month:
              </p>
              <ul className="mt-1 list-disc pl-5 text-xs text-text-dim">
                {result.duplicates.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
          )}
          {result.rejected.length > 0 && (
            <div className="text-text-muted">
              <p>Could not read {result.rejected.length}:</p>
              <ul className="mt-1 list-disc pl-5 text-xs text-text-dim">
                {result.rejected.map((r) => (
                  <li key={r.row}>
                    Row {r.row} ({r.name}) — {r.why}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {customers.length === 0 ? (
        <EmptyState
          icon={<Users size={22} />}
          title="Nobody here yet"
          description="Paste your customer list from a spreadsheet, or add one at a time. Set a monthly amount and the invoices raise themselves."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-bg-card">
          <ul className="divide-y divide-border">
            {customers.map((customer) => (
              <li
                key={customer.id}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-text">
                    {customer.name}
                  </p>
                  <p className="truncate text-xs text-text-dim">
                    {[customer.phone, customer.email].filter(Boolean).join(" · ") ||
                      "No way to reach them"}
                  </p>
                </div>

                <div className="shrink-0 text-xs text-text-dim">
                  {customer.billing_amount
                    ? `${rupees(customer.billing_amount)} on the ${customer.billing_day}${ordinal(customer.billing_day)}`
                    : "One-off invoices"}
                </div>

                <div className="w-28 shrink-0 text-right text-sm tabular-nums">
                  {Number(customer.outstanding) > 0 ? (
                    <span className="font-medium text-text">
                      {rupees(customer.outstanding)}
                    </span>
                  ) : (
                    <span className="text-text-dim">—</span>
                  )}
                </div>

                {customer.opted_out_at ? (
                  <Badge tone="danger" icon={<Ban size={11} />}>
                    opted out
                  </Badge>
                ) : (
                  <Badge tone="success">active</Badge>
                )}

                <Button
                  size="sm"
                  variant="ghost"
                  disabled={saving || customer.archived_at !== null}
                  icon={<Archive size={13} />}
                  onClick={() => void archive(customer)}
                >
                  Archive
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {customers.some((c) => c.opted_out_at) && (
        <p className="text-sm text-text-dim">
          A customer who opted out cannot be messaged again, and that cannot be
          undone from here or anywhere else in the product. It is what keeps
          this platform's number from being reported and every other business
          on it from going dark. You can still ring them yourself.
        </p>
      )}
    </div>
  );
}

function ordinal(day: number | null): string {
  if (!day) return "";
  if (day > 3 && day < 21) return "th";
  return ["th", "st", "nd", "rd"][day % 10] ?? "th";
}

/**
 * The compliance gate from the build plan.
 *
 * Not decoration and not a dark pattern in reverse: a business uploading a
 * bought list is how the shared WhatsApp sender gets reported, and that takes
 * every other business on the platform down with it. So it is a sentence the
 * owner has to read and agree to, not a pre-ticked box.
 */
function ConsentBox({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-2.5 text-sm text-text-muted">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5"
      />
      <span>
        These are my own customers and I have an existing business
        relationship with each of them. We record who confirmed this and when.
      </span>
    </label>
  );
}
