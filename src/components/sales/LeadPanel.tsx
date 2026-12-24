import { useEffect, useMemo, useState } from "react";
import { Check, CheckCircle2, ChevronDown, ChevronUp, History, Pencil, Plus, Sparkles, UserRound, X } from "lucide-react";
import Badge from "@/components/shared/Badge";
import Button from "@/components/shared/Button";
import { errorText, inboxApi, leadsApi } from "@/api/sales";
import type {
  Escalation,
  Lead,
  LeadActivity,
  LeadField,
  NamedRef,
  SalesConfig,
  TeamMember,
} from "@/types/sales";
import { cn } from "@/lib/utils";

/**
 * Everything known about one opportunity, beside the chat.
 *
 * The problem it solves: Priya asked about a maroon silk saree for 5,000 a
 * week ago. Today she writes "is it still there?". Without this panel the
 * owner scrolls the whole chat to remember what she wanted. Here it is in
 * one place: what she asked for, what is still unanswered, and where the
 * opportunity stands.
 *
 * Every detail says where it came from, because they are not equally
 * trustworthy:
 *   - "Customer said": their own words, found in their message.
 *   - "AI reading": the assistant's interpretation. Worth a glance.
 *   - "Confirmed": set or checked by a person. Never overwritten by the AI.
 *
 * Only a person can mark a lead won or lost. The assistant never can.
 */

const input =
  "w-full rounded-ctl border border-border bg-bg-card px-2.5 py-1.5 text-sm text-text outline-none focus:border-border-strong";

const SOURCE: Record<string, { label: string; tone: "info" | "neutral" | "success"; hint: string }> = {
  customer: { label: "Customer said", tone: "info", hint: "In the customer's own words." },
  ai: { label: "AI reading · not confirmed", tone: "neutral", hint: "The assistant's reading of the chat. It does not count toward qualifying unless this detail allows it. Confirm it before you rely on it." },
  owner: { label: "Confirmed", tone: "success", hint: "Set or confirmed by a person. The assistant will not change it." },
};

export function show(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "number") return value.toLocaleString("en-IN");
  return String(value);
}

export function when(iso: string | null | undefined) {
  if (!iso) return "";
  return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

function FieldEditor({ field, onSave, onCancel }: { field: LeadField; onSave: (v: unknown) => void; onCancel: () => void }) {
  const [v, setV] = useState<unknown>(field.value ?? (field.type === "multi_choice" ? [] : ""));
  const save = () => onSave(v);
  let control: React.ReactNode;
  if (field.type === "choice") {
    control = (
      <select className={input} value={String(v ?? "")} onChange={(e) => setV(e.target.value)}>
        <option value="">—</option>
        {field.options.map((o) => <option key={o}>{o}</option>)}
      </select>
    );
  } else if (field.type === "multi_choice") {
    const chosen = Array.isArray(v) ? (v as string[]) : [];
    control = (
      <div className="flex flex-wrap gap-1.5">
        {field.options.map((o) => (
          <label key={o} className="flex items-center gap-1 text-xs text-text">
            <input type="checkbox" checked={chosen.includes(o)}
              onChange={(e) => setV(e.target.checked ? [...chosen, o] : chosen.filter((x) => x !== o))} />
            {o}
          </label>
        ))}
      </div>
    );
  } else if (field.type === "boolean") {
    control = (
      <select className={input} value={v === true ? "yes" : v === false ? "no" : ""}
        onChange={(e) => setV(e.target.value === "" ? "" : e.target.value === "yes")}>
        <option value="">—</option>
        <option value="yes">Yes</option>
        <option value="no">No</option>
      </select>
    );
  } else {
    control = (
      <input
        className={input}
        autoFocus
        type={field.type === "date" ? "date" : field.type === "number" || field.type === "money" ? "number" : "text"}
        min={field.type === "number" || field.type === "money" ? 0 : undefined}
        value={String(v ?? "")}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") save();
          if (e.key === "Escape") onCancel();
        }}
      />
    );
  }
  return (
    <div className="mt-1 space-y-1.5">
      {control}
      <div className="flex gap-1.5">
        <Button size="sm" variant="primary" icon={<Check size={13} />} onClick={save}>Save</Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}

