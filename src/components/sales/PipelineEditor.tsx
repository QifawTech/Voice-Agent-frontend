import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from "lucide-react";
import Button from "@/components/shared/Button";
import { Card, CardHeader } from "@/components/shared/Card";
import Field from "@/components/shared/Field";
import { cn } from "@/lib/utils";
import { errorText, saveSalesSettings } from "@/api/sales";
import type { SalesCondition, SalesFieldDef, SalesRule, SalesSettings, SalesStageDef, StageInUse } from "@/types/sales";

/**
 * The business's own pipeline: the stages a lead moves through, the details
 * worth collecting, and the rules that move a lead forward by themselves.
 *
 * The problem it solves: a builder's opportunities go "Site visit" then
 * "Booking confirmed"; a coaching centre's go "Counselling" then "Admission
 * confirmed". One fixed list would fit nobody. So the words, the order and
 * the rules are the owner's, and the engine only knows three kinds: still
 * open, won, lost.
 *
 * Two safety rules hold whatever is typed here: a won stage is only ever set
 * by a person, and a rule never moves a lead backwards or out of a stage
 * marked "only a person".
 */

const input =
  "w-full rounded-ctl border border-border bg-bg-card px-2.5 py-1.5 text-sm text-text outline-none focus:border-border-strong";

const TYPES: { value: string; label: string }[] = [
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "money", label: "Amount (₹)" },
  { value: "date", label: "Date" },
  { value: "choice", label: "One of a list" },
  { value: "multi_choice", label: "Several from a list" },
  { value: "boolean", label: "Yes / no" },
  { value: "phone", label: "Phone" },
  { value: "email", label: "Email" },
];

const ROLES = [
  { value: "", label: "—" },
  { value: "requirements", label: "What they want" },
  { value: "budget", label: "Budget" },
  { value: "expected_date", label: "Expected date" },
];

const OPS: { value: SalesCondition["op"]; label: string }[] = [
  { value: "present", label: "is known" },
  { value: "equals", label: "is" },
  { value: "gte", label: "is at least" },
  { value: "lte", label: "is at most" },
];

function keyFrom(label: string, taken: string[]): string {
  let base = label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 32);
  if (!/^[a-z]/.test(base)) base = `x_${base}`.slice(0, 32);
  let key = base || "item";
  for (let n = 2; taken.includes(key); n++) key = `${base}_${n}`;
  return key;
}

