import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import {
  Archive,
  BarChart3,
  CheckCircle2,
  Copy,
  Download,
  Link2,
  Megaphone,
  Pencil,
  Plus,
  QrCode,
  RotateCcw,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Button from "@/components/shared/Button";
import Field from "@/components/shared/Field";
import Badge from "@/components/shared/Badge";
import EmptyState from "@/components/shared/EmptyState";
import { Card, CardHeader } from "@/components/shared/Card";
import SegmentedControl from "@/components/shared/SegmentedControl";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import LoadFailed from "@/components/shared/LoadFailed";
import { Table, TableWrap, Td, Th } from "@/components/shared/Table";
import WhatsAppBubble from "@/components/sales/WhatsAppBubble";
import { DataScopeToggle, TestDataBanner } from "@/components/sales/Stats";
import { useAgentStore } from "@/stores/agentStore";
import {
  campaignQrUrl,
  campaignsApi,
  errorText,
  getSalesSettings,
  offeringsApi,
  offersApi,
  savedMessagesApi,
} from "@/api/sales";
import {
  CAMPAIGN_SOURCES,
  type Campaign,
  type CampaignAnalytics,
  type DataScope,
  type CampaignInput,
  type CampaignLink,
  type CampaignState,
  type Offer,
  type Offering,
  type SalesConfig,
  type SavedMessage,
} from "@/types/sales";

/**
 * Campaigns: which ad, poster or button brought each customer.
 *
 * The problem: Kanchi Silks runs a Diwali Instagram ad, a shop poster and a
 * website button. Every customer lands in the same WhatsApp chat, so the
 * owner cannot tell which one worked, and ad customers get the same everyday
 * welcome as everyone else.
 *
 * A campaign is a door with a short code ("DIW25"). Its WhatsApp link opens
 * the chat with a message that carries the code; its ad id is recognised from
 * Meta's referral. A customer who arrives through a live campaign gets its
 * welcome, its offers and its AI brief. Everything the dashboard counts comes
 * from real customer messages; opening a link counts nothing.
 */

type Tab = "list" | "performance";
type StateFilter = "all" | CampaignState;

const input =
  "w-full rounded-ctl border border-border bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-border-strong";

const STATE_LABEL: Record<CampaignState, string> = {
  live: "Live",
  not_started: "Not started",
  expired: "Ended",
  inactive: "Paused",
  archived: "Archived",
};
const STATE_TONE: Record<CampaignState, "success" | "info" | "neutral" | "warning"> = {
  live: "success",
  not_started: "info",
  expired: "neutral",
  inactive: "warning",
  archived: "neutral",
};

function toLocal(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function dateRange(c: Pick<Campaign, "starts_at" | "ends_at">) {
  const f = (s: string) => new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  return `${f(c.starts_at)} – ${f(c.ends_at)}`;
}

function blank(objective: string): CampaignInput {
  const start = new Date();
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 30 * 24 * 3600 * 1000);
  return {
    name: "",
    description: "",
    code: "",
    objective,
    source: "instagram_ad",
    source_detail: "",
    ad_ids: [],
    starts_at: start.toISOString(),
    ends_at: end.toISOString(),
    is_active: true,
    prefilled_message: "Hi, I saw your offer",
    welcome_text: "",
    welcome_saved_message_id: null,
    offering_ids: [],
    offer_ids: [],
    ai_instructions: "",
  };
}

function suggestCode(name: string) {
  const letters = name.replace(/[^A-Za-z]/g, "").toUpperCase().slice(0, 4) || "CMP";
  return `${letters}${String(new Date().getFullYear()).slice(2)}`;
}

export default function SalesCampaignsPage() {
  const { slug } = useParams<{ slug: string }>();
  const agent = useAgentStore((s) => s.agents.find((a) => a.slug === slug) ?? null);
  const [tab, setTab] = useState<Tab>("list");
  const [config, setConfig] = useState<SalesConfig | null>(null);
  const [rows, setRows] = useState<Campaign[] | null>(null);
  const [offerings, setOfferings] = useState<Offering[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [saved, setSaved] = useState<SavedMessage[]>([]);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<StateFilter>("all");
  const [editing, setEditing] = useState<Campaign | "new" | null>(null);
  const [sharing, setSharing] = useState<Campaign | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);

  async function load() {
    if (!agent) return;
    const params = filter === "all" ? { q: q || undefined } : { q: q || undefined, state: filter };
    try {
      setRows(await campaignsApi.list(agent.id, params));
      setFailed(false);
    } catch {
      setRows(null);
      setFailed(true);
    }
  }

  useEffect(() => {
    if (!agent) return;
    void (async () => {
      const [s, o, f, m] = await Promise.all([
        getSalesSettings(agent.id),
        offeringsApi.list(agent.id),
        offersApi.list(agent.id),
        savedMessagesApi.list(agent.id),
      ]);
      setConfig(s.config);
      setOfferings(o);
      setOffers(f);
      setSaved(m);
    })().catch(() => setFailed(true));
  }, [agent, tries]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent, q, filter, tries]);

  const again = () => { setFailed(false); setTries((n) => n + 1); };
  if (agent && !config && failed) return <LoadFailed what="Your campaigns" retry={again} />;
  if (!agent || !config) return <LoadingSpinner />;
  const objectives = config.campaign_objectives?.length ? config.campaign_objectives : [{ key: "enquiries", label: "Get enquiries" }];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campaigns"
        subtitle="Give each ad, poster or button its own WhatsApp link, welcome and offers, and see which one brings customers."
        actions={
          tab === "list" && editing === null ? (
            <Button variant="primary" icon={<Plus size={15} />} onClick={() => { setMsg(null); setEditing("new"); }}>
              New campaign
            </Button>
          ) : undefined
        }
      />
      <SegmentedControl<Tab>
        aria-label="Campaign section"
        value={tab}
        onChange={(t) => { setTab(t); setEditing(null); setSharing(null); }}
        options={[
          { value: "list", label: "Campaigns" },
          { value: "performance", label: "Performance" },
        ]}
      />
      {msg && (
        <p role="status" className={msg.ok ? "flex items-center gap-2 text-sm text-success" : "text-sm text-danger"}>
          {msg.ok && <CheckCircle2 size={15} />} {msg.text}
        </p>
      )}

      {tab === "performance" && <Performance agentId={agent.id} />}

      {tab === "list" && editing !== null && (
        <CampaignForm
          agentId={agent.id}
          businessName={config.business.name}
          campaign={editing === "new" ? null : editing}
          objectives={objectives}
          offerings={offerings}
          offers={offers}
          saved={saved}
          onCancel={() => setEditing(null)}
          onSaved={async (c, created) => {
            setEditing(null);
            setMsg({ ok: true, text: created ? `Created “${c.name}”. Its link and QR code are ready below.` : "Saved." });
            await load();
            if (created) setSharing(c);
          }}
        />
      )}

      {tab === "list" && editing === null && (
        <>
          {sharing && <Share agentId={agent.id} campaign={sharing} onClose={() => setSharing(null)} />}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full max-w-xs">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-dim" />
              <input
                className={`${input} pl-9`}
                placeholder="Search name or code"
                aria-label="Search campaigns"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <select className="rounded-ctl border border-border bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-border-strong" aria-label="Status" value={filter} onChange={(e) => setFilter(e.target.value as StateFilter)}>
              <option value="all">All current</option>
              <option value="live">Live</option>
              <option value="not_started">Not started</option>
              <option value="expired">Ended</option>
              <option value="inactive">Paused</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          {!rows && failed ? (
            <LoadFailed what="Your campaigns" retry={again} />
          ) : !rows ? (
            <LoadingSpinner />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={<Megaphone size={20} />}
              title={q || filter !== "all" ? "No campaigns match" : "No campaigns yet"}
              description="A campaign gives an ad, poster or website button its own WhatsApp link with a short code, so you can see who it brings."
            />
          ) : (
            <TableWrap>
              <Table>
                <thead>
                  <tr>
                    <Th>Campaign</Th>
                    <Th>Code</Th>
                    <Th>Status</Th>
                    <Th>Runs</Th>
                    <Th align="right">Enquiries</Th>
                    <Th align="right"> </Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((c) => (
                    <tr key={c.id} className="border-b border-border last:border-0">
                      <Td>
                        <p className="font-medium text-text">{c.name}</p>
                        <p className="text-xs text-text-dim">
                          {c.objective_label} · {CAMPAIGN_SOURCES.find((s) => s.value === c.source)?.label ?? c.source}
                        </p>
                      </Td>
                      <Td><code className="text-xs">{c.code}</code></Td>
                      <Td><Badge tone={STATE_TONE[c.state]}>{STATE_LABEL[c.state]}</Badge></Td>
                      <Td className="whitespace-nowrap text-xs text-text-muted">{dateRange(c)}</Td>
                      <Td className="text-right tabular-nums">{c.enquiries}</Td>
                      <Td className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" aria-label="Link and QR code" icon={<QrCode size={14} />} onClick={() => setSharing(c)} />
                          <Button size="sm" variant="ghost" aria-label="Edit" icon={<Pencil size={14} />} onClick={() => { setMsg(null); setSharing(null); setEditing(c); }} />
                          {c.archived_at ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label="Restore"
                              icon={<RotateCcw size={14} />}
                              onClick={async () => { await campaignsApi.restore(agent.id, c.id); await load(); }}
                            />
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label="Archive"
                              icon={<Archive size={14} />}
                              onClick={async () => {
                                if (!window.confirm(`Archive “${c.name}”? Its code stops working, its history stays.`)) return;
                                await campaignsApi.archive(agent.id, c.id);
                                await load();
                              }}
                            />
                          )}
                          {c.enquiries === 0 && (
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label="Delete"
                              icon={<Trash2 size={14} />}
                              onClick={async () => {
                                if (!window.confirm(`Delete “${c.name}”? Nobody has used it yet.`)) return;
                                try {
                                  await campaignsApi.remove(agent.id, c.id);
                                  if (sharing?.id === c.id) setSharing(null);
                                  await load();
                                } catch (e) {
                                  setMsg({ ok: false, text: errorText(e, "Could not delete it.") });
                                }
                              }}
                            />
                          )}
                        </div>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          )}
        </>
      )}
    </div>
  );
}

