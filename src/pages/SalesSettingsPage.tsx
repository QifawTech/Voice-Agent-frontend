import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Save } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Button from "@/components/shared/Button";
import Field from "@/components/shared/Field";
import { Card, CardHeader } from "@/components/shared/Card";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import { useAgentStore } from "@/stores/agentStore";
import {
  applySalesPreset,
  errorText,
  getSalesSettings,
  listSalesPresets,
  saveSalesSettings,
  savedMessagesApi,
} from "@/api/sales";
import type { SalesPreset, SalesSettings, SavedMessage } from "@/types/sales";

/**
 * Sales settings: what this business is called, what it says first, and what
 * it tracks about each enquiry.
 *
 * Nothing on this page is about one industry. A saree shop, a builder and a
 * software firm use the same page; a starter pack fills in the lead fields
 * and stages that fit them, and each can be changed later.
 */

const input =
  "w-full rounded-ctl border border-border bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-border-strong";

export default function SalesSettingsPage() {
  const { slug } = useParams<{ slug: string }>();
  const agent = useAgentStore((s) => s.agents.find((a) => a.slug === slug) ?? null);
  const [settings, setSettings] = useState<SalesSettings | null>(null);
  const [presets, setPresets] = useState<SalesPreset[]>([]);
  const [name, setName] = useState("");
  const [welcome, setWelcome] = useState("");
  const [stopReply, setStopReply] = useState("");
  const [welcomeSaved, setWelcomeSaved] = useState("");
  const [aiEnabled, setAiEnabled] = useState(true);
  const [aiCap, setAiCap] = useState(40);
  const [fallback, setFallback] = useState("");
  const [escalation, setEscalation] = useState("");
  const [instructions, setInstructions] = useState("");
  const [saved, setSaved] = useState<SavedMessage[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  function take(s: SalesSettings) {
    setSettings(s);
    setName(s.config.business?.name ?? "");
    setWelcome(s.config.welcome_message);
    setStopReply(s.config.stop_reply);
    setWelcomeSaved((s.config.welcome_saved_message_id as string) || "");
    setAiEnabled(s.config.ai_enabled);
    setAiCap(Number(s.config.max_ai_replies_per_day ?? 40));
    setFallback(String(s.config.fallback_message ?? ""));
    setEscalation(String(s.config.escalation_message ?? ""));
    setInstructions(s.config.instructions ?? "");
  }

  useEffect(() => {
    if (!agent) return;
    getSalesSettings(agent.id).then(take).catch((e) => setMessage({ ok: false, text: errorText(e, "Could not load settings.") }));
    listSalesPresets().then(setPresets).catch(() => setPresets([]));
    savedMessagesApi.list(agent.id).then(setSaved).catch(() => setSaved([]));
  }, [agent]);

  async function save() {
    if (!agent || !settings) return;
    setSaving(true);
    setMessage(null);
    try {
      const next = await saveSalesSettings(agent.id, {
        ...settings.config,
        business: { ...settings.config.business, name },
        welcome_message: welcome,
        stop_reply: stopReply,
        welcome_saved_message_id: welcomeSaved,
        ai_enabled: aiEnabled,
        max_ai_replies_per_day: aiCap,
        fallback_message: fallback,
        escalation_message: escalation,
        instructions,
      });
      take(next);
      setMessage({ ok: true, text: "Saved. The next customer gets the new welcome." });
    } catch (e) {
      setMessage({ ok: false, text: errorText(e, "Could not save.") });
    } finally {
      setSaving(false);
    }
  }

  async function usePreset(id: string) {
    if (!agent) return;
    setMessage(null);
    try {
      take(await applySalesPreset(agent.id, id));
      setMessage({ ok: true, text: "Starter pack applied. Your business name and messages were kept." });
    } catch (e) {
      setMessage({ ok: false, text: errorText(e, "Could not apply that starter pack.") });
    }
  }

  if (!settings) return message ? <p className="text-sm text-danger">{message.text}</p> : <LoadingSpinner />;
  const preview = welcome
    .replaceAll("{business_name}", name || "your business")
    .replaceAll("{customer_name_comma}", ", Priya")
    .replaceAll("{customer_name}", "Priya");

  return (
    <div className="space-y-6">
      <PageHeader title="Sales settings" subtitle="What customers see first, and what you track about each enquiry." />

      {!settings.whatsapp_ready && (
        <p className="flex items-start gap-2 rounded-ctl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>
            {settings.whatsapp_reason} <Link className="underline" to={`/a/${slug}/channels`}>Open Channel config</Link>. Test chat works without it.
          </span>
        </p>
      )}
      {message && (
        <p role="status" className={message.ok ? "flex items-center gap-2 text-sm text-success" : "text-sm text-danger"}>
          {message.ok && <CheckCircle2 size={15} />} {message.text}
        </p>
      )}

      <Card className="pb-5">
        <CardHeader title="First reply" subtitle="Sent when someone messages for the first time, or after a long gap." />
        <div className="space-y-4 px-5 pt-4">
          <Field label="Business name">
            <input className={input} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field
            label="Welcome with buttons"
            hint="A saved message with reply buttons. Write one on the Saved messages page. The plain text below is used if none is chosen."
          >
            <select className={input} value={welcomeSaved} onChange={(e) => setWelcomeSaved(e.target.value)}>
              <option value="">None: use the plain text below</option>
              {saved.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                  {m.buttons.length ? ` (${m.buttons.length} buttons)` : ""}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Welcome message (plain text)" hint="{business_name} and {customer_name} are filled in for each customer.">
            <textarea className={input} rows={3} maxLength={1000} value={welcome} onChange={(e) => setWelcome(e.target.value)} />
          </Field>
          <p className="rounded-ctl bg-bg-subtle px-3 py-2 text-sm text-text-muted">Priya sees: “{preview}”</p>
          <Field label="Reply when a customer says STOP" hint="Sent once. The customer gets no more marketing from this business.">
            <textarea className={input} rows={2} maxLength={1000} value={stopReply} onChange={(e) => setStopReply(e.target.value)} />
          </Field>
          <Button variant="primary" icon={<Save size={15} />} loading={saving} onClick={() => void save()}>
            Save
          </Button>
        </div>
      </Card>

      <Card className="pb-5">
        <CardHeader
          title="AI replies"
          subtitle="Questions that no saved message or button covers are answered by the AI, using only your catalogue and answers."
        />
        <div className="space-y-4 px-5 pt-4">
          <label className="flex items-start gap-2 text-sm text-text">
            <input type="checkbox" className="mt-1" checked={aiEnabled} onChange={(e) => setAiEnabled(e.target.checked)} />
            <span>
              Let the AI answer questions
              <span className="block text-xs text-text-dim">
                When off, customers get the reply below and the chat waits for you.
              </span>
            </span>
          </label>
          <Field label="Most AI replies per day" hint="A safety limit on cost. After it, customers get the reply below and you are told.">
            <input
              className={input}
              type="number"
              min={1}
              max={500}
              value={aiCap}
              onChange={(e) => setAiCap(Math.max(1, Math.min(500, Number(e.target.value) || 1)))}
            />
          </Field>
          <Field label="Reply when the AI is off, busy or down">
            <textarea className={input} rows={2} maxLength={1000} value={fallback} onChange={(e) => setFallback(e.target.value)} />
          </Field>
          <Field label="Reply when the AI cannot answer for sure" hint="Sent when it does not know, instead of guessing. The question comes to you.">
            <textarea className={input} rows={2} maxLength={1000} value={escalation} onChange={(e) => setEscalation(e.target.value)} />
          </Field>
          <Field label="Extra instructions for the AI (optional)" hint="e.g. “Always suggest a showroom visit.” It still cannot invent prices or promises.">
            <textarea className={input} rows={3} maxLength={4000} value={instructions} onChange={(e) => setInstructions(e.target.value)} />
          </Field>
          <Button variant="primary" icon={<Save size={15} />} loading={saving} onClick={() => void save()}>
            Save
          </Button>
        </div>
      </Card>

      <Card className="pb-5">
        <CardHeader
          title="What you sell, and what you track"
          subtitle="A starter pack sets the details collected about each enquiry and the stages it moves through."
        />
        <div className="grid gap-3 px-5 pt-4 sm:grid-cols-2">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => void usePreset(p.id)}
              className="rounded-ctl border border-border px-3 py-2.5 text-left transition-colors hover:border-border-light hover:bg-bg-hover"
            >
              <p className="text-sm font-medium text-text">{p.title}</p>
              <p className="text-xs text-text-dim">{p.for}</p>
            </button>
          ))}
        </div>
        <div className="grid gap-5 px-5 pt-5 sm:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-text-dim">Details collected</p>
            <ul className="space-y-1 text-sm text-text">
              {settings.config.lead_fields.length === 0 && <li className="text-text-dim">None yet.</li>}
              {settings.config.lead_fields.map((f) => (
                <li key={f.key}>
                  {f.label}
                  {f.required_to_qualify && <span className="text-text-dim"> · needed to qualify</span>}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-text-dim">Stages</p>
            <ol className="space-y-1 text-sm text-text">
              {settings.config.pipeline_stages.map((s) => (
                <li key={s.key}>
                  {s.label}
                  {s.kind === "won" && <span className="text-text-dim"> · confirmed by you, never by the assistant</span>}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </Card>
    </div>
  );
}
