import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Plus, Radio, Save, Send, Users, X } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Button from "@/components/shared/Button";
import Badge from "@/components/shared/Badge";
import Field from "@/components/shared/Field";
import { Card, CardHeader } from "@/components/shared/Card";
import EmptyState from "@/components/shared/EmptyState";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import SegmentedControl from "@/components/shared/SegmentedControl";
import { Tile, TestDataBanner, pct, replyWords } from "@/components/sales/Stats";
import { input } from "@/components/sales/MetaTemplates";
import { when } from "@/components/sales/LeadPanel";
import { useAgentStore } from "@/stores/agentStore";
import { broadcastsApi, campaignsApi, errorText, getSalesSettings, offeringsApi, templatesApi } from "@/api/sales";
import type {
  Broadcast, BroadcastDetail, BroadcastInput, BroadcastPreview, Campaign, DataScope, Offering, SalesConfig, TemplateCatalog,
} from "@/types/sales";

/**
 * Broadcasts: one approved template, sent OUT to customers who agreed to offers.
 *
 * The problem: Kanchi Silks wants to tell its customers about the Pongal
 * sale. Sending to everyone who ever enquired would be spam, and Meta
 * blocks numbers that do it. So a broadcast only reaches people who said yes
 * to offers, never anyone who said STOP, and never someone a person is
 * talking to right now.
 *
 * Before anything goes, the owner sees exactly who gets it, who is left out
 * and why, and what three of them will read. Then they confirm exactly that:
 * those people, that message. Someone who agrees to offers a minute later is
 * not added, and someone who says STOP is skipped. If the template or the
 * settings changed since, the server asks them to look again.
 *
 * Campaigns are the opposite direction (a link or QR code customers use to
 * come IN), so they live on their own page.
 */

const BLANK: BroadcastInput = { name: "", template_id: null, audience: { data: "real" }, per_minute: 30 };

const STATUS_TONE: Record<string, "neutral" | "info" | "success" | "warning" | "danger"> = {
  draft: "neutral", scheduled: "info", sending: "warning", completed: "success", cancelled: "danger",
};

function people(n: number): string {
  return n === 1 ? "1 customer" : `${n} customers`;
}

/** "00:00–00:00" starts and ends at once: there are no quiet hours. */
function sameTimes(range: string): boolean {
  const [from, to] = range.split("–");
  return from === to;
}