function move<T>(list: T[], i: number, by: number): T[] {
  const j = i + by;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

interface Props {
  agentId: string;
  settings: SalesSettings;
  onSaved: (s: SalesSettings) => void;
}

export default function PipelineEditor({ agentId, settings, onSaved }: Props) {
  const [stages, setStages] = useState<SalesStageDef[]>([]);
  const [fields, setFields] = useState<SalesFieldDef[]>([]);
  const [rules, setRules] = useState<SalesRule[]>([]);
  const [stranded, setStranded] = useState<{ at: number; stages: StageInUse[] } | null>(null);
  const [moveTo, setMoveTo] = useState<Record<string, string>>({});
  const [notify, setNotify] = useState(false);
  const [email, setEmail] = useState("");
  const [pause, setPause] = useState(false);
  const [startReply, setStartReply] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string; at: number } | null>(null);

  useEffect(() => {
    const c = settings.config;
    setStages(c.pipeline_stages.map((s) => ({ ...s })));
    setFields(c.lead_fields.map((f) => ({ ...f, options: f.options ?? [] })));
    setRules((c.qualification_rules ?? []).map((r) => ({ ...r, all: r.all.map((x) => ({ ...x })) })));
    setNotify(Boolean(c.notify_on_escalation));
    setEmail(String(c.notify_email ?? ""));
    setPause(Boolean(c.pause_ai_on_escalation));
    setStartReply(String(c.start_reply ?? ""));
  }, [settings]);

  const setStage = (i: number, patch: Partial<SalesStageDef>) => setStages(stages.map((s, n) => (n === i ? { ...s, ...patch } : s)));
  const setField = (i: number, patch: Partial<SalesFieldDef>) => setFields(fields.map((f, n) => (n === i ? { ...f, ...patch } : f)));
  const setRule = (i: number, patch: Partial<SalesRule>) => setRules(rules.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  const setCond = (ri: number, ci: number, patch: Partial<SalesCondition>) =>
    setRule(ri, { all: rules[ri].all.map((c, n) => (n === ci ? { ...c, ...patch } : c)) });

  async function save(at: number, moves: Record<string, string> = {}) {
    setSaving(true);
    setMessage(null);
    try {
      const next = await saveSalesSettings(agentId, {
        ...settings.config,
        pipeline_stages: stages.map((s) => ({
          key: s.key, label: s.label, kind: s.kind,
          ai_may_set: s.kind === "won" ? false : s.ai_may_set ?? true,
        })),
        lead_fields: fields.map((f) => ({
          ...f,
          role: f.role || null,
          options: f.type === "choice" || f.type === "multi_choice" ? (f.options ?? []).filter(Boolean) : [],
        })),
        qualification_rules: rules.map((r) => ({
          stage: r.stage,
          all: r.all.map((c) => ({
            field: c.field,
            op: c.op,
            value: c.op === "present" ? null : c.op === "gte" || c.op === "lte" ? Number(c.value) : c.value,
          })),
        })),
        notify_on_escalation: notify,
        notify_email: email.trim(),
        pause_ai_on_escalation: pause,
        start_reply: startReply,
      }, moves);
      onSaved(next);
      setStranded(null);
      const moved = Object.keys(moves).length;
      setMessage({ ok: true, text: moved ? "Saved. The leads were moved, and each lead's history says why."
        : "Saved. New details and rules apply from the next customer message.", at });
    } catch (e) {
      // A removed stage still has leads: ask where they go, never drop them.
      const detail = (e as { response?: { status?: number; data?: { detail?: { code?: string; stages?: StageInUse[] } } } })
        .response?.data?.detail;
      if (detail?.code === "stage_in_use" && detail.stages) {
        const first = (kind: string) => stages.find((s) => s.kind === kind)?.key ?? "";
        setStranded({ at, stages: detail.stages });
        setMoveTo(Object.fromEntries(detail.stages.map((x) => [x.stage, first(x.kind)])));
      }
      setMessage({ ok: false, text: errorText(e, "Could not save."), at });
    } finally {
      setSaving(false);
    }
  }

  const openStages = stages.filter((s) => s.kind === "open");
  // Each card has its own Save (they all save the whole pipeline); the
  // result shows beside the button that was pressed.
  const saveRow = (at: number) => (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" icon={<Save size={15} />} loading={saving} onClick={() => void save(at)}>Save</Button>
        {message?.at === at && <p role="status" className={message.ok ? "text-sm text-success" : "text-sm text-danger"}>{message.text}</p>}
      </div>
      {stranded?.at === at && (
        <div className="space-y-2 rounded-ctl border border-warning/30 bg-warning/10 p-3 text-sm">
          <p className="font-medium text-text">Where should these leads go?</p>
          <p className="text-xs text-text-muted">A lead can only move to a stage of the same kind, so an open lead never becomes a sale by itself.</p>
          {stranded.stages.map((x) => (
            <label key={x.stage} className="flex flex-wrap items-center gap-2 text-xs text-text">
              <span>{x.leads} {x.kind} lead{x.leads > 1 ? "s" : ""} in “{x.stage}” go to</span>
              <select className={cn(input, "w-auto min-w-[10rem]")} aria-label={`New stage for leads in ${x.stage}`}
                value={moveTo[x.stage] ?? ""} onChange={(e) => setMoveTo({ ...moveTo, [x.stage]: e.target.value })}>
                {stages.filter((s) => s.kind === x.kind).map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
              {!stages.some((s) => s.kind === x.kind) && <span className="text-danger">Add a {x.kind} stage first.</span>}
            </label>
          ))}
          <Button size="sm" variant="primary" loading={saving}
            disabled={stranded.stages.some((x) => !moveTo[x.stage])}
            onClick={() => void save(at, moveTo)}>Move them and save</Button>
        </div>
      )}
    </div>
  );

  return (
    <>
      <Card className="pb-5">
        <CardHeader title="Stages" subtitle="The steps a lead moves through, in order. New leads start at the first open stage." />
        <div className="space-y-2 px-5 pt-4">
          {stages.map((s, i) => (
            <div key={s.key} className="grid items-center gap-2 rounded-ctl border border-border p-2 sm:grid-cols-[1fr_9rem_auto_auto]">
              <input className={input} aria-label="Stage name" maxLength={60} value={s.label} onChange={(e) => setStage(i, { label: e.target.value })} />
              <select className={input} aria-label="Kind" value={s.kind}
                onChange={(e) => setStage(i, { kind: e.target.value as SalesStageDef["kind"], ai_may_set: e.target.value !== "won" })}>
                <option value="open">Still open</option>
                <option value="won">Won (a sale)</option>
                <option value="lost">Lost</option>
              </select>
              <label className="flex items-center gap-1.5 text-xs text-text-muted" title="The assistant's rules never move a lead into or out of this stage.">
                <input type="checkbox" disabled={s.kind === "won"} checked={s.kind === "won" || s.ai_may_set === false}
                  onChange={(e) => setStage(i, { ai_may_set: !e.target.checked })} />
                Only a person
              </label>
              <div className="flex gap-0.5">
                <button type="button" aria-label="Move up" className="rounded p-1 text-text-dim hover:bg-bg-hover" onClick={() => setStages(move(stages, i, -1))}><ArrowUp size={14} /></button>
                <button type="button" aria-label="Move down" className="rounded p-1 text-text-dim hover:bg-bg-hover" onClick={() => setStages(move(stages, i, 1))}><ArrowDown size={14} /></button>
                <button type="button" aria-label="Remove stage" className="rounded p-1 text-text-dim hover:bg-bg-hover hover:text-danger"
                  onClick={() => { setStages(stages.filter((_, n) => n !== i)); setRules(rules.filter((r) => r.stage !== s.key)); }}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
          <Button size="sm" variant="ghost" icon={<Plus size={13} />}
            onClick={() => setStages([...stages, { key: keyFrom(`stage ${stages.length + 1}`, stages.map((s) => s.key)), label: "New stage", kind: "open", ai_may_set: true }])}>
            Add a stage
          </Button>
          <p className="text-xs text-text-dim">
            A won stage is only ever set by you, never by the assistant. Leads already in a removed stage keep it until you move them.
          </p>
          {saveRow(1)}
        </div>
      </Card>

      <Card className="pb-5">
        <CardHeader title="Details to collect" subtitle="What the assistant notes about each lead from the chat. It never invents a value." />
        <div className="space-y-2 px-5 pt-4">
          {fields.map((f, i) => (
            <div key={f.key} className="space-y-2 rounded-ctl border border-border p-2">
              <div className="grid items-center gap-2 sm:grid-cols-[1fr_9rem_9rem_14rem_auto_auto]">
                <input className={input} aria-label="Detail name" maxLength={80} value={f.label} onChange={(e) => setField(i, { label: e.target.value })} />
                <select className={input} aria-label="Type" value={f.type} onChange={(e) => setField(i, { type: e.target.value })}>
                  {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
                <select className={input} aria-label="Shown as" title="Lets the inbox and the numbers show this as the budget, the date or what they want."
                  value={f.role ?? ""} onChange={(e) => setField(i, { role: (e.target.value || null) as SalesFieldDef["role"] })}>
                  {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
                <select className={input} aria-label="Counts when"
                  title="How sure we must be before this detail counts toward qualifying and the rules. An AI reading is always shown, marked not confirmed."
                  value={f.trust ?? "customer"} onChange={(e) => setField(i, { trust: e.target.value as SalesFieldDef["trust"] })}>
                  <option value="customer">Counts when the customer says it</option>
                  <option value="owner">Counts only once a person confirms</option>
                  <option value="ai">An AI reading is enough</option>
                </select>
                <label className="flex items-center gap-1.5 text-xs text-text-muted" title="A lead is 'qualified' once every detail ticked here is known.">
                  <input type="checkbox" checked={Boolean(f.required_to_qualify)} onChange={(e) => setField(i, { required_to_qualify: e.target.checked })} />
                  Needed to qualify
                </label>
                <button type="button" aria-label="Remove detail" className="rounded p-1 text-text-dim hover:bg-bg-hover hover:text-danger"
                  onClick={() => { setFields(fields.filter((_, n) => n !== i)); setRules(rules.map((r) => ({ ...r, all: r.all.filter((c) => c.field !== f.key) })).filter((r) => r.all.length)); }}>
                  <Trash2 size={14} />
                </button>
              </div>
              {(f.type === "choice" || f.type === "multi_choice") && (
                <input className={input} aria-label="Options, separated by commas" placeholder="Options, separated by commas"
                  value={(f.options ?? []).join(", ")} onChange={(e) => setField(i, { options: e.target.value.split(",").map((x) => x.trim()) })} />
              )}
            </div>
          ))}
          <Button size="sm" variant="ghost" icon={<Plus size={13} />}
            onClick={() => setFields([...fields, { key: keyFrom(`detail ${fields.length + 1}`, fields.map((f) => f.key)), label: "New detail", type: "text", options: [], required_to_qualify: false, role: null }])}>
            Add a detail
          </Button>
          <p className="text-xs text-text-dim">Removing a detail keeps what was already collected on existing leads.</p>
          {saveRow(2)}
        </div>
      </Card>

      <Card className="pb-5">
        <CardHeader title="Move leads forward automatically" subtitle="When every condition holds, the lead moves to that stage. Rules only move forward, and never to a won stage." />
        <div className="space-y-2 px-5 pt-4">
          {rules.length === 0 && <p className="text-sm text-text-dim">No rules: leads stay where they are until you move them.</p>}
          {rules.map((r, ri) => (
            <div key={ri} className="space-y-2 rounded-ctl border border-border p-2.5">
              <div className="flex flex-wrap items-center gap-2 text-sm text-text">
                Move to
                <select className={cn(input, "w-auto min-w-[10rem]")} aria-label="Stage" value={r.stage} onChange={(e) => setRule(ri, { stage: e.target.value })}>
                  {openStages.concat(stages.filter((s) => s.kind === "lost")).map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
                when
                <button type="button" aria-label="Remove rule" className="ml-auto rounded p-1 text-text-dim hover:bg-bg-hover hover:text-danger"
                  onClick={() => setRules(rules.filter((_, n) => n !== ri))}><Trash2 size={14} /></button>
              </div>
              {r.all.map((c, ci) => (
                <div key={ci} className="flex flex-wrap items-center gap-2 pl-4 text-sm">
                  {ci > 0 && <span className="text-xs text-text-dim">and</span>}
                  <select className={cn(input, "w-auto min-w-[10rem]")} aria-label="Detail" value={c.field} onChange={(e) => setCond(ri, ci, { field: e.target.value })}>
                    {fields.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
                  </select>
                  <select className={cn(input, "w-auto min-w-[10rem]")} aria-label="Condition" value={c.op} onChange={(e) => setCond(ri, ci, { op: e.target.value as SalesCondition["op"] })}>
                    {OPS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                  {c.op !== "present" && (
                    <input className={cn(input, "w-40")} aria-label="Value" value={String(c.value ?? "")} onChange={(e) => setCond(ri, ci, { value: e.target.value })} />
                  )}
                  {r.all.length > 1 && (
                    <button type="button" aria-label="Remove condition" className="rounded p-1 text-text-dim hover:text-danger"
                      onClick={() => setRule(ri, { all: r.all.filter((_, n) => n !== ci) })}><Trash2 size={13} /></button>
                  )}
                </div>
              ))}
              {fields.length > 0 && (
                <button type="button" className="pl-4 text-xs text-info underline"
                  onClick={() => setRule(ri, { all: [...r.all, { field: fields[0].key, op: "present" }] })}>+ and another condition</button>
              )}
            </div>
          ))}
          {fields.length > 0 && openStages.length > 0 && (
            <Button size="sm" variant="ghost" icon={<Plus size={13} />}
              onClick={() => setRules([...rules, { stage: openStages[openStages.length > 1 ? 1 : 0].key, all: [{ field: fields[0].key, op: "present" }] }])}>
              Add a rule
            </Button>
          )}
          {saveRow(3)}
        </div>
      </Card>

      <Card className="pb-5">
        <CardHeader title="Questions the assistant cannot answer" subtitle="Each one is shown in Conversations until you mark it resolved." />
        <div className="space-y-4 px-5 pt-4">
          <label className="flex items-start gap-2 text-sm text-text">
            <input type="checkbox" className="mt-1" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
            <span>
              Email me each new question
              <span className="block text-xs text-text-dim">Once per question. Asking again before you resolve it does not send another email. Test chat never emails.</span>
            </span>
          </label>
          {notify && (
            <Field label="Email address">
              <input className={input} type="email" maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
          )}
          <label className="flex items-start gap-2 text-sm text-text">
            <input type="checkbox" className="mt-1" checked={pause} onChange={(e) => setPause(e.target.checked)} />
            <span>
              Pause the assistant in that chat until I reply
              <span className="block text-xs text-text-dim">
                Off: the assistant keeps helping with other questions while yours waits. On: it stops replying to that customer until you resume it.
              </span>
            </span>
          </label>
          <Field label="Reply when a customer says START" hint="Sent when someone who said STOP asks to receive messages again.">
            <textarea className={input} rows={2} maxLength={1000} value={startReply} onChange={(e) => setStartReply(e.target.value)} />
          </Field>
          {saveRow(4)}
        </div>
      </Card>
    </>
  );
}
