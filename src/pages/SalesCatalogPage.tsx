import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { CheckCircle2, Eye, FileUp, Pencil, Plus, Save, Trash2, Upload, X } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Button from "@/components/shared/Button";
import Field from "@/components/shared/Field";
import Badge from "@/components/shared/Badge";
import { Card, CardHeader } from "@/components/shared/Card";
import SegmentedControl from "@/components/shared/SegmentedControl";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import LoadFailed from "@/components/shared/LoadFailed";
import { Table, TableWrap, Td, Th } from "@/components/shared/Table";
import { useAgentStore } from "@/stores/agentStore";
import {
  deleteMedia,
  errorText,
  getSalesSettings,
  importOfferingsCsv,
  knowledgeApi,
  listMedia,
  mediaObjectUrl,
  offeringsApi,
  offersApi,
  uploadMedia,
} from "@/api/sales";
import type {
  ImportResult,
  Knowledge,
  Offer,
  OfferInput,
  Offering,
  OfferingInput,
  SalesConfig,
  SalesMedia,
} from "@/types/sales";

/**
 * Catalogue: everything the assistant is allowed to say as fact.
 *
 * The problem: an AI asked "silk saree under ₹5,000?" will happily invent a
 * saree and a price if it has nothing real to go on. Here the owner lists
 * what they actually sell, their offers, their answers to common questions
 * and their photos. The assistant searches this list and nothing else; a
 * price it did not get from here is blocked before it reaches the customer.
 *
 * Prices after offers are worked out by the backend, never by the AI, and
 * shown here so the owner sees exactly what a customer will be quoted.
 */

type Tab = "items" | "answers" | "offers" | "files";

const input =
  "w-full rounded-ctl border border-border bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-border-strong";

function rupees(v: string | null, currency = "INR") {
  if (v === null || v === undefined) return "On request";
  const n = Number(v);
  return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
}

export default function SalesCatalogPage() {
  const { slug } = useParams<{ slug: string }>();
  const agent = useAgentStore((s) => s.agents.find((a) => a.slug === slug) ?? null);
  const [tab, setTab] = useState<Tab>("items");
  const [config, setConfig] = useState<SalesConfig | null>(null);
  const [media, setMedia] = useState<SalesMedia[]>([]);
  const [offerings, setOfferings] = useState<Offering[]>([]);
  const [failed, setFailed] = useState(false);

  async function reloadShared() {
    if (!agent) return;
    const [s, m, o] = await Promise.all([getSalesSettings(agent.id), listMedia(agent.id), offeringsApi.list(agent.id)]);
    setConfig(s.config);
    setMedia(m);
    setOfferings(o);
  }

  function first() {
    setFailed(false);
    reloadShared().catch(() => setFailed(true));
  }

  useEffect(() => {
    first();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent]);

  if (agent && !config && failed) return <LoadFailed what="Your catalogue" retry={first} />;
  if (!agent || !config) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Catalogue"
        subtitle="What you sell, your offers, your answers and your files. The assistant only states facts it finds here."
      />
      <SegmentedControl<Tab>
        aria-label="Catalogue section"
        value={tab}
        onChange={setTab}
        options={[
          { value: "items", label: `Items (${offerings.length})` },
          { value: "answers", label: "Answers" },
          { value: "offers", label: "Offers" },
          { value: "files", label: `Files (${media.length})` },
        ]}
      />
      {tab === "items" && <Items agentId={agent.id} config={config} items={offerings} media={media} onChange={reloadShared} />}
      {tab === "answers" && <Answers agentId={agent.id} />}
      {tab === "offers" && <Offers agentId={agent.id} items={offerings} onChange={reloadShared} />}
      {tab === "files" && <Files agentId={agent.id} media={media} items={offerings} onChange={reloadShared} />}
    </div>
  );
}

function Status({ msg }: { msg: { ok: boolean; text: string } | null }) {
  if (!msg) return null;
  return (
    <p role="status" className={msg.ok ? "flex items-center gap-2 text-sm text-success" : "text-sm text-danger"}>
      {msg.ok && <CheckCircle2 size={15} />} {msg.text}
    </p>
  );
}

// ================================================================ items

const BLANK_ITEM: OfferingInput = {
  name: "",
  code: "",
  kind: "",
  category: "",
  description: "",
  price: null,
  price_unit: "",
  stock_qty: null,
  is_available: true,
  attributes: {},
  link: "",
};

