import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CheckCircle2, Clock, Plus, Save, Trash2, X } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Button from "@/components/shared/Button";
import Badge from "@/components/shared/Badge";
import Field from "@/components/shared/Field";
import { Card, CardHeader } from "@/components/shared/Card";
import EmptyState from "@/components/shared/EmptyState";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import SegmentedControl from "@/components/shared/SegmentedControl";
import { DataScopeToggle, TestDataBanner } from "@/components/sales/Stats";
import { input } from "@/components/sales/MetaTemplates";
import { when } from "@/components/sales/LeadPanel";
import { useAgentStore } from "@/stores/agentStore";
import { campaignsApi, errorText, followupsApi, getSalesSettings, savedMessagesApi, templatesApi } from "@/api/sales";
import type {
  Campaign, DataScope, Followup, FollowupRule, FollowupRuleInput, FollowupTrigger, SalesConfig, SavedMessage, TemplateCatalog,
} from "@/types/sales";

/**
 * Follow-ups: the owner's own rules for checking back with customers.
 *
 * The problem: Karthik asked about a 2BHK on Monday and went quiet. Nobody
 * remembered to check back, and by Friday he had bought elsewhere. Every
 * business has a version of this, so the rules are the owner's, not ours:
 * "if nobody replies for a day", "a day before the site visit", "two days
 * before the offer ends".
 *
 * Each rule says what to send: a saved message while the customer's 24-hour
 * window is open, and a Meta-approved template once it has closed. Before
 * every send the scheduler checks again (did they reply, say STOP, did
 * someone take over, has the offer ended) and records why it did not send.
 */

const BLANK: FollowupRuleInput = {
  name: "", enabled: false, trigger: "no_reply", delay_minutes: 1440, date_field: "", at_time: "10:00",
  stages: [], campaign_ids: [], purpose: "service", saved_message_id: null, template_id: null, max_attempts: 1,
  cancel_on_reply: null, confirmed_date_only: true, quiet_start: "", quiet_end: "",
};

const TABS = [
  { value: "scheduled", label: "Scheduled" },
  { value: "sent", label: "Sent" },
  { value: "cancelled", label: "Cancelled" },
  { value: "skipped", label: "Skipped" },
  { value: "failed", label: "Failed" },
  { value: "uncertain", label: "Uncertain" },
] as const;
type Tab = (typeof TABS)[number]["value"];

const DATE_TRIGGERS: FollowupTrigger[] = ["callback_due", "date_approaching"];
const SILENCE_TRIGGERS: FollowupTrigger[] = ["no_reply", "stage_stuck"];

function delayWords(trigger: FollowupTrigger) {
  if (trigger === "no_reply") return "after our last message, with no reply";
  if (trigger === "stage_stuck") return "in the same stage";
  if (trigger === "callback_due") return "after the date they asked for";
  if (trigger === "date_approaching") return "before the date";
  return "before the campaign ends";
}