function describe(a: LeadActivity, labels: Record<string, string>, stages: Record<string, string>): string {
  const d = a.data as Record<string, unknown>;
  const f = (k: unknown) => labels[String(k)] ?? String(k);
  const st = (k: unknown) => stages[String(k)] ?? String(k);
  switch (a.kind) {
    case "created": return "Lead opened" + (d.by_hand ? " by hand" : "");
    case "detail":
      return d.new === null ? `${f(d.field)} cleared` : `${f(d.field)}: ${show(d.old)} → ${show(d.new)}${d.confirmed ? " (confirmed)" : ""}`;
    case "suggestion":
      return d.dismissed ? `Suggestions dismissed: ${(d.dismissed as string[]).map(f).join(", ")}`
        : `Suggested ${f(d.field)}: ${show(d.suggested)} (kept ${show(d.current)})`;
    case "qualified": return "Qualified: every required detail is known";
    case "stage": return `Moved ${st(d.from)} → ${st(d.to)}${d.rule ? ` (rule ${d.rule})` : ""}`;
    case "won": return `Marked won (${st(d.to)})${d.value ? ` · ₹${Number(d.value).toLocaleString("en-IN")}` : ""}${d.note ? ` · ${d.note}` : ""}`;
    case "lost": return `Marked lost${d.note ? ` · ${d.note}` : ""}`;
    case "reopened": return `Reopened at ${st(d.to)}`;
    case "interest": return "Interested in: " + ((d.offerings as NamedRef[] | undefined)?.map((o) => o.name).join(", ") || "changed");
    case "campaign": return "Came back through a campaign";
    case "escalated": return `Asked for a person: ${d.question}`;
    case "resolved": return `Question resolved${d.note ? `: ${d.note}` : ""}`;
    case "taken_over": return d.why ? String(d.why) : `Taken over${d.withdrawn_replies ? ` (${d.withdrawn_replies} automatic replies withdrawn)` : ""}`;
    case "resumed": return "Assistant resumed";
    case "note": return `Note: ${d.body}`;
    case "assigned": return d.to ? "Assigned" : "Unassigned";
    case "title": return `Renamed to “${d.to}”`;
    case "migrated": return "Copied from the chat's earlier record (nothing was lost)";
    default: return a.kind;
  }
}

interface Props {
  agentId: string;
  lead: Lead;
  config: SalesConfig;
  team: TeamMember[];
  offerings: NamedRef[];
  escalations?: Escalation[];
  onChanged: () => void;
  className?: string;
}