function Items({
  agentId,
  config,
  items,
  media,
  onChange,
}: {
  agentId: string;
  config: SalesConfig;
  items: Offering[];
  media: SalesMedia[];
  onChange: () => Promise<void>;
}) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<OfferingInput>(BLANK_ITEM);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [csv, setCsv] = useState<File | null>(null);
  const [check, setCheck] = useState<ImportResult | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const attrs = config.offering_attributes ?? [];
  const kinds = config.offering_kinds ?? [];

  function open(row: Offering | null) {
    setMsg(null);
    setEditing(row ? row.id : "new");
    setDraft(row ? { ...row } : { ...BLANK_ITEM, kind: kinds[0] ?? "" });
  }

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const body: OfferingInput = {
        ...draft,
        code: draft.code || null,
        kind: draft.kind || null,
        price: draft.price === "" ? null : draft.price,
        stock_qty: draft.stock_qty === null || String(draft.stock_qty) === "" ? null : Number(draft.stock_qty),
      } as OfferingInput;
      if (editing === "new") await offeringsApi.create(agentId, body);
      else await offeringsApi.update(agentId, editing as string, body);
      await onChange();
      setEditing(null);
      setMsg({ ok: true, text: "Saved." });
    } catch (e) {
      setMsg({ ok: false, text: errorText(e, "Could not save this item.") });
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: Offering) {
    if (!window.confirm(`Remove “${row.name}” from the catalogue?`)) return;
    try {
      await offeringsApi.remove(agentId, row.id);
      await onChange();
    } catch (e) {
      setMsg({ ok: false, text: errorText(e, "Could not remove it.") });
    }
  }

  async function runImport(dryRun: boolean) {
    if (!csv) return;
    setBusy(true);
    setMsg(null);
    try {
      const result = await importOfferingsCsv(agentId, csv, dryRun);
      setCheck(result);
      if (result.saved) {
        await onChange();
        setMsg({ ok: true, text: `Imported: ${result.created} new, ${result.updated} updated.` });
        setCsv(null);
        if (fileInput.current) fileInput.current.value = "";
      }
    } catch (e) {
      setMsg({ ok: false, text: errorText(e, "Could not read that file.") });
    } finally {
      setBusy(false);
    }
  }

  const columns = ["code", "name", "kind", "category", "description", "price", "price_unit", "stock_qty", "is_available", "link", ...attrs.map((a) => a.key)];

  return (
    <div className="space-y-5">
      <Status msg={msg} />
      <Card className="pb-5">
        <CardHeader
          title="Import from a spreadsheet"
          subtitle="A CSV file. Rows with a code that already exists are updated. If any row has a problem, nothing is saved."
        />
        <div className="space-y-3 px-5 pt-4">
          <p className="text-xs text-text-dim">
            Columns: <code className="break-all">{columns.join(", ")}</code>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInput}
              type="file"
              accept=".csv,text/csv"
              className="text-sm"
              onChange={(e) => {
                setCsv(e.target.files?.[0] ?? null);
                setCheck(null);
              }}
            />
            <Button icon={<Eye size={15} />} disabled={!csv} loading={busy} onClick={() => void runImport(true)}>
              Check first
            </Button>
            <Button
              variant="primary"
              icon={<FileUp size={15} />}
              disabled={!csv || (check !== null && check.errors.length > 0)}
              loading={busy}
              onClick={() => void runImport(false)}
            >
              Import
            </Button>
          </div>
          {check && !check.saved && (
            <div className="rounded-ctl bg-bg-subtle px-3 py-2 text-sm">
              {check.errors.length === 0 ? (
                <p className="text-success">
                  Looks good: {check.created} new and {check.updated} updated. Press Import to save.
                </p>
              ) : (
                <>
                  <p className="text-danger">Nothing was saved. Fix these rows and try again:</p>
                  <ul className="mt-1 space-y-0.5 text-xs text-danger">
                    {check.errors.slice(0, 20).map((e, i) => (
                      <li key={i}>Row {e.row}: {e.error}</li>
                    ))}
                  </ul>
                </>
              )}
              {check.unknown_columns.length > 0 && (
                <p className="mt-1 text-xs text-warning">
                  Ignored columns (not in your settings): {check.unknown_columns.join(", ")}
                </p>
              )}
            </div>
          )}
        </div>
      </Card>

      {editing !== null && (
        <Card className="pb-5">
          <CardHeader
            title={editing === "new" ? "New item" : `Edit ${draft.name}`}
            action={<Button variant="ghost" size="sm" icon={<X size={14} />} onClick={() => setEditing(null)} aria-label="Close" />}
          />
          <div className="grid gap-4 px-5 pt-4 sm:grid-cols-2">
            <Field label="Name">
              <input className={input} value={draft.name} maxLength={200} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <Field label="Code" hint="Your own reference, e.g. KS-101. Used to update by CSV.">
              <input className={input} value={draft.code ?? ""} maxLength={80} onChange={(e) => setDraft({ ...draft, code: e.target.value })} />
            </Field>
            {kinds.length > 1 && (
              <Field label="Type">
                <select className={input} value={draft.kind ?? ""} onChange={(e) => setDraft({ ...draft, kind: e.target.value })}>
                  {kinds.map((k) => (
                    <option key={k} value={k}>{k}</option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Category">
              <input className={input} value={draft.category ?? ""} maxLength={120} onChange={(e) => setDraft({ ...draft, category: e.target.value })} />
            </Field>
            <Field label="Price" hint="Leave empty for “price on request”. Offers are applied automatically.">
              <input
                className={input}
                inputMode="decimal"
                value={draft.price ?? ""}
                onChange={(e) => setDraft({ ...draft, price: e.target.value.replace(/[^\d.]/g, "") })}
              />
            </Field>
            <Field label="Price unit" hint="e.g. per month, per sq.ft. Empty for a one-off price.">
              <input className={input} value={draft.price_unit ?? ""} maxLength={40} onChange={(e) => setDraft({ ...draft, price_unit: e.target.value })} />
            </Field>
            <Field label="Stock" hint="Empty if you do not track stock. 0 means sold out.">
              <input
                className={input}
                inputMode="numeric"
                value={draft.stock_qty ?? ""}
                onChange={(e) =>
                  setDraft({ ...draft, stock_qty: e.target.value === "" ? null : Number(e.target.value.replace(/\D/g, "")) })
                }
              />
            </Field>
            <label className="flex items-center gap-2 self-end pb-2 text-sm text-text">
              <input type="checkbox" checked={draft.is_available ?? true} onChange={(e) => setDraft({ ...draft, is_available: e.target.checked })} />
              Available to sell
            </label>
            {attrs.map((a) => (
              <Field key={a.key} label={a.label}>
                {a.type === "choice" ? (
                  <select
                    className={input}
                    value={String(draft.attributes?.[a.key] ?? "")}
                    onChange={(e) => setDraft({ ...draft, attributes: { ...draft.attributes, [a.key]: e.target.value || undefined } })}
                  >
                    <option value="">—</option>
                    {(a.options ?? []).map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    className={input}
                    inputMode={a.type === "number" ? "decimal" : undefined}
                    value={String(draft.attributes?.[a.key] ?? "")}
                    onChange={(e) => {
                      const v = e.target.value;
                      setDraft({
                        ...draft,
                        attributes: { ...draft.attributes, [a.key]: v === "" ? undefined : a.type === "number" ? Number(v) || v : v },
                      });
                    }}
                  />
                )}
              </Field>
            ))}
            <div className="sm:col-span-2">
              <Field label="Description">
                <textarea className={input} rows={3} maxLength={5000} value={draft.description ?? ""} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Button variant="primary" icon={<Save size={15} />} loading={busy} onClick={() => void save()}>
                Save item
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Card className="overflow-hidden">
        <CardHeader
          title="Items"
          action={
            <Button size="sm" variant="primary" icon={<Plus size={14} />} onClick={() => open(null)}>
              Add item
            </Button>
          }
        />
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Category</Th>
                <Th align="right">Price</Th>
                <Th align="right">Customer pays</Th>
                <Th align="right">Stock</Th>
                <Th>Photos</Th>
                <Th>{""}</Th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && (
                <tr>
                  <Td colSpan={7} className="text-center text-text-dim">
                    No items yet. Add one, or import a CSV.
                  </Td>
                </tr>
              )}
              {items.map((o) => {
                const soldOut = !o.is_available || o.stock_qty === 0;
                return (
                  <tr key={o.id} className="border-b border-border last:border-0">
                    <Td>
                      <p className="font-medium text-text">{o.name}</p>
                      <p className="text-xs text-text-dim">
                        {o.code}
                        {Object.entries(o.attributes ?? {})
                          .map(([k, v]) => ` · ${k.replace(/_/g, " ")}: ${v}`)
                          .join("")}
                      </p>
                    </Td>
                    <Td>{o.category}</Td>
                    <Td align="right">
                      {rupees(o.price, o.currency)}
                      {o.price_unit && <span className="text-xs text-text-dim"> {o.price_unit}</span>}
                    </Td>
                    <Td align="right">
                      <span className="font-medium">{rupees(o.final_price, o.currency)}</span>
                      {o.offer_name && <p className="text-xs text-success">{o.offer_name}</p>}
                    </Td>
                    <Td align="right">
                      {soldOut ? <Badge tone="danger" className="whitespace-nowrap">Sold out</Badge> : o.stock_qty ?? "—"}
                    </Td>
                    <Td>{media.filter((m) => m.offering_id === o.id).length || o.photo_count || "—"}</Td>
                    <Td align="right">
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="ghost" icon={<Pencil size={14} />} aria-label="Edit" onClick={() => open(o)} />
                        <Button size="sm" variant="ghost" icon={<Trash2 size={14} />} aria-label="Remove" onClick={() => void remove(o)} />
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </TableWrap>
      </Card>
    </div>
  );
}

// ================================================================ answers

function Answers({ agentId }: { agentId: string }) {
  const [rows, setRows] = useState<Knowledge[] | null>(null);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [failed, setFailed] = useState(false);
  async function load() {
    setRows(await knowledgeApi.list(agentId));
  }
  function first() {
    setFailed(false);
    load().catch(() => setFailed(true));
  }
  useEffect(() => {
    first();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentId]);

  async function save() {
    setMsg(null);
    try {
      if (editing === "new") await knowledgeApi.create(agentId, { title, body });
      else await knowledgeApi.update(agentId, editing as string, { title, body });
      setEditing(null);
      await load();
      setMsg({ ok: true, text: "Saved. The assistant uses it from the next message." });
    } catch (e) {
      setMsg({ ok: false, text: errorText(e, "Could not save.") });
    }
  }

  if (!rows && failed) return <LoadFailed what="Your answers" retry={first} />;
  if (!rows) return <LoadingSpinner />;
  return (
    <div className="space-y-4">
      <p className="text-sm text-text-muted">
        Timings, address, delivery, returns, payment: anything customers ask. If a question is not answered here, the assistant asks you instead of guessing.
      </p>
      <Status msg={msg} />
      {editing !== null ? (
        <Card className="space-y-4 p-5">
          <Field label="Topic">
            <input className={input} value={title} maxLength={200} placeholder="e.g. Delivery" onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label="Answer">
            <textarea className={input} rows={4} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} />
          </Field>
          <div className="flex gap-2">
            <Button variant="primary" icon={<Save size={15} />} onClick={() => void save()} disabled={!title.trim() || !body.trim()}>
              Save
            </Button>
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        </Card>
      ) : (
        <Button variant="primary" icon={<Plus size={15} />} onClick={() => { setEditing("new"); setTitle(""); setBody(""); }}>
          Add an answer
        </Button>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {rows.map((k) => (
          <Card key={k.id} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-medium text-text">{k.title}</p>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" aria-label="Edit" icon={<Pencil size={14} />} onClick={() => { setEditing(k.id); setTitle(k.title); setBody(k.body); }} />
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Delete"
                  icon={<Trash2 size={14} />}
                  onClick={async () => {
                    if (window.confirm(`Delete “${k.title}”?`)) {
                      await knowledgeApi.remove(agentId, k.id);
                      await load();
                    }
                  }}
                />
              </div>
            </div>
            <p className="mt-1 whitespace-pre-wrap text-sm text-text-muted">{k.body}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ================================================================ offers

const BLANK_OFFER: OfferInput = {
  name: "",
  discount_type: "percent",
  value: "",
  applies_to: { all: true },
  starts_at: null,
  ends_at: null,
  is_active: true,
  campaign_only: false,
};

function toLocal(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function Offers({ agentId, items, onChange }: { agentId: string; items: Offering[]; onChange: () => Promise<void> }) {
  const [rows, setRows] = useState<Offer[] | null>(null);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<OfferInput>(BLANK_OFFER);
  const [scope, setScope] = useState<"all" | "categories" | "items">("all");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const categories = [...new Set(items.map((i) => i.category).filter(Boolean))];

  const [failed, setFailed] = useState(false);
  async function load() {
    setRows(await offersApi.list(agentId));
  }
  function first() {
    setFailed(false);
    load().catch(() => setFailed(true));
  }
  useEffect(() => {
    first();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentId]);

  function open(o: Offer | null) {
    setMsg(null);
    setEditing(o ? o.id : "new");
    const d = o ? { ...o } : { ...BLANK_OFFER };
    setDraft(d);
    setScope(d.applies_to.all ? "all" : d.applies_to.categories?.length ? "categories" : "items");
  }

  async function save() {
    setMsg(null);
    const applies_to =
      scope === "all"
        ? { all: true }
        : scope === "categories"
          ? { categories: draft.applies_to.categories ?? [] }
          : { offering_ids: draft.applies_to.offering_ids ?? [] };
    const body = { ...draft, applies_to };
    try {
      if (editing === "new") await offersApi.create(agentId, body);
      else await offersApi.update(agentId, editing as string, body);
      setEditing(null);
      await load();
      await onChange();
      setMsg({ ok: true, text: "Saved. Prices on the Items tab now include it." });
    } catch (e) {
      setMsg({ ok: false, text: errorText(e, "Could not save the offer.") });
    }
  }

  function toggle(list: string[] | undefined, value: string) {
    const s = new Set(list ?? []);
    if (s.has(value)) s.delete(value);
    else s.add(value);
    return [...s];
  }

  if (!rows && failed) return <LoadFailed what="Your offers" retry={first} />;
  if (!rows) return <LoadingSpinner />;
  return (
    <div className="space-y-4">
      <p className="text-sm text-text-muted">
        Offers never stack. If two apply to the same item, the customer gets the one that gives the lowest price.
      </p>
      <Status msg={msg} />
      {editing !== null ? (
        <Card className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Offer name" hint="Customers may see this, e.g. “Deepavali 15% off”.">
            <input className={input} value={draft.name} maxLength={120} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Type">
              <select
                className={input}
                value={draft.discount_type}
                onChange={(e) => setDraft({ ...draft, discount_type: e.target.value as OfferInput["discount_type"] })}
              >
                <option value="percent">% off</option>
                <option value="flat">₹ off</option>
                <option value="fixed_price">Special price</option>
              </select>
            </Field>
            <Field label={draft.discount_type === "percent" ? "Percent" : "Amount (₹)"}>
              <input className={input} inputMode="decimal" value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value.replace(/[^\d.]/g, "") })} />
            </Field>
          </div>
          <Field label="Starts (optional)">
            <input
              type="datetime-local"
              className={input}
              value={toLocal(draft.starts_at)}
              onChange={(e) => setDraft({ ...draft, starts_at: e.target.value ? new Date(e.target.value).toISOString() : null })}
            />
          </Field>
          <Field label="Ends (optional)">
            <input
              type="datetime-local"
              className={input}
              value={toLocal(draft.ends_at)}
              onChange={(e) => setDraft({ ...draft, ends_at: e.target.value ? new Date(e.target.value).toISOString() : null })}
            />
          </Field>
          <div className="space-y-2 sm:col-span-2">
            <SegmentedControl
              aria-label="Applies to"
              value={scope}
              onChange={setScope}
              options={[
                { value: "all", label: "Everything" },
                { value: "categories", label: "Some categories" },
                { value: "items", label: "Some items" },
              ]}
            />
            {scope !== "all" && (
              <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto">
                {(scope === "categories" ? categories : items.map((i) => i.id)).map((v) => {
                  const list = scope === "categories" ? draft.applies_to.categories : draft.applies_to.offering_ids;
                  const on = (list ?? []).includes(v);
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          applies_to:
                            scope === "categories"
                              ? { categories: toggle(draft.applies_to.categories, v) }
                              : { offering_ids: toggle(draft.applies_to.offering_ids, v) },
                        })
                      }
                      className={`rounded-full border px-3 py-1 text-xs ${on ? "border-accent bg-accent/10 text-accent-light" : "border-border text-text-muted"}`}
                    >
                      {scope === "categories" ? v : items.find((i) => i.id === v)?.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <label className="flex items-center gap-2 text-sm text-text">
            <input type="checkbox" checked={draft.is_active} onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })} />
            Switched on
          </label>
          <label className="flex items-start gap-2 text-sm text-text">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={!!draft.campaign_only}
              onChange={(e) => setDraft({ ...draft, campaign_only: e.target.checked })}
            />
            <span>
              Only for a campaign
              <span className="block text-xs text-text-dim">
                Applies only to customers who came through a live campaign that includes it (Campaigns page).
              </span>
            </span>
          </label>
          <div className="flex gap-2 sm:col-span-2">
            <Button variant="primary" icon={<Save size={15} />} onClick={() => void save()} disabled={!draft.name.trim() || !draft.value}>
              Save offer
            </Button>
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        </Card>
      ) : (
        <Button variant="primary" icon={<Plus size={15} />} onClick={() => open(null)}>
          Add an offer
        </Button>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {rows.map((o) => (
          <Card key={o.id} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="flex items-center gap-2 text-sm font-medium text-text">
                  {o.name}
                  {o.live_now ? <Badge tone="success">Live</Badge> : <Badge>Not live</Badge>}
                  {o.campaign_only && <Badge tone="info">Campaign only</Badge>}
                </p>
                <p className="text-xs text-text-dim">
                  {o.discount_type === "percent" ? `${Number(o.value)}% off` : o.discount_type === "flat" ? `${rupees(o.value)} off` : `Special price ${rupees(o.value)}`}
                  {" · "}
                  {o.applies_to.all ? "everything" : o.applies_to.categories?.length ? o.applies_to.categories.join(", ") : `${o.applies_to.offering_ids?.length ?? 0} items`}
                  {o.ends_at && ` · until ${new Date(o.ends_at).toLocaleDateString("en-IN")}`}
                </p>
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" aria-label="Edit" icon={<Pencil size={14} />} onClick={() => open(o)} />
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Delete"
                  icon={<Trash2 size={14} />}
                  onClick={async () => {
                    if (window.confirm(`Delete the offer “${o.name}”?`)) {
                      await offersApi.remove(agentId, o.id);
                      await load();
                      await onChange();
                    }
                  }}
                />
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ================================================================ files

function Files({
  agentId,
  media,
  items,
  onChange,
}: {
  agentId: string;
  media: SalesMedia[];
  items: Offering[];
  onChange: () => Promise<void>;
}) {
  const [offering, setOffering] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setMsg(null);
    try {
      for (const f of Array.from(files)) await uploadMedia(agentId, f, offering || undefined);
      await onChange();
      setMsg({ ok: true, text: "Uploaded." });
    } catch (e) {
      setMsg({ ok: false, text: errorText(e, "Could not upload that file.") });
    } finally {
      setBusy(false);
      if (picker.current) picker.current.value = "";
    }
  }

  async function view(m: SalesMedia) {
    const url = await mediaObjectUrl(agentId, m.id);
    window.open(url, "_blank", "noopener");
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-muted">
        JPEG or PNG photos up to 5 MB, PDFs up to 20 MB. A photo linked to an item can be sent by the assistant when a customer asks to see it.
      </p>
      <Status msg={msg} />
      <Card className="flex flex-wrap items-end gap-3 p-5">
        <Field label="Photo of which item? (optional)">
          <select className={input} value={offering} onChange={(e) => setOffering(e.target.value)}>
            <option value="">Not linked to an item</option>
            {items.map((i) => (
              <option key={i.id} value={i.id}>{i.name}</option>
            ))}
          </select>
        </Field>
        <input ref={picker} type="file" multiple accept="image/jpeg,image/png,application/pdf" className="hidden" onChange={(e) => void upload(e.target.files)} />
        <Button variant="primary" icon={<Upload size={15} />} loading={busy} onClick={() => picker.current?.click()}>
          Upload files
        </Button>
      </Card>
      <Card className="divide-y divide-border">
        {media.length === 0 && <p className="p-5 text-center text-sm text-text-dim">No files yet.</p>}
        {media.map((m) => (
          <div key={m.id} className="flex items-center justify-between gap-3 px-5 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-text">{m.filename}</p>
              <p className="text-xs text-text-dim">
                {m.kind === "image" ? "Photo" : "PDF"} · {(m.size_bytes / 1024).toFixed(0)} KB
                {m.offering_id && ` · ${items.find((i) => i.id === m.offering_id)?.name ?? "item"}`}
              </p>
            </div>
            <div className="flex gap-1">
              <Button size="sm" variant="ghost" icon={<Eye size={14} />} onClick={() => void view(m)}>View</Button>
              <Button
                size="sm"
                variant="ghost"
                aria-label="Delete"
                icon={<Trash2 size={14} />}
                onClick={async () => {
                  if (!window.confirm(`Delete ${m.filename}? Messages that attach it will be sent without it.`)) return;
                  try {
                    await deleteMedia(agentId, m.id);
                    await onChange();
                  } catch (e) {
                    setMsg({ ok: false, text: errorText(e, "Could not delete.") });
                  }
                }}
              />
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}