export default function SalesFollowupsPage() {
  const { slug } = useParams<{ slug: string }>();
  const agent = useAgentStore((s) => s.agents.find((a) => a.slug === slug) ?? null);
  const agentId = agent?.id ?? "";
  const [rules, setRules] = useState<FollowupRule[] | null>(null);
  const [triggers, setTriggers] = useState<{ value: string; label: string }[]>([]);
  const [cfg, setCfg] = useState<SalesConfig | null>(null);
  const [saved, setSaved] = useState<SavedMessage[]>([]);
  const [cat, setCat] = useState<TemplateCatalog | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<FollowupRuleInput>(BLANK);
  const [tab, setTab] = useState<Tab>("scheduled");
  const [data, setData] = useState<DataScope>("real");
  const [items, setItems] = useState<Followup[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function loadRules() {
    const r = await followupsApi.rules(agentId);
    setRules(r.rules);
    setTriggers(r.triggers);
  }

  useEffect(() => {
    if (!agentId) return;
    Promise.all([loadRules(), getSalesSettings(agentId), savedMessagesApi.list(agentId), templatesApi.list(agentId),
      campaignsApi.list(agentId)])
      .then(([, s, m, c, camps]) => { setCfg(s.config); setSaved(m); setCat(c); setCampaigns(camps); })
      .catch((e) => setMsg({ ok: false, text: errorText(e, "Could not load follow-ups.") }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentId]);

  useEffect(() => {
    if (!agentId) return;
    setItems(null);
    setListError(null);
    // "Scheduled" includes ones handed to the worker this minute (claimed), so none seems to vanish.
    followupsApi.list(agentId, { status: tab === "scheduled" ? "scheduled,claimed" : tab, data })
      .then(setItems).catch((e) => setListError(errorText(e, "Could not load this list.")));
  }, [agentId, tab, data, rules]);

  const usableTemplates = useMemo(() => (cat?.templates ?? []).filter((t) => t.usable && t.mapping), [cat]);
  const openStages = (cfg?.pipeline_stages ?? []).filter((s) => s.kind === "open");
  const dateFields = (cfg?.lead_fields ?? []).filter((f) => f.type === "date");
  const chosenTemplate = usableTemplates.find((t) => t.mapping?.id === draft.template_id);

  function open(r: FollowupRule | null) {
    setMsg(null);
    if (!r) {
      setEditing("new");
      setDraft(BLANK);
      return;
    }
    setEditing(r.id);
    const { id: _id, trigger_words: _t, created_at: _c, updated_at: _u, counts: _n, active_since: _s, ...rest } = r;
    setDraft(rest);
  }

  const set = (patch: Partial<FollowupRuleInput>) => setDraft((d) => ({ ...d, ...patch }));

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const body = { ...draft, saved_message_id: draft.saved_message_id || null, template_id: draft.template_id || null };
      const r = editing === "new" ? await followupsApi.createRule(agentId, body) : await followupsApi.updateRule(agentId, editing as string, body);
      await loadRules();
      open(r);
      setMsg({ ok: true, text: r.enabled ? "Saved. The scheduler checks this rule every minute." : "Saved, switched off. Turn it on when you are ready." });
    } catch (e) {
      setMsg({ ok: false, text: errorText(e, "Could not save this rule.") });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!editing || editing === "new") return;
    if (!window.confirm(`Delete “${draft.name}”?`)) return;
    try {
      await followupsApi.deleteRule(agentId, editing);
      setEditing(null);
      await loadRules();
    } catch (e) {
      setMsg({ ok: false, text: errorText(e, "Could not delete.") });
    }
  }

  async function cancelOne(f: Followup) {
    try {
      await followupsApi.cancel(agentId, f.id);
      setItems((all) => (all ?? []).filter((x) => x.id !== f.id));
    } catch (e) {
      setMsg({ ok: false, text: errorText(e, "Could not cancel.") });
    }
  }

  if (!agent || rules === null || !cfg) return msg ? <p className="text-sm text-danger">{msg.text}</p> : <LoadingSpinner />;

  const isDate = DATE_TRIGGERS.includes(draft.trigger);
  const fixedOne = isDate || draft.trigger === "offer_expiring";

  return (
    <div className="space-y-6">
      <PageHeader title="Follow-ups"
        subtitle="Your rules for checking back with customers. Each send is checked again first: a reply, STOP or a takeover stops it."
        actions={<Button variant="primary" icon={<Plus size={15} />} onClick={() => open(null)}>New rule</Button>} />
      {msg && (
        <p role="status" className={msg.ok ? "flex items-center gap-2 text-sm text-success" : "text-sm text-danger"}>
          {msg.ok && <CheckCircle2 size={15} />} {msg.text}
        </p>
      )}

      {rules.length === 0 && editing === null ? (
        <EmptyState icon={<Clock size={22} />} title="No follow-up rules yet"
          description="Start with one: “If a customer hasn't replied for a day, send a gentle check-in.”"
          action={<Button variant="primary" onClick={() => open(null)}>Write the first rule</Button>} />
      ) : (
        <div className="flex flex-wrap gap-2" role="list" aria-label="Follow-up rules">
          {rules.map((r) => (
            <button key={r.id} type="button" role="listitem" onClick={() => open(r)}
              className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm ${editing === r.id ? "border-text bg-text text-white" : "border-border bg-bg-card text-text hover:bg-bg-hover"}`}>
              <span className={`h-2 w-2 rounded-full ${r.enabled ? "bg-success" : "bg-text-dim"}`} aria-hidden />
              {r.name}
              <span className="text-xs opacity-60">· {r.trigger_words}</span>
            </button>
          ))}
        </div>
      )}

      {editing !== null && (
        <Card className="pb-5">
          <CardHeader title={editing === "new" ? "New follow-up rule" : draft.name}
            action={<button type="button" aria-label="Close" onClick={() => setEditing(null)}><X size={16} /></button>} />
          <div className="grid gap-4 px-5 md:grid-cols-2">
            <Field label="Name"><input className={input} value={draft.name} maxLength={120} onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field label="When">
              <select className={input} value={draft.trigger}
                onChange={(e) => {
                  const t = e.target.value as FollowupTrigger;
                  set({ trigger: t, purpose: t === "offer_expiring" ? "marketing" : draft.purpose });
                }}>
                {triggers.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </Field>
            <Field label={`How long ${delayWords(draft.trigger)}`}
              hint={SILENCE_TRIGGERS.includes(draft.trigger)
                ? "At least half an hour. Customers already overdue when you switch this on are not messaged." : undefined}>
              <div className="flex gap-2">
                <input type="number" min={0} step={0.5} className={input} value={Math.round(draft.delay_minutes / 6) / 10}
                  onChange={(e) => set({ delay_minutes: Math.round(Math.max(0, Number(e.target.value) || 0) * 60) })} />
                <span className="self-center text-sm text-text-muted">hours</span>
              </div>
            </Field>
            {isDate && (
              <>
                <Field label="Which date" hint={dateFields.length ? undefined : "Add a date detail under Sales settings → Lead details first."}>
                  <select className={input} value={draft.date_field} onChange={(e) => set({ date_field: e.target.value })}>
                    <option value="">Choose…</option>
                    {dateFields.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
                  </select>
                </Field>
                <Field label="At what time (business time)">
                  <input type="time" className={input} value={draft.at_time} onChange={(e) => set({ at_time: e.target.value })} />
                </Field>
              </>
            )}
            <Field label={draft.trigger === "stage_stuck" ? "In these stages (required)" : "Only for leads in these stages (optional)"}>
              <div className="flex flex-wrap gap-1.5">
                {openStages.map((s) => {
                  const on = draft.stages.includes(s.key);
                  return (
                    <button key={s.key} type="button" aria-pressed={on}
                      onClick={() => set({ stages: on ? draft.stages.filter((x) => x !== s.key) : [...draft.stages, s.key] })}
                      className={`rounded-full border px-2.5 py-1 text-xs ${on ? "border-accent bg-accent/10 text-accent-light" : "border-border text-text-muted"}`}>
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </Field>
            {campaigns.length > 0 && (
              <Field label="Only for customers from these campaigns (optional)">
                <div className="flex flex-wrap gap-1.5">
                  {campaigns.map((c) => {
                    const on = draft.campaign_ids.includes(c.id);
                    return (
                      <button key={c.id} type="button" aria-pressed={on}
                        onClick={() => set({ campaign_ids: on ? draft.campaign_ids.filter((x) => x !== c.id) : [...draft.campaign_ids, c.id] })}
                        className={`rounded-full border px-2.5 py-1 text-xs ${on ? "border-accent bg-accent/10 text-accent-light" : "border-border text-text-muted"}`}>
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </Field>
            )}
            <Field label="What kind of message" hint={draft.purpose === "marketing"
              ? "A promotion: only for customers who agreed to offers, and paused after a person takes over."
              : "About what the customer asked for. No offers in it."}>
              <SegmentedControl<"service" | "marketing"> aria-label="Purpose" value={draft.purpose}
                onChange={(v) => set({ purpose: v })}
                options={[{ value: "service", label: "Service" }, { value: "marketing", label: "Promotion" }]} />
            </Field>
            <Field label="If their 24-hour window is open, send this saved message">
              <select className={input} value={draft.saved_message_id ?? ""} onChange={(e) => set({ saved_message_id: e.target.value || null })}>
                <option value="">None</option>
                {saved.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </Field>
            <Field label="If it has closed, send this Meta template"
              hint={chosenTemplate?.category === "MARKETING" && draft.purpose !== "marketing"
                ? "This is a MARKETING template: mark the rule as a promotion."
                : usableTemplates.length ? "Without one, the follow-up is skipped and the reason recorded." : "Set up a template under Messages → Meta templates."}>
              <select className={input} value={draft.template_id ?? ""} onChange={(e) => set({ template_id: e.target.value || null })}>
                <option value="">None</option>
                {usableTemplates.map((t) => <option key={t.mapping!.id} value={t.mapping!.id}>{t.name} ({t.language}, {(t.category ?? "").toLowerCase()})</option>)}
              </select>
            </Field>
            <Field label="Most times to follow up" hint={fixedOne ? "Date and offer reminders go once." : "Each next one waits until the last was sent."}>
              <input type="number" min={1} max={5} className={input} disabled={fixedOne} value={fixedOne ? 1 : draft.max_attempts}
                onChange={(e) => set({ max_attempts: Math.min(5, Math.max(1, Number(e.target.value) || 1)) })} />
            </Field>
            <Field label="Quiet hours for this rule" hint="Leave empty to use the business's quiet hours. Nothing is sent in this window.">
              <div className="flex items-center gap-2">
                <input type="time" aria-label="Quiet from" className={input} value={draft.quiet_start} onChange={(e) => set({ quiet_start: e.target.value })} />
                <span className="text-text-dim">to</span>
                <input type="time" aria-label="Quiet until" className={input} value={draft.quiet_end} onChange={(e) => set({ quiet_end: e.target.value })} />
              </div>
            </Field>
            <label className="flex items-center gap-2 text-sm text-text">
              <input type="checkbox" checked={draft.cancel_on_reply ?? SILENCE_TRIGGERS.includes(draft.trigger)}
                onChange={(e) => set({ cancel_on_reply: e.target.checked })} />
              Cancel when the customer replies
            </label>
            {draft.trigger === "date_approaching" && (
              <label className="flex items-start gap-2 text-sm text-text">
                <input type="checkbox" className="mt-1" checked={draft.confirmed_date_only}
                  onChange={(e) => set({ confirmed_date_only: e.target.checked })} />
                <span>Only for dates a person has confirmed
                  <span className="block text-xs text-text-dim">
                    A date the customer asked for is a request. Confirm it on the lead. If you untick this, the message says the date is requested, not confirmed.
                  </span>
                </span>
              </label>
            )}
            <label className="flex items-center gap-2 text-sm text-text">
              <input type="checkbox" checked={draft.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
              Switched on
            </label>
          </div>
          <div className="mt-4 flex gap-2 px-5">
            <Button variant="primary" icon={<Save size={14} />} onClick={save} disabled={busy || !draft.name.trim()}>Save</Button>
            {editing !== "new" && <Button variant="danger" icon={<Trash2 size={14} />} onClick={remove}>Delete</Button>}
          </div>
        </Card>
      )}

      <Card className="overflow-hidden">
        <CardHeader title="Follow-ups" subtitle="Every planned follow-up, and what happened to it." />
        <div className="flex flex-wrap items-center gap-2 px-5 pb-3">
          <SegmentedControl<Tab> aria-label="Status" value={tab} onChange={setTab} options={[...TABS]} />
          <DataScopeToggle value={data} onChange={setData} />
        </div>
        <div className="px-5"><TestDataBanner scope={data} /></div>
        {listError ? <p role="alert" className="px-5 py-4 text-sm text-danger">{listError}</p>
          : items === null ? <LoadingSpinner /> : items.length === 0 ? (
          <p className="px-5 py-4 text-sm text-text-dim">Nothing here.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-xs text-text-dim">
              <tr>
                <th className="px-5 py-2 text-left font-normal">Customer</th>
                <th className="text-left font-normal">Rule</th>
                <th className="text-left font-normal">{tab === "scheduled" ? "Due" : "When"}</th>
                <th className="text-left font-normal">{tab === "scheduled" || tab === "sent" ? "Attempt" : "Why"}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((f) => (
                <tr key={f.id} className="border-t border-border align-top">
                  <td className="px-5 py-2">
                    <Link to={`../sales-chats?c=${f.conversation_id}`} relative="path" className="text-text hover:underline">{f.customer}</Link>
                    {f.test_chat && <Badge className="ml-1.5">Test chat</Badge>}
                  </td>
                  <td className="py-2 text-text-muted">{f.rule}</td>
                  <td className="py-2 text-text-muted">{when(tab === "scheduled" ? f.due_at : f.sent_at ?? f.finished_at ?? f.due_at)}</td>
                  <td className="py-2 text-text-muted">
                    {tab === "scheduled" || tab === "sent" ? (
                      <>#{f.attempt}{f.kind ? ` · ${f.kind === "template" ? "template" : "saved message"}` : ""}
                        {f.replied_at && (
                          <Badge tone="success" className="ml-1.5">{f.reply_match === "exact" ? "Replied to this" : "Likely replied"}</Badge>
                        )}
                        {f.status === "claimed" && <Badge tone="info" className="ml-1.5">Being sent</Badge>}
                        {tab === "scheduled" && f.reason && <span className="block text-xs text-text-dim">{f.reason}</span>}</>
                    ) : f.reason}
                  </td>
                  <td className="py-2 pr-5 text-right">
                    {tab === "scheduled" && <Button size="sm" variant="ghost" onClick={() => cancelOne(f)}>Cancel</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