// ================================================================ create / edit

function Chips<T extends { id: string }>({
  items,
  selected,
  label,
  onChange,
}: {
  items: T[];
  selected: string[];
  label: (t: T) => string;
  onChange: (ids: string[]) => void;
}) {
  if (!items.length) return <p className="text-xs text-text-dim">None yet. Add them on the Catalogue page.</p>;
  return (
    <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
      {items.map((it) => {
        const on = selected.includes(it.id);
        return (
          <button
            key={it.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? selected.filter((x) => x !== it.id) : [...selected, it.id])}
            className={`rounded-full border px-3 py-1 text-xs ${on ? "border-accent bg-accent/10 text-accent-light" : "border-border text-text-muted"}`}
          >
            {label(it)}
          </button>
        );
      })}
    </div>
  );
}

function CampaignForm({
  agentId,
  businessName,
  campaign,
  objectives,
  offerings,
  offers,
  saved,
  onCancel,
  onSaved,
}: {
  agentId: string;
  businessName: string;
  campaign: Campaign | null;
  objectives: { key: string; label: string }[];
  offerings: Offering[];
  offers: Offer[];
  saved: SavedMessage[];
  onCancel: () => void;
  onSaved: (c: Campaign, created: boolean) => Promise<void>;
}) {
  const [draft, setDraft] = useState<CampaignInput>(() => (campaign ? { ...campaign } : blank(objectives[0].key)));
  const [welcomeMode, setWelcomeMode] = useState<"saved" | "text" | "default">(
    campaign?.welcome_saved_message_id ? "saved" : campaign?.welcome_text ? "text" : "default",
  );
  const [adIds, setAdIds] = useState((campaign?.ad_ids ?? []).join(", "));
  // The code follows the name until the owner types one of their own.
  const [codeTouched, setCodeTouched] = useState(!!campaign);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const used = (campaign?.enquiries ?? 0) > 0;

  const code = draft.code.trim().toUpperCase();
  const prefilled = useMemo(() => {
    const t = draft.prefilled_message.trim() || "Hi";
    return code && !t.toUpperCase().includes(`(${code})`) ? `${t} (${code})` : t;
  }, [draft.prefilled_message, code]);
  const welcomeSaved = saved.find((s) => s.id === draft.welcome_saved_message_id) ?? null;
  const fill = (t: string) =>
    t.replace(/\{customer_name_comma\}/g, ", Priya").replace(/\{customer_name\}/g, "Priya").replace(/\{business_name\}/g, businessName);
  const days = Math.round((new Date(draft.ends_at).getTime() - new Date(draft.starts_at).getTime()) / 86400000);

  async function save() {
    setBusy(true);
    setError(null);
    const body: CampaignInput = {
      ...draft,
      code,
      ad_ids: adIds.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean),
      welcome_saved_message_id: welcomeMode === "saved" ? draft.welcome_saved_message_id : null,
      welcome_text: welcomeMode === "text" ? draft.welcome_text : "",
    };
    try {
      const out = campaign ? await campaignsApi.update(agentId, campaign.id, body) : await campaignsApi.create(agentId, body);
      await onSaved(out, !campaign);
    } catch (e) {
      setError(errorText(e, "Could not save the campaign."));
    } finally {
      setBusy(false);
    }
  }

  const set = <K extends keyof CampaignInput>(k: K, v: CampaignInput[K]) => setDraft((d) => ({ ...d, [k]: v }));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <Card className="space-y-6 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-text">{campaign ? `Edit “${campaign.name}”` : "New campaign"}</h2>
          <Button size="sm" variant="ghost" aria-label="Close" icon={<X size={15} />} onClick={onCancel} />
        </div>

        <section className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" hint="For you. Customers do not see it.">
            <input
              className={input}
              value={draft.name}
              maxLength={120}
              onChange={(e) => {
                const name = e.target.value;
                setDraft((d) => ({ ...d, name, code: codeTouched ? d.code : suggestCode(name) }));
              }}
            />
          </Field>
          <Field
            label="Code"
            hint={used ? "Customers have used this code, so it cannot change." : "3–20 letters and digits, with at least one digit, e.g. DIW25."}
          >
            <input
              className={`${input} font-mono uppercase`}
              value={draft.code}
              maxLength={20}
              disabled={used}
              onChange={(e) => {
                setCodeTouched(true);
                set("code", e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ""));
              }}
            />
          </Field>
          <Field label="Objective" hint="Your own list, in Sales settings.">
            <select className={input} value={draft.objective} onChange={(e) => set("objective", e.target.value)}>
              {objectives.map((o) => (
                <option key={o.key} value={o.key}>{o.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Where it runs">
            <select className={input} value={draft.source} onChange={(e) => set("source", e.target.value)}>
              {CAMPAIGN_SOURCES.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Description (optional)">
              <textarea className={input} rows={2} maxLength={2000} value={draft.description} onChange={(e) => set("description", e.target.value)} />
            </Field>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <Field label="Starts">
            <input type="datetime-local" className={input} value={toLocal(draft.starts_at)} onChange={(e) => e.target.value && set("starts_at", new Date(e.target.value).toISOString())} />
          </Field>
          <Field label="Ends" hint={days > 0 ? `Runs for ${days} day${days === 1 ? "" : "s"}. After this, its welcome and offers stop.` : "Must be after the start."} error={days <= 0 ? "The campaign must end after it starts." : undefined}>
            <input type="datetime-local" className={input} value={toLocal(draft.ends_at)} onChange={(e) => e.target.value && set("ends_at", new Date(e.target.value).toISOString())} />
          </Field>
          <label className="flex items-center gap-2 text-sm text-text">
            <input type="checkbox" checked={draft.is_active} onChange={(e) => set("is_active", e.target.checked)} />
            Switched on (untick to pause it without changing the dates)
          </label>
        </section>

        <section className="space-y-4">
          <Field label="Message the link types for the customer" hint="The code is added in brackets if you leave it out. They can still edit it before sending.">
            <input className={input} maxLength={480} value={draft.prefilled_message} onChange={(e) => set("prefilled_message", e.target.value)} />
          </Field>
          <div className="space-y-2">
            <p className="text-sm text-text-muted">Welcome for customers from this campaign</p>
            <SegmentedControl
              aria-label="Welcome"
              value={welcomeMode}
              onChange={setWelcomeMode}
              options={[
                { value: "saved", label: "A saved message" },
                { value: "text", label: "Plain text" },
                { value: "default", label: "My usual welcome" },
              ]}
            />
            {welcomeMode === "saved" && (
              <select
                className={input}
                aria-label="Saved message"
                value={draft.welcome_saved_message_id ?? ""}
                onChange={(e) => set("welcome_saved_message_id", e.target.value || null)}
              >
                <option value="">Choose a saved message (with its buttons)…</option>
                {saved.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}{s.buttons.length ? ` · ${s.buttons.length} button${s.buttons.length === 1 ? "" : "s"}` : ""}
                  </option>
                ))}
              </select>
            )}
            {welcomeMode === "text" && (
              <textarea
                className={input}
                rows={3}
                maxLength={1024}
                placeholder="Happy Diwali{customer_name_comma}! 20% off silk this week."
                value={draft.welcome_text}
                onChange={(e) => set("welcome_text", e.target.value)}
              />
            )}
          </div>
        </section>

        <section className="space-y-4">
          <Field label="Items this campaign features" hint="The assistant is told about these first. Prices still come from the catalogue.">
            <Chips items={offerings} selected={draft.offering_ids} label={(o) => o.name} onChange={(ids) => set("offering_ids", ids)} />
          </Field>
          <Field label="Offers" hint="An offer marked “Only for a campaign” applies only here, and only while the campaign is live.">
            <Chips
              items={offers}
              selected={draft.offer_ids}
              label={(o) => `${o.name}${o.campaign_only ? " · campaign only" : ""}`}
              onChange={(ids) => set("offer_ids", ids)}
            />
          </Field>
          <Field
            label="Instructions for the assistant (optional)"
            hint="E.g. “Mention free gift wrap. Suggest a store visit.” They never override prices, facts, opt-outs or your business rules."
          >
            <textarea className={input} rows={3} maxLength={2000} value={draft.ai_instructions} onChange={(e) => set("ai_instructions", e.target.value)} />
          </Field>
          <Field label="Meta ad ids (optional)" hint="For click-to-WhatsApp ads: the ad or post id from Ads Manager, separated by commas.">
            <input className={input} value={adIds} onChange={(e) => setAdIds(e.target.value)} />
          </Field>
        </section>

        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        <div className="flex gap-2">
          <Button variant="primary" icon={<Save size={15} />} loading={busy} disabled={!draft.name.trim() || !code || days <= 0} onClick={() => void save()}>
            {campaign ? "Save" : "Create campaign"}
          </Button>
          <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        </div>
      </Card>

      <Card className="h-fit space-y-3 p-4">
        <p className="text-xs font-semibold text-text-dim">WhatsApp preview</p>
        <div className="space-y-2 rounded-ctl bg-[#efeae2] p-3">
          <WhatsAppBubble agentId={agentId} from="customer" text={prefilled} />
          {welcomeMode === "saved" && welcomeSaved ? (
            <WhatsAppBubble
              agentId={agentId}
              from="business"
              text={fill(welcomeSaved.body)}
              buttons={welcomeSaved.buttons}
              linkUrl={welcomeSaved.link_url || null}
            />
          ) : welcomeMode === "text" && draft.welcome_text.trim() ? (
            <WhatsAppBubble agentId={agentId} from="business" text={fill(draft.welcome_text)} />
          ) : (
            <p className="px-2 text-center text-xs text-text-dim">Your usual welcome from Sales settings is sent.</p>
          )}
        </div>
        <p className="text-xs text-text-dim">
          Opening the link sends nothing. The chat only starts, and the campaign only counts, when the customer presses send.
        </p>
      </Card>
    </div>
  );
}

