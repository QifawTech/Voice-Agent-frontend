import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, RefreshCw, Save } from "lucide-react";
import Button from "@/components/shared/Button";
import Badge from "@/components/shared/Badge";
import Field from "@/components/shared/Field";
import { Card, CardHeader } from "@/components/shared/Card";
import EmptyState from "@/components/shared/EmptyState";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import WhatsAppBubble from "@/components/sales/WhatsAppBubble";
import { errorText, savedMessagesApi, templatesApi } from "@/api/sales";
import type { MetaTemplate, SavedMessage, TemplateButtonAction, TemplateCatalog, TemplatePreview, VariableSource } from "@/types/sales";
import { cn } from "@/lib/utils";

/**
 * Meta templates: the only messages WhatsApp lets a business start.
 *
 * The problem: Priya asked about a silk saree on Monday and went quiet. On
 * Thursday the shop wants to check in. Her 24-hour window closed on Tuesday,
 * so WhatsApp refuses any text the shop writes. It only accepts a template
 * that Meta approved in advance.
 *
 * Templates are written and approved in Meta's WhatsApp Manager. This page
 * reads them, shows which can be used and why not, and lets the owner say
 * what fills each blank ({{1}} = the customer's name, and so on) and what each
 * quick-reply button does. Saved messages are different: the owner's own
 * text, sent only while the window is open.
 */

export const input =
  "w-full rounded-ctl border border-border bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-border-strong";

// Problems that no mapping can fix: not approved, a one-time-passcode
// template, or a part we cannot fill.
const BLOCKING = ["not_approved", "authentication", "unsupported", "not_on_account"];

function statusTone(t: MetaTemplate) {
  if (t.usable) return "success" as const;
  if (t.problems.some((p) => BLOCKING.includes(p.code))) return "danger" as const;
  return "warning" as const;
}

function statusLabel(t: MetaTemplate) {
  if (t.usable) return "Ready";
  if (t.status !== "APPROVED") return t.status.toLowerCase();
  if (t.problems.some((p) => BLOCKING.includes(p.code))) return "Can't be used";
  return "Needs setup";
}