export default function LeadPanel({ agentId, lead, config, team, offerings, escalations, onChanged, className }: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [closing, setClosing] = useState<{ stage: string; kind: "won" | "lost" } | null>(null);
  const [closeNote, setCloseNote] = useState("");
  const [closeValue, setCloseValue] = useState("");
  const [history, setHistory] = useState<LeadActivity[] | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [resolveNote, setResolveNote] = useState<Record<string, string>>({});

  const labels = useMemo(() => Object.fromEntries(lead.fields.map((f) => [f.key, f.label])), [lead.fields]);
  const stageLabels = useMemo(() => Object.fromEntries(config.pipeline_stages.map((s) => [s.key, s.label])), [config]);
  const questions = escalations ?? lead.open_questions;
  const openQs = questions.filter((q) => q.status === "open");

  useEffect(() => {
    setEditing(null);
    setClosing(null);
    setError(null);
    setHistory(null);
  }, [lead.id]);

  useEffect(() => {
    if (!showHistory) return;
    leadsApi.get(agentId, lead.id).then((d) => setHistory(d.activities)).catch(() => setHistory([]));
  }, [showHistory, agentId, lead]);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      onChanged();
    } catch (e) {
      setError(errorText(e, "That did not work."));
    } finally {
      setBusy(false);
    }
  }

  function pickStage(key: string) {
    const def = config.pipeline_stages.find((s) => s.key === key);
    if (!def || key === lead.stage) return;
    if (def.kind === "won" || def.kind === "lost") {
      setClosing({ stage: key, kind: def.kind });
      setCloseNote("");
      setCloseValue("");
      return;
    }
    void run(() => leadsApi.move(agentId, lead.id, { stage: key }));
  }

  const kindTone = lead.stage_kind === "won" ? "success" : lead.stage_kind === "lost" ? "danger" : "info";
  const unlinked = offerings.filter((o) => !lead.offerings.some((x) => x.id === o.id));

  return (
    <div className={cn("space-y-4 text-sm", className)}>
      <div>
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="font-semibold text-text">{lead.title || "Lead"}</p>
          {lead.is_returning && <Badge tone="accent">Returning</Badge>}
          {lead.created_by === "owner" && <Badge>Opened by hand</Badge>}
          {lead.created_by === "backfill" && <Badge>From before leads</Badge>}
          {lead.qualified && <Badge tone="success" icon={<CheckCircle2 size={12} />}>Qualified</Badge>}
        </div>
        <p className="mt-1 text-xs text-text-dim">Opened {when(lead.created_at)} · last message {when(lead.last_interaction_at)}</p>
      </div>

      {error && <p role="alert" className="rounded-ctl bg-danger/10 px-3 py-2 text-xs text-danger">{error}</p>}

      <section className="space-y-2">
        <label className="block text-xs font-medium uppercase tracking-wide text-text-dim" htmlFor={`stage-${lead.id}`}>Stage</label>
        <div className="flex items-center gap-2">
          <select id={`stage-${lead.id}`} className={input} value={lead.stage} disabled={busy} onChange={(e) => pickStage(e.target.value)}>
            {!config.pipeline_stages.some((s) => s.key === lead.stage) && <option value={lead.stage}>{lead.stage_label}</option>}
            {config.pipeline_stages.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
                {s.kind !== "open" && !s.label.toLowerCase().includes(s.kind) ? ` (${s.kind})` : ""}
              </option>
            ))}
          </select>
          <Badge tone={kindTone}>{lead.stage_kind}</Badge>
        </div>
        {lead.owner_only_stage && lead.stage_kind === "open" && (
          <p className="text-xs text-text-dim">Only a person moves leads out of this stage. The assistant's rules leave it here.</p>
        )}
        {lead.stage_kind === "won" && (
          <p className="text-xs text-success">
            Won {when(lead.won_at)}{lead.won_value ? ` · ₹${Number(lead.won_value).toLocaleString("en-IN")}` : ""}{lead.won_note ? ` · ${lead.won_note}` : ""}
          </p>
        )}
        {lead.stage_kind === "lost" && <p className="text-xs text-danger">Lost {when(lead.lost_at)}{lead.lost_reason ? ` · ${lead.lost_reason}` : ""}</p>}
        {closing && (
          <div className="space-y-2 rounded-ctl border border-border bg-bg-subtle p-3">
            <p className="text-xs text-text">
              {closing.kind === "won"
                ? `Mark as ${stageLabels[closing.stage]}? Only do this once the sale or booking is really confirmed.`
                : `Mark as ${stageLabels[closing.stage]}?`}
            </p>
            {closing.kind === "won" && (
              <input className={input} type="number" min={0} step="0.01" placeholder="Amount (optional), e.g. 4800"
                value={closeValue} onChange={(e) => setCloseValue(e.target.value)} />
            )}
            <input className={input} maxLength={500} placeholder={closing.kind === "won" ? "Note (optional)" : "Why? e.g. Bought elsewhere"}
              value={closeNote} onChange={(e) => setCloseNote(e.target.value)} />
            <div className="flex gap-1.5">
              <Button size="sm" variant="primary" loading={busy}
                onClick={() => void run(async () => {
                  await leadsApi.move(agentId, lead.id, { stage: closing.stage, note: closeNote, won_value: closeValue || undefined });
                  setClosing(null);
                })}>
                Confirm
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setClosing(null)}>Cancel</Button>
            </div>
          </div>
        )}
      </section>

      <section className="space-y-1.5">
        <label className="block text-xs font-medium uppercase tracking-wide text-text-dim" htmlFor={`owner-${lead.id}`}>Looked after by</label>
        <select id={`owner-${lead.id}`} className={input} disabled={busy} value={lead.assigned_user?.id ?? ""}
          onChange={(e) => void run(() => leadsApi.update(agentId, lead.id, e.target.value ? { assigned_user_id: e.target.value } : { unassign: true }))}>
          <option value="">Nobody yet</option>
          {team.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </section>

      {openQs.length > 0 && (
        <section className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-warning">Waiting for you ({openQs.length})</p>
          {openQs.map((q) => (
            <div key={q.id} className="space-y-1.5 rounded-ctl border border-warning/30 bg-warning/5 p-2.5">
              <p className="text-text">{q.question}</p>
              <p className="text-xs text-text-dim">
                {q.reason}{q.times_raised > 1 ? ` · asked ${q.times_raised} times` : ""} · {when(q.last_raised_at)}
                {q.notify_status === "sent" ? " · emailed to you" : ""}
              </p>
              <div className="flex gap-1.5">
                <input className={input} placeholder="What you told them (optional)" maxLength={500}
                  value={resolveNote[q.id] ?? ""} onChange={(e) => setResolveNote({ ...resolveNote, [q.id]: e.target.value })} />
                <Button size="sm" loading={busy} icon={<Check size={13} />}
                  onClick={() => void run(() => inboxApi.resolve(agentId, q.id, resolveNote[q.id] ?? ""))}>Resolved</Button>
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-wide text-text-dim">What we know</p>
        <ul className="space-y-2">
          {lead.fields.map((f) => {
            const src = f.source ? SOURCE[f.source] : null;
            return (
              <li key={f.key} className="rounded-ctl border border-border px-2.5 py-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-text-dim">
                      {f.label}
                      {f.required_to_qualify && <span title="Needed to qualify"> *</span>}
                    </p>
                    {editing !== f.key && <p className="break-words text-text">{show(f.value)}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {src && <span title={src.hint}><Badge tone={src.tone}>{src.label}</Badge></span>}
                    {f.value != null && f.source !== "owner" && editing !== f.key && (
                      <button type="button" title="Confirm this is right" aria-label={`Confirm ${f.label}`}
                        className="rounded p-1 text-text-dim hover:bg-bg-hover hover:text-success"
                        onClick={() => void run(() => leadsApi.update(agentId, lead.id, { confirm: [f.key] }))}>
                        <Check size={14} />
                      </button>
                    )}
                    {editing !== f.key && (
                      <button type="button" title="Edit" aria-label={`Edit ${f.label}`}
                        className="rounded p-1 text-text-dim hover:bg-bg-hover hover:text-text" onClick={() => setEditing(f.key)}>
                        <Pencil size={13} />
                      </button>
                    )}
                  </div>
                </div>
                {editing === f.key && (
                  <FieldEditor field={f} onCancel={() => setEditing(null)}
                    onSave={(v) => void run(async () => {
                      await leadsApi.update(agentId, lead.id, { fields: { [f.key]: v === "" ? null : v } });
                      setEditing(null);
                    })} />
                )}
                {f.suggestion && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 rounded bg-bg-subtle px-2 py-1 text-xs">
                    <Sparkles size={12} className="text-accent" />
                    <span className="text-text-muted">
                      {f.suggestion.note ? f.suggestion.note : "The chat suggests"}: <b className="text-text">{show(f.suggestion.value)}</b>
                    </span>
                    {!f.suggestion.note ? (
                      <button type="button" className="text-success underline" onClick={() => void run(() => leadsApi.update(agentId, lead.id, { accept_suggestions: [f.key] }))}>Use it</button>
                    ) : null}
                    <button type="button" className="text-text-dim underline" onClick={() => void run(() => leadsApi.update(agentId, lead.id, { dismiss_suggestions: [f.key] }))}>Dismiss</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-1.5">
        <p className="text-xs font-medium uppercase tracking-wide text-text-dim">Interested in</p>
        <div className="flex flex-wrap gap-1.5">
          {lead.offerings.length === 0 && <span className="text-xs text-text-dim">Nothing yet.</span>}
          {lead.offerings.map((o) => (
            <span key={o.id} className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs text-text">
              {o.name}
              <button type="button" aria-label={`Remove ${o.name}`} className="text-text-dim hover:text-danger"
                onClick={() => void run(() => leadsApi.update(agentId, lead.id, { offering_ids: lead.offerings.filter((x) => x.id !== o.id).map((x) => x.id) }))}>
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
        {unlinked.length > 0 && (
          <select className={input} value="" aria-label="Add an item"
            onChange={(e) => e.target.value && void run(() => leadsApi.update(agentId, lead.id, { offering_ids: [...lead.offerings.map((x) => x.id), e.target.value] }))}>
            <option value="">+ Add an item from the catalogue</option>
            {unlinked.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        )}
      </section>

      <section className="space-y-1 text-xs text-text-muted">
        <p className="font-medium uppercase tracking-wide text-text-dim">Where they came from</p>
        <p>This lead: {lead.first_campaign ? `campaign “${lead.first_campaign.name}”` : "messaged directly"}</p>
        {lead.current_campaign && lead.current_campaign.id !== lead.first_campaign?.id && <p>Latest visit: campaign “{lead.current_campaign.name}”</p>}
        <p>First ever: {lead.acquisition_campaign ? `campaign “${lead.acquisition_campaign.name}”` : lead.acquisition_source === "direct" ? "messaged directly" : "—"}</p>
      </section>

      <section>
        <button type="button" className="flex items-center gap-1 text-xs font-medium text-text-muted hover:text-text" onClick={() => setShowHistory(!showHistory)}>
          <History size={13} /> History {showHistory ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>
        {showHistory && (
          <ol className="mt-2 space-y-1.5 border-l border-border pl-3">
            {history === null && <li className="text-xs text-text-dim">Loading…</li>}
            {history?.map((a) => (
              <li key={a.id} className="text-xs">
                <span className="text-text">{describe(a, labels, stageLabels)}</span>
                <span className="block text-text-dim">
                  {a.actor === "owner" ? <><UserRound size={10} className="inline" /> {a.actor_name}</> : a.actor === "ai" ? "Assistant" : a.actor === "rule" ? "Your rules" : "System"} · {when(a.at)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

export function NewLeadButton({ agentId, conversationId, onDone }: { agentId: string; conversationId: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!open)
    return (
      <Button size="sm" variant="ghost" icon={<Plus size={13} />} onClick={() => setOpen(true)}>
        Separate opportunity
      </Button>
    );
  return (
    <div className="space-y-1.5 rounded-ctl border border-border p-2.5">
      <p className="text-xs text-text-muted">A second, separate thing this customer wants. New details from the chat go into it from now on.</p>
      <input className={input} autoFocus maxLength={200} placeholder="e.g. Bridal set for her sister" value={title} onChange={(e) => setTitle(e.target.value)} />
      {error && <p className="text-xs text-danger">{error}</p>}
      <div className="flex gap-1.5">
        <Button size="sm" variant="primary" loading={busy} icon={<Plus size={13} />}
          onClick={async () => {
            setBusy(true);
            try {
              await leadsApi.create(agentId, { conversation_id: conversationId, title });
              setOpen(false);
              setTitle("");
              onDone();
            } catch (e) {
              setError(errorText(e, "Could not open it."));
            } finally {
              setBusy(false);
            }
          }}>
          Open lead
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </div>
  );
}