export default function SalesBroadcastsPage() {
  const { slug } = useParams<{ slug: string }>();
  const agent = useAgentStore((s) => s.agents.find((a) => a.slug === slug) ?? null);
  const agentId = agent?.id ?? "";
  const [list, setList] = useState<Broadcast[] | null>(null);
  const [note, setNote] = useState("");
  const [cfg, setCfg] = useState<SalesConfig | null>(null);
  const [cat, setCat] = useState<TemplateCatalog | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [offerings, setOfferings] = useState<Offering[]>([]);
  const [openId, setOpenId] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<BroadcastInput>(BLANK);
  const [detail, setDetail] = useState<BroadcastDetail | null>(null);
  const [preview, setPreview] = useState<BroadcastPreview | null>(null);
  const [sendAt, setSendAt] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function loadList() {
    const r = await broadcastsApi.list(agentId);
    setList(r.broadcasts);
    setNote(r.note);
  }

  useEffect(() => {
    if (!agentId) return;
    Promise.all([loadList(), getSalesSettings(agentId), templatesApi.list(agentId), campaignsApi.list(agentId), offeringsApi.list(agentId)])
      .then(([, s, c, camps, offs]) => { setCfg(s.config); setCat(c); setCampaigns(camps); setOfferings(offs); })
      .catch((e) => setMsg({ ok: false, text: errorText(e, "Could not load broadcasts.") }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentId]);

  // A broadcast is always a promotion: only approved MARKETING or UTILITY templates that are ready.
  const usable = useMemo(() => (cat?.templates ?? []).filter((t) => t.usable && t.mapping), [cat]);
  const stages = (cfg?.pipeline_stages ?? []).filter((s) => s.kind === "open");
  const editable = openId === "new" || detail?.status === "draft";

  async function open(b: Broadcast | null) {
    setMsg(null);
    setPreview(null);
    setConfirmed(false);
    setSendAt("");
    if (!b) {
      setOpenId("new");
      setDetail(null);
      setDraft(BLANK);
      return;
    }
    setOpenId(b.id);
    setDraft({ name: b.name, template_id: b.template_id, audience: b.audience, per_minute: b.per_minute });
    setDetail(await broadcastsApi.get(agentId, b.id));
  }

  const aud = (patch: Partial<BroadcastInput["audience"]>) => setDraft((d) => ({ ...d, audience: { ...d.audience, ...patch } }));
  const toggle = (key: "stages" | "campaign_ids" | "offering_ids", v: string) => {
    const now = draft.audience[key] ?? [];
    aud({ [key]: now.includes(v) ? now.filter((x) => x !== v) : [...now, v] });
  };

  async function saveAndPreview() {
    setBusy(true);
    setMsg(null);
    setConfirmed(false);
    try {
      const b = openId === "new" ? await broadcastsApi.create(agentId, draft) : await broadcastsApi.update(agentId, openId as string, draft);
      setOpenId(b.id);
      setDetail(await broadcastsApi.get(agentId, b.id));
      setPreview(await broadcastsApi.preview(agentId, b.id));
      await loadList();
    } catch (e) {
      setMsg({ ok: false, text: errorText(e, "Could not save this broadcast.") });
    } finally {
      setBusy(false);
    }
  }

  async function schedule() {
    if (!preview?.preview_token || !openId || openId === "new") return;
    setBusy(true);
    setMsg(null);
    try {
      const b = await broadcastsApi.schedule(agentId, openId, {
        confirm: confirmed, preview_token: preview.preview_token, expected_recipients: preview.eligible, send_at: sendAt ? new Date(sendAt).toISOString() : null,
      });
      setMsg({ ok: true, text: `Scheduled for ${people(b.scheduled_now ?? b.confirmed_recipients ?? 0)}${b.scheduled_at ? `, ${when(b.scheduled_at)}` : ""}.`
        + (b.skipped_now ? ` ${b.skipped_now} from your preview no longer qualify and were left out.` : "") });
      setDetail(await broadcastsApi.get(agentId, openId));
      setPreview(null);
      await loadList();
    } catch (e) {
      setMsg({ ok: false, text: errorText(e, "Could not schedule.") });
      // The template, settings or people may have changed: show the new preview.
      setPreview(await broadcastsApi.preview(agentId, openId).catch(() => null));
      setConfirmed(false);
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    if (!openId || openId === "new") return;
    if (!window.confirm("Cancel this broadcast? Anything not yet sent will be stopped.")) return;
    try {
      const b = await broadcastsApi.cancel(agentId, openId);
      setMsg({ ok: true, text: b.note ?? "Cancelled." });
      setDetail(await broadcastsApi.get(agentId, openId));
      await loadList();
    } catch (e) {
      setMsg({ ok: false, text: errorText(e, "Could not cancel.") });
    }
  }

  if (!agent || list === null || !cfg) return msg ? <p className="text-sm text-danger">{msg.text}</p> : <LoadingSpinner />;
  const st = detail?.stats;

  return (
    <div className="space-y-6">
      <PageHeader title="Broadcasts"
        subtitle="One approved template, sent to customers who agreed to offers. You see who gets it, and confirm, before anything goes."
        actions={<Button variant="primary" icon={<Plus size={15} />} onClick={() => open(null)}>New broadcast</Button>} />
      <p className="rounded-ctl bg-bg-subtle px-3 py-2 text-xs text-text-muted">{note}</p>
      {msg && (
        <p role="status" className={msg.ok ? "flex items-center gap-2 text-sm text-success" : "text-sm text-danger"}>
          {msg.ok && <CheckCircle2 size={15} />} {msg.text}
        </p>
      )}

      {list.length === 0 && openId === null ? (
        <EmptyState icon={<Radio size={22} />} title="No broadcasts yet"
          description="A broadcast sends one Meta-approved template to customers who agreed to hear about offers."
          action={<Button variant="primary" onClick={() => open(null)}>Plan the first one</Button>} />
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="text-xs text-text-dim">
              <tr><th className="px-5 py-2 text-left font-normal">Broadcast</th><th className="text-left font-normal">Status</th>
                <th className="font-normal">Sent</th><th className="font-normal">Replied</th><th className="font-normal">Unsubscribed</th></tr>
            </thead>
            <tbody>
              {list.map((b) => (
                <tr key={b.id} className={`cursor-pointer border-t border-border hover:bg-bg-hover ${openId === b.id ? "bg-bg-hover" : ""}`} onClick={() => open(b)}>
                  <td className="px-5 py-2 text-text">{b.name}<span className="block text-xs text-text-dim">{b.template ?? "No template yet"}{b.audience.data === "test" ? " · Test chat" : ""}</span></td>
                  <td><Badge tone={STATUS_TONE[b.status]}>{b.status}</Badge></td>
                  <td className="text-center">{b.stats?.sent ?? 0}</td>
                  <td className="text-center">{b.stats?.replied ?? 0}</td>
                  <td className="text-center">{b.stats?.unsubscribed ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {openId !== null && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Card className="pb-5">
            <CardHeader title={openId === "new" ? "New broadcast" : draft.name}
              subtitle={detail && detail.status !== "draft" ? `Confirmed by ${detail.confirmed_by ?? "—"} for ${people(detail.confirmed_recipients ?? 0)}.` : undefined}
              action={<button type="button" aria-label="Close" onClick={() => setOpenId(null)}><X size={16} /></button>} />
            <fieldset disabled={!editable} className="grid gap-4 px-5">
              <Field label="Name"><input className={input} value={draft.name} maxLength={120} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
              <Field label="Approved template" hint={usable.length ? undefined : "Set up a template under Messages → Meta templates first."}>
                <select className={input} value={draft.template_id ?? ""} onChange={(e) => setDraft({ ...draft, template_id: e.target.value || null })}>
                  <option value="">Choose…</option>
                  {usable.map((t) => <option key={t.mapping!.id} value={t.mapping!.id}>{t.name} ({t.language}, {(t.category ?? "").toLowerCase()})</option>)}
                </select>
              </Field>
              <Field label="Who" hint="Real customers and Test chat are never mixed.">
                <SegmentedControl<DataScope> aria-label="Whose chats" value={draft.audience.data} onChange={(v) => aud({ data: v })}
                  options={[{ value: "real", label: "Real customers" }, { value: "test", label: "Test chat" }]} />
              </Field>
              <Chips label="Lead stage (any, if none chosen)" items={stages.map((s) => ({ id: s.key, name: s.label }))}
                chosen={draft.audience.stages ?? []} onToggle={(v) => toggle("stages", v)} />
              <Chips label="Came from campaign (any, if none chosen)" items={campaigns.map((c) => ({ id: c.id, name: c.name }))}
                chosen={draft.audience.campaign_ids ?? []} onToggle={(v) => toggle("campaign_ids", v)} />
              <Chips label="Interested in (any, if none chosen)" items={offerings.slice(0, 30).map((o) => ({ id: o.id, name: o.name }))}
                chosen={draft.audience.offering_ids ?? []} onToggle={(v) => toggle("offering_ids", v)} />
              <Field label="Speed" hint="Messages a minute. Slower is kinder to your WhatsApp quality rating.">
                <input type="number" min={1} max={600} className={input} value={draft.per_minute}
                  onChange={(e) => setDraft({ ...draft, per_minute: Math.min(600, Math.max(1, Number(e.target.value) || 1)) })} />
              </Field>
            </fieldset>
            <div className="mt-4 flex flex-wrap gap-2 px-5">
              {editable && <Button variant="primary" icon={<Users size={14} />} onClick={saveAndPreview} disabled={busy || !draft.name.trim()}>Save and see who gets it</Button>}
              {detail && (detail.status === "scheduled" || detail.status === "sending") && <Button variant="danger" onClick={cancel}>Cancel broadcast</Button>}
            </div>
          </Card>

          <div className="space-y-4">
            {preview && editable && (
              <Card className="space-y-3 p-5">
                <TestDataBanner scope={preview.data} note={preview.data_note} />
                {preview.template_problem && (
                  <p className="flex gap-2 rounded-ctl border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
                    <AlertTriangle size={14} className="shrink-0" /> {preview.template_problem.message}
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2.5">
                  <Tile label="Will get it" value={preview.eligible} hint={`of ${preview.matched} matching`} />
                  <Tile label="Left out" value={preview.matched - preview.eligible} />
                </div>
                {preview.excluded.length > 0 && (
                  <ul className="space-y-1 text-xs text-text-muted">
                    {preview.excluded.map((e) => <li key={e.code}><b className="text-text">{e.count}</b> · {e.reason}</li>)}
                  </ul>
                )}
                {preview.recipients.slice(0, 3).map((r) => (
                  <div key={r.contact_id} className="rounded-ctl border border-border bg-bg-subtle p-3 text-sm">
                    <p className="text-xs text-text-dim">{r.customer} will read:</p>
                    <p className="whitespace-pre-wrap text-text">{r.text}</p>
                  </div>
                ))}
                <p className="text-xs text-text-dim">
                  Up to {preview.throttle.per_minute} a minute · no more than {preview.throttle.daily_limit} automatic messages a day per customer · {sameTimes(preview.throttle.quiet_hours) ? "no quiet hours are set" : `nothing during quiet hours (${preview.throttle.quiet_hours})`}.
                  Everyone is checked again just before their message goes.
                </p>
                <Field label="When" hint="Leave empty to start now.">
                  <input type="datetime-local" className={input} value={sendAt} onChange={(e) => setSendAt(e.target.value)} />
                </Field>
                <label className="flex items-start gap-2 text-sm text-text">
                  <input type="checkbox" className="mt-1" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} disabled={!preview.eligible} />
                  I confirm sending this message to {preview.eligible === 1 ? "this 1 customer" : `these ${preview.eligible} customers`}, who agreed to hear about offers. Nobody else is added later; anyone who no longer qualifies is skipped.
                </label>
                <Button variant="primary" icon={<Send size={14} />} onClick={schedule}
                  disabled={busy || !confirmed || !preview.eligible || !preview.preview_token}>
                  {sendAt ? "Schedule" : "Start sending"}
                </Button>
              </Card>
            )}

            {detail && detail.status !== "draft" && st && (
              <Card className="space-y-3 p-5">
                <p className="text-sm font-semibold text-text">Delivery</p>
                {detail.confirmed?.template && (
                  <details className="text-xs text-text-muted">
                    <summary className="cursor-pointer">What was confirmed</summary>
                    <p className="mt-1.5 whitespace-pre-wrap rounded-ctl bg-bg-subtle px-3 py-2">{detail.confirmed.template.body}</p>
                  </details>
                )}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <Tile label="Sent" value={st.sent} hint={`${st.pending} waiting`} />
                  <Tile label="Delivered" value={st.delivered} />
                  <Tile label="Read" value={st.read} hint="when read receipts are on" />
                  <Tile label="Replied" value={st.replied} hint={`${pct(st.sent ? st.replied / st.sent : null)} · ${replyWords(st.replied_exact, st.replied_inferred)}`}
                    def="Exact: they answered this very message (WhatsApp tells us). Likely: it was the last thing you had sent them, within 7 days. One reply counts for one message only." />
                  <Tile label="Unsubscribed" value={st.unsubscribed} hint="within 7 days" />
                  <Tile label="Failed" value={st.failed} />
                  <Tile label="Uncertain" value={st.uncertain} hint="never resent" />
                  <Tile label="Skipped" value={st.skipped} hint="checked again at send" />
                </div>
                {st.skipped_reasons.length > 0 && (
                  <ul className="space-y-1 text-xs text-text-muted">
                    {st.skipped_reasons.map((r) => <li key={r.code}><b className="text-text">{r.count}</b> · {r.reason}</li>)}
                  </ul>
                )}
                <table className="w-full text-xs">
                  <thead className="text-text-dim"><tr><th className="py-1 text-left font-normal">Customer</th><th className="text-left font-normal">Status</th><th className="text-left font-normal">Note</th></tr></thead>
                  <tbody>
                    {detail.recipients.slice(0, 200).map((r) => (
                      <tr key={r.id} className="border-t border-border">
                        <td className="py-1.5 text-text">{r.customer}</td>
                        <td><Badge tone={r.status === "sent" ? "success" : r.status === "pending" ? "neutral" : "warning"}>
                          {r.replied_at ? (r.reply_match === "exact" ? "replied to this" : "likely replied") : r.read_at ? "read" : r.delivered_at ? "delivered" : r.status}</Badge></td>
                        <td className="text-text-muted">{r.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {detail.recipients.length > 200 && <p className="text-xs text-text-dim">The first 200 of {detail.recipients.length} are shown.</p>}
              </Card>
            )}
            {!preview && editable && openId !== "new" && (
              <Card className="p-5 text-sm text-text-dim"><Save size={14} className="mr-1 inline" /> Save to see who gets it.</Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Chips({ label, items, chosen, onToggle }: { label: string; items: { id: string; name: string }[]; chosen: string[]; onToggle: (id: string) => void }) {
  if (!items.length) return null;
  return (
    <Field label={label}>
      <div className="flex flex-wrap gap-1.5">
        {items.map((i) => {
          const on = chosen.includes(i.id);
          return (
            <button key={i.id} type="button" aria-pressed={on} onClick={() => onToggle(i.id)}
              className={`rounded-full border px-2.5 py-1 text-xs ${on ? "border-accent bg-accent/10 text-accent-light" : "border-border text-text-muted"}`}>
              {i.name}
            </button>
          );
        })}
      </div>
    </Field>
  );
}