// ================================================================ link and QR

function Share({ agentId, campaign, onClose }: { agentId: string; campaign: Campaign; onClose: () => void }) {
  const [link, setLink] = useState<CampaignLink | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    let url: string | null = null;
    setLink(null);
    setQr(null);
    setError(null);
    void (async () => {
      try {
        const l = await campaignsApi.link(agentId, campaign.id);
        if (!live) return;
        setLink(l);
        if (l.ready) {
          url = await campaignQrUrl(agentId, campaign.id, "svg");
          if (live) setQr(url);
        }
      } catch (e) {
        if (live) setError(errorText(e, "Could not load the link."));
      }
    })();
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [agentId, campaign.id]);

  async function copy() {
    if (!link?.url) return;
    await navigator.clipboard.writeText(link.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function download() {
    const url = await campaignQrUrl(agentId, campaign.id, "png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `campaign-${campaign.code}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  return (
    <Card>
      <CardHeader
        title={`Link and QR code · ${campaign.name}`}
        subtitle={`Code ${campaign.code} · ${STATE_LABEL[campaign.state]}`}
        action={<Button size="sm" variant="ghost" aria-label="Close" icon={<X size={15} />} onClick={onClose} />}
      />
      <div className="grid gap-5 p-5 sm:grid-cols-[1fr_200px]">
        {error ? (
          <p className="text-sm text-danger">{error}</p>
        ) : !link ? (
          <LoadingSpinner />
        ) : (
          <div className="space-y-3">
            {link.ready ? (
              <>
                <Field label="WhatsApp link" hint="Put this behind your ad button, website button or bio link.">
                  <div className="flex gap-2">
                    <input className={`${input} font-mono text-xs`} readOnly value={link.url ?? ""} onFocus={(e) => e.target.select()} />
                    <Button icon={copied ? <CheckCircle2 size={15} /> : <Copy size={15} />} onClick={() => void copy()}>
                      {copied ? "Copied" : "Copy"}
                    </Button>
                  </div>
                </Field>
                <p className="text-xs text-text-dim">
                  Opens a chat with +{link.number}, already typed: “{link.prefilled_text}”
                </p>
              </>
            ) : (
              <p className="flex items-start gap-2 text-sm text-text-muted">
                <Link2 size={15} className="mt-0.5 shrink-0" /> {link.reason}
              </p>
            )}
            {campaign.state !== "live" && (
              <p className="text-xs text-warning">
                This campaign is {STATE_LABEL[campaign.state].toLowerCase()}. Customers using the link now get your usual welcome and no campaign offers.
              </p>
            )}
          </div>
        )}
        <div className="flex flex-col items-center gap-2">
          {qr ? (
            <>
              <img src={qr} alt={`QR code for ${campaign.name}`} className="h-44 w-44 rounded-ctl border border-border bg-white p-1" />
              <Button size="sm" icon={<Download size={14} />} onClick={() => void download()}>
                Download PNG
              </Button>
            </>
          ) : (
            link && !link.ready && <QrCode size={40} className="text-text-dim" />
          )}
        </div>
      </div>
    </Card>
  );
}

// ================================================================ performance

const COLUMNS: { key: keyof CampaignAnalytics["campaigns"][number]; label: string }[] = [
  { key: "enquiries", label: "Enquiries" },
  { key: "unique_customers", label: "Customers" },
  { key: "new_customers", label: "New" },
  { key: "returning_customers", label: "Returning" },
  { key: "engaged_conversations", label: "Engaged" },
  { key: "messages_from_customers", label: "Messages in" },
  { key: "replies_sent", label: "Replies" },
  { key: "needed_human", label: "Needed a person" },
  { key: "ignored_arrivals", label: "Came after it ended" },
  { key: "leads", label: "Leads" },
  { key: "confirmed_conversions", label: "Won (confirmed)" },
];

function Performance({ agentId }: { agentId: string }) {
  const [range, setRange] = useState<"all" | "30" | "7">("all");
  const [scope, setScope] = useState<DataScope>("real");
  const [data, setData] = useState<CampaignAnalytics | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setData(null);
    const since = range === "all" ? undefined : new Date(Date.now() - Number(range) * 86400000).toISOString();
    // Only the newest choice counts: a slow answer for "Test chat" must not
    // appear after the owner has gone back to "Real customers".
    let current = true;
    campaignsApi.analytics(agentId, { since, data: scope })
      .then((d) => { if (current) setData(d); })
      .catch((e) => { if (current) setError(errorText(e, "Could not load performance.")); });
    return () => { current = false; };
  }, [agentId, range, scope]);

  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!data) return <LoadingSpinner />;
  const max = Math.max(1, ...data.campaigns.map((c) => c.enquiries));
  const ranked = [...data.campaigns].sort((a, b) => b.enquiries - a.enquiries);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          aria-label="Period"
          value={range}
          onChange={setRange}
          options={[
            { value: "all", label: "All time" },
            { value: "30", label: "Last 30 days" },
            { value: "7", label: "Last 7 days" },
          ]}
        />
        <DataScopeToggle value={scope} onChange={setScope} />
        <p className="text-xs text-text-dim">{data.note}</p>
      </div>
      <TestDataBanner scope={scope} note={data.data_note} />

      {data.campaigns.length === 0 ? (
        <EmptyState icon={<BarChart3 size={20} />} title="No campaigns yet" description="Create a campaign and share its link. Numbers appear when customers message you through it." />
      ) : (
        <>
          <Card className="space-y-3 p-5">
            <p className="text-sm font-semibold text-text">Enquiries by campaign</p>
            {ranked.map((c) => (
              <div key={c.campaign_id} className="grid grid-cols-[minmax(0,180px)_1fr_40px] items-center gap-3 text-sm">
                <span className="truncate text-text-muted" title={c.name}>{c.name}</span>
                <div className="h-2.5 overflow-hidden rounded-full bg-bg-subtle">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${(c.enquiries / max) * 100}%` }} />
                </div>
                <span className="text-right tabular-nums text-text">{c.enquiries}</span>
              </div>
            ))}
          </Card>

          <TableWrap>
            <Table>
              <thead>
                <tr>
                  <Th>Campaign</Th>
                  {COLUMNS.map((col) => (
                    <Th key={col.key} align="right">
                      <span title={data.definitions[col.key]} className="cursor-help underline decoration-dotted underline-offset-4">
                        {col.label}
                      </span>
                    </Th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...data.campaigns, data.not_from_campaigns].map((c) => (
                  <tr key={c.campaign_id ?? "none"} className="border-b border-border last:border-0">
                    <Td>
                      <p className="font-medium text-text">{c.name}</p>
                      {c.state && <p className="text-xs text-text-dim">{c.code} · {STATE_LABEL[c.state]}</p>}
                    </Td>
                    {COLUMNS.map((col) => (
                      <Td key={col.key} className="text-right tabular-nums">
                        {c.campaign_id === null && ["enquiries", "unique_customers", "new_customers", "returning_customers", "engaged_conversations", "ignored_arrivals"].includes(col.key)
                          ? "—"
                          : ((c[col.key] as number | undefined) ?? 0)}
                      </Td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </>
      )}

      <Card className="p-5">
        <p className="mb-3 text-sm font-semibold text-text">What each number means</p>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          {COLUMNS.map((col) => (
            <div key={col.key}>
              <dt className="font-medium text-text">{col.label}</dt>
              <dd className="text-text-muted">{data.definitions[col.key]}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