export default function MetaTemplates({ agentId }: { agentId: string }) {
  const [cat, setCat] = useState<TemplateCatalog | null>(null);
  const [saved, setSaved] = useState<SavedMessage[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [vars, setVars] = useState<Record<string, VariableSource>>({});
  const [actions, setActions] = useState<Record<string, TemplateButtonAction>>({});
  const [preview, setPreview] = useState<TemplatePreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saveMsg, setSaveMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Reloads the list; the template being edited stays open, with its
  // preview and the last message, because `selected` is kept.
  async function load() {
    try {
      const [c, s] = await Promise.all([templatesApi.list(agentId), savedMessagesApi.list(agentId)]);
      setCat(c);
      setSaved(s);
    } catch (e) {
      setMsg({ ok: false, text: errorText(e, "Could not load templates.") });
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentId]);

  const current = useMemo(
    () => cat?.templates.find((t) => `${t.name}|${t.language}` === selected) ?? null,
    [cat, selected],
  );

  function pick(t: MetaTemplate | null) {
    setPreview(null);
    setSaveMsg(null);
    if (!t) return setSelected(null);
    setSelected(`${t.name}|${t.language}`);
    setVars(t.mapping?.variables ?? {});
    setActions(t.mapping?.button_actions ?? {});
  }

  async function sync() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await templatesApi.sync(agentId);
      setMsg({ ok: true, text: `Read ${r.templates} templates from Meta, ${r.approved} approved.` });
      await load();
    } catch (e) {
      setMsg({ ok: false, text: errorText(e, "Could not read templates from Meta.") });
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!current) return;
    setBusy(true);
    setSaveMsg(null);
    try {
      const r = await templatesApi.saveMapping(agentId, { name: current.name, language: current.language, variables: vars, button_actions: actions });
      setPreview(await templatesApi.preview(agentId, r.mapping.id));
      setSaveMsg({ ok: true, text: r.usable ? "Saved. This template is ready to use." : "Saved. Some blanks still need a value." });
      await load();
    } catch (e) {
      setSaveMsg({ ok: false, text: errorText(e, "Could not save.") });
    } finally {
      setBusy(false);
    }
  }

  if (!cat) return msg ? <p className="text-sm text-danger">{msg.text}</p> : <LoadingSpinner />;

  return (
    <div className="space-y-4">
      <p className="rounded-ctl bg-bg-subtle px-3 py-2 text-xs text-text-muted">{cat.note}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button icon={<RefreshCw size={14} />} onClick={sync} disabled={busy || !cat.whatsapp_ready}>
          Read templates from Meta
        </Button>
        <span className="text-xs text-text-dim">
          {cat.account ? (cat.synced_at ? `Last read ${new Date(cat.synced_at).toLocaleString()}` : "Not read yet") : null}
          {!cat.whatsapp_ready && (cat.whatsapp_reason || "Connect this business's own WhatsApp number first (Channel config).")}
        </span>
      </div>
      {msg && (
        <p role="status" className={msg.ok ? "flex items-center gap-2 text-sm text-success" : "text-sm text-danger"}>
          {msg.ok && <CheckCircle2 size={15} />} {msg.text}
        </p>
      )}

      {cat.templates.length === 0 ? (
        <EmptyState icon={<AlertTriangle size={22} />} title="No templates yet"
          description="Create templates in Meta's WhatsApp Manager and wait for approval, then press “Read templates from Meta”." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <Card className="overflow-hidden">
            <ul className="divide-y divide-border" aria-label="Meta templates">
              {cat.templates.map((t) => (
                <li key={`${t.name}|${t.language}`}>
                  <button type="button" onClick={() => pick(t)}
                    className={cn("w-full px-4 py-2.5 text-left hover:bg-bg-hover", selected === `${t.name}|${t.language}` && "bg-bg-hover")}>
                    <span className="flex items-center gap-1.5 text-sm font-medium text-text">
                      {t.name} <span className="text-xs font-normal text-text-dim">{t.language}</span>
                    </span>
                    <span className="mt-1 flex flex-wrap gap-1">
                      <Badge tone={statusTone(t)}>{statusLabel(t)}</Badge>
                      {t.category && <Badge tone={t.category === "MARKETING" ? "accent" : "neutral"}>{t.category.toLowerCase()}</Badge>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>

          {!current ? (
            <Card className="p-8 text-center text-sm text-text-dim">Choose a template to see it and set what fills its blanks.</Card>
          ) : (
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
              <Card className="space-y-4 pb-5">
                <CardHeader title={current.name}
                  subtitle={current.category === "MARKETING"
                    ? "A promotion. Sent only to customers who agreed to offers."
                    : "Utility: about something the customer asked for. No marketing in it."} />
                <div className="space-y-4 px-5">
                  {current.problems.map((p) => (
                    <p key={p.code} className="flex gap-2 rounded-ctl border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
                      <AlertTriangle size={14} className="shrink-0" /> {p.message}
                    </p>
                  ))}
                  {current.slots.length === 0 && <p className="text-sm text-text-muted">This template has no blanks to fill.</p>}
                  {current.slots.map((s) => (
                    <SlotEditor key={s.key} slotKey={s.key} label={slotLabel(s.key)} example={s.example} kind={s.kind}
                      value={vars[s.key]} sources={cat.sources} media={cat.media}
                      onChange={(v) => setVars((all) => ({ ...all, [s.key]: v }))} />
                  ))}
                  {current.buttons.some((b) => b.type === "QUICK_REPLY") && (
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-text">When the customer taps a button</p>
                      {current.buttons.map((b, i) => b.type !== "QUICK_REPLY" ? null : (
                        <div key={i} className="grid gap-2 sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)]">
                          <span className="self-center text-sm text-text">“{b.text}”</span>
                          <select aria-label={`Action for ${b.text}`} className={input} value={actions[String(i)]?.type ?? b.default_action ?? "ask_ai"}
                            onChange={(e) => setActions((a) => ({ ...a, [String(i)]: { type: e.target.value } }))}>
                            {cat.button_actions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                          </select>
                          {actions[String(i)]?.type === "send_saved_message" ? (
                            <select aria-label="Saved message" className={`${input} sm:col-start-2`} value={actions[String(i)]?.saved_message_id ?? ""}
                              onChange={(e) => setActions((a) => ({ ...a, [String(i)]: { type: "send_saved_message", saved_message_id: e.target.value } }))}>
                              <option value="">Choose a saved message…</option>
                              {saved.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                            </select>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-3">
                    <Button variant="primary" icon={<Save size={14} />} onClick={save} disabled={busy}>Save</Button>
                    {saveMsg && (
                      <span role="status" className={saveMsg.ok ? "flex items-center gap-1.5 text-sm text-success" : "text-sm text-danger"}>
                        {saveMsg.ok && <CheckCircle2 size={14} />} {saveMsg.text}
                      </span>
                    )}
                  </div>
                </div>
              </Card>
              <div className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wide text-text-dim">
                  {preview?.ok ? "With an example customer" : "As Meta shows it"}
                </p>
                <WhatsAppBubble agentId={agentId} from="business"
                  text={preview?.ok && preview.text ? preview.text : current.example_text}
                  buttons={current.buttons.map((b) => ({ title: b.text }))} />
                {preview && !preview.ok && preview.message && <p className="text-xs text-danger">{preview.message}</p>}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function slotLabel(key: string) {
  const [part, name] = key.split(".");
  if (part === "header") return name === "media" ? "Header picture or file" : `Header blank {{${name}}}`;
  if (part === "button") return `Button ${Number(name) + 1} value`;
  return `Blank {{${name}}}`;
}

function SlotEditor({ slotKey, label, example, kind, value, sources, media, onChange }: {
  slotKey: string; label: string; example: string; kind: string; value?: VariableSource;
  sources: { value: string; label: string }[]; media: { id: string; filename: string }[];
  onChange: (v: VariableSource) => void;
}) {
  const isMedia = slotKey === "header.media" || kind !== "text";
  const v = value ?? { source: isMedia ? "media" : "" };
  return (
    <Field label={label} hint={example ? `Meta's example: “${example}”` : undefined}>
      {isMedia ? (
        <select aria-label={label} className={input} value={v.media_id ?? ""}
          onChange={(e) => onChange({ source: "media", media_id: e.target.value })}>
          <option value="">Choose one of your files…</option>
          {media.map((m) => <option key={m.id} value={m.id}>{m.filename}</option>)}
        </select>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          <select aria-label={`${label} comes from`} className={input} value={v.source}
            onChange={(e) => onChange({ ...v, source: e.target.value })}>
            <option value="">Choose where it comes from…</option>
            {sources.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            <option value="fixed">The same text for everyone</option>
          </select>
          {v.source === "fixed" ? (
            <input aria-label={`${label} text`} className={input} value={v.value ?? ""} placeholder="Text"
              onChange={(e) => onChange({ ...v, value: e.target.value })} />
          ) : (
            <input aria-label={`${label} if missing`} className={input} value={v.fallback ?? ""}
              placeholder="If we don't know it (optional)"
              onChange={(e) => onChange({ ...v, fallback: e.target.value })} />
          )}
        </div>
      )}
    </Field>
  );
}
