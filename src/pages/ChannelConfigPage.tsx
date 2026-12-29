import { useEffect, useState, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import {
  MessageCircle,
  Mail,
  Phone,
  Save,
  Send,
  Copy,
  Check,
  Lock,
  RotateCcw,
} from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Button from "@/components/shared/Button";
import Badge from "@/components/shared/Badge";
import Field from "@/components/shared/Field";
import SegmentedControl from "@/components/shared/SegmentedControl";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import { Card, CardBody, CardHeader } from "@/components/shared/Card";
import { listAgents } from "@/api/reminders";
import WhatsAppTemplatesCard from "@/components/reminders/WhatsAppTemplatesCard";
import {
  forgetChannelSettings,
  getAgentConfig,
  saveChannelSettings,
  testChannelSettings,
} from "@/api/agentConfig";
import type {
  ChannelSettings,
  ChannelStatus,
  ConfigChannel,
} from "@/types/agentConfig";

/**
 * Channel config — where reminders are sent *from*.
 *
 * Its own page, apart from Agent config, because the two are set up by
 * different people at different times: the WhatsApp number, email password
 * and caller number are set once, often by whoever handles the business's
 * accounts; how the call sounds is tuned again and again by the owner. On one
 * page, the voice was buried under three long forms.
 *
 * The problem: a reminder from a stranger's number gets ignored. When Amma's
 * clinic sets up her 9pm tablet reminder, the WhatsApp should come from the
 * clinic's number, the email from the clinic's address, and the call should
 * show the clinic's number on her screen. Without this page, every agent
 * sends from the platform's shared details and nobody can change that
 * without editing the server's .env.
 *
 * The same settings serve reminders (Nudge) and payment reminders (Vasool):
 * both are reminders on an agent, and both go through the same engine.
 *
 * Passwords and tokens are write-only. The server stores them encrypted and
 * only ever tells this page whether one is saved, so a blank password box
 * means "keep the saved one", not "delete it".
 */

const inputClass =
  "w-full rounded-ctl border border-border bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-accent";

interface FieldDef {
  name: string;
  label: string;
  hint?: string;
  placeholder?: string;
  /** "choice" draws a segmented control; "select" a dropdown. Both need options. */
  type?: "text" | "number" | "email" | "tel" | "checkbox" | "choice" | "select";
  options?: { value: string; label: string }[];
  secret?: boolean;
  advanced?: boolean;
  /** Only shown, and only sent, while another field has this value. */
  showWhen?: { field: string; is: string };
}

interface ChannelDef {
  channel: ConfigChannel;
  title: string;
  icon: ReactNode;
  blurb: string;
  fields: FieldDef[];
}

const CHANNELS: ChannelDef[] = [
  {
    channel: "whatsapp",
    title: "WhatsApp",
    icon: <MessageCircle size={16} />,
    blurb: "The number your WhatsApp messages arrive from.",
    fields: [
      {
        name: "display_number",
        label: "WhatsApp number",
        type: "tel",
        placeholder: "+91 98410 00000",
        hint: "The number people see. Shown here so you know which one is connected.",
      },
      {
        name: "phone_number_id",
        label: "Phone number ID",
        placeholder: "109876543210987",
        hint: "From Meta Business → WhatsApp → API setup. Not the phone number itself.",
      },
      {
        name: "access_token",
        label: "Access token",
        secret: true,
        hint: "Use a permanent system-user token. Temporary tokens stop working after 24 hours.",
      },
      {
        name: "app_secret",
        label: "App secret",
        secret: true,
        advanced: true,
        hint: "Only if you point your own Meta app's webhook at us, so “Done” taps are trusted.",
      },
      {
        name: "verify_token",
        label: "Webhook verify token",
        secret: true,
        advanced: true,
        hint: "Any phrase you choose. Type the same phrase in Meta when you add the webhook.",
      },
    ],
  },
  {
    channel: "email",
    title: "Email",
    icon: <Mail size={16} />,
    blurb: "The mailbox reminder emails, and your “nobody answered” notices, are sent from.",
    fields: [
      { name: "from_address", label: "From address", type: "email", placeholder: "reminders@yourclinic.in" },
      { name: "from_name", label: "From name", placeholder: "Lotus Clinic" },
      { name: "host", label: "SMTP server", placeholder: "smtp.gmail.com" },
      { name: "port", label: "Port", type: "number", placeholder: "587", hint: "587 for most servers. 465 also works." },
      { name: "username", label: "Username", placeholder: "reminders@yourclinic.in" },
      {
        name: "password",
        label: "Password",
        secret: true,
        hint: "For Gmail, use an app password, not your normal password.",
      },
      { name: "use_tls", label: "Use a secure connection (TLS)", type: "checkbox" },
    ],
  },
  {
    channel: "call",
    title: "Phone calls",
    icon: <Phone size={16} />,
    blurb: "The number that shows on the person's phone when a reminder call rings.",
    fields: [
      {
        name: "line",
        label: "Which phone line calls go out on",
        type: "choice",
        options: [
          { value: "platform", label: "The platform's line" },
          { value: "own", label: "My own line" },
        ],
        hint: "Choose “My own line” if you bought a phone line (a SIP trunk) from a carrier such as VoiceLink, Exotel or Plivo.",
      },
      {
        name: "from_number",
        label: "Caller number",
        type: "tel",
        placeholder: "+91 44 2345 6789",
        hint: "On your own line: the number your carrier gave you. On the platform's line: a number that line is allowed to show, or the carrier rejects the call.",
      },
      {
        name: "sip_address",
        label: "Carrier SIP address",
        placeholder: "sip.yourcarrier.in",
        showWhen: { field: "line", is: "own" },
        hint: "From your carrier's SIP or trunk details. Add the port if they give one, like sip.yourcarrier.in:5060.",
      },
      {
        name: "sip_username",
        label: "SIP username",
        showWhen: { field: "line", is: "own" },
        hint: "Leave blank only if your carrier gave no username and password.",
      },
      {
        name: "sip_password",
        label: "SIP password",
        secret: true,
        showWhen: { field: "line", is: "own" },
      },
      {
        name: "sip_transport",
        label: "Transport",
        type: "select",
        options: [
          { value: "udp", label: "UDP (most carriers)" },
          { value: "tcp", label: "TCP" },
          { value: "tls", label: "TLS (encrypted)" },
        ],
        advanced: true,
        showWhen: { field: "line", is: "own" },
        hint: "Use what your carrier says. UDP if they do not say.",
      },
    ],
  },
];

const STATUS: Record<ChannelStatus, { label: string; tone: "success" | "neutral" | "warning" | "danger" }> = {
  own: { label: "Using your details", tone: "success" },
  platform: { label: "Using platform default", tone: "neutral" },
  off: { label: "Not set up", tone: "warning" },
  broken: { label: "Needs attention", tone: "danger" },
};

/**
 * The clinic's own phone line, if the server has registered it. The id and
 * time are written by the server on save; there is no box to type them into,
 * because the id only exists once the line is registered.
 */
function connectedLine(current: ChannelSettings): { id: string; since: string | null } | null {
  if (current.channel !== "call" || current.values.line !== "own") return null;
  const id = current.values.outbound_trunk_id;
  if (typeof id !== "string" || !id) return null;
  const at = current.values.line_connected_at;
  const since =
    typeof at === "string" && at
      ? new Date(at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
      : null;
  return { id, since };
}

function errorText(e: unknown, fallback: string): string {
  const detail = (e as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg);
  return fallback;
}

export default function ChannelConfigPage() {
  const { slug } = useParams<{ slug: string }>();
  const [agentId, setAgentId] = useState<string | null>(null);
  const [agentName, setAgentName] = useState("");
  const [agentType, setAgentType] = useState<string | null>(null);
  const [channels, setChannels] = useState<ChannelSettings[]>([]);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const agents = await listAgents();
        const agent = agents.find((a) => a.slug === slug);
        if (!agent) {
          if (!cancelled) setError("That agent does not exist.");
          return;
        }
        const config = await getAgentConfig(agent.id);
        if (!cancelled) {
          setAgentId(agent.id);
          setAgentName(agent.name);
          setAgentType(agent.type);
          setChannels(config.channels);
          setWebhookUrl(config.whatsapp_webhook_url);
        }
      } catch {
        if (!cancelled) setError("Could not load this agent's settings.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Channel config"
        // No possessive on the name: agents are called things like "My
        // reminders", and "My reminders's reminders" is what that produced.
        subtitle={
          agentType === "sales"
            ? `The business's own WhatsApp number ${agentName || "this agent"} answers customers from. One number, one sales assistant.`
            : `The WhatsApp number, email address and caller number ${agentName || "this agent"} sends ${
                agentType === "vasool" ? "payment reminders" : "reminders"
              } from.`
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

      {agentId && (
        <div className="space-y-5">
          {/* A sales assistant only answers on WhatsApp. */}
          {CHANNELS.filter((def) => agentType !== "sales" || def.channel === "whatsapp").map((def) => {
            const current = channels.find((c) => c.channel === def.channel);
            if (!current) return null;
            return (
              <ChannelCard
                key={def.channel}
                agentId={agentId}
                def={def}
                current={current}
                webhookUrl={webhookUrl}
                agentType={agentType}
                onSaved={(next) =>
                  setChannels((list) => list.map((c) => (c.channel === next.channel ? next : c)))
                }
              />
            );
          })}

          {/* Re-mounted after a save, so a newly typed Business Account ID is used at once. */}
          {/* Reminder templates. Sales templates arrive with sales phase 5. */}
          {agentType !== "restaurant" && agentType !== "sales" && (
            <WhatsAppTemplatesCard
              key={JSON.stringify(channels.find((c) => c.channel === "whatsapp") ?? null)}
              agentId={agentId}
            />
          )}

          <p className="flex items-start gap-2 text-sm text-text-dim">
            <Lock size={14} className="mt-0.5 shrink-0" />
            Passwords and tokens are encrypted before they are stored, and are never shown
            again — not here, and not to anyone else.
          </p>
        </div>
      )}
    </div>
  );
}

interface CardProps {
  agentId: string;
  def: ChannelDef;
  current: ChannelSettings;
  webhookUrl: string;
  agentType: string | null;
  onSaved: (next: ChannelSettings) => void;
}

type FormValues = Record<string, string | boolean>;

function initialValues(def: ChannelDef, current: ChannelSettings): FormValues {
  const out: FormValues = {};
  for (const f of def.fields) {
    if (f.secret) {
      out[f.name] = "";
    } else if (f.type === "checkbox") {
      out[f.name] = current.values[f.name] !== false;
    } else {
      const v = current.values[f.name];
      out[f.name] = v === null || v === undefined ? "" : String(v);
    }
  }
  return out;
}

function ChannelCard({ agentId, def, current, webhookUrl, agentType, onSaved }: CardProps) {
  // A sales assistant answers on the business's own WhatsApp number. There is
  // no shared platform number for it, so "Platform default" is not a choice.
  const ownOnly = agentType === "sales";
  // Who uses these details, for the messages below.
  const job =
    agentType === "sales" ? "The sales assistant" : agentType === "vasool" ? "Payment reminders" : "Reminders";
  const [useOwn, setUseOwn] = useState(current.is_enabled || ownOnly);
  const [values, setValues] = useState<FormValues>(() => initialValues(def, current));
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testTo, setTestTo] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const status = ownOnly && current.status === "platform" ? STATUS.off : STATUS[current.status];
  const hasSaved =
    current.updated_at !== null;
  const applies = (f: FieldDef) => !f.showWhen || values[f.showWhen.field] === f.showWhen.is;
  const advanced = def.fields.filter((f) => f.advanced && applies(f));
  const visibleFields = def.fields.filter((f) => applies(f) && (!f.advanced || showAdvanced));
  const line = connectedLine(current);

  function set(name: string, value: string | boolean) {
    setValues((v) => ({ ...v, [name]: value }));
  }

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const payload: Record<string, string | number | boolean | null> = {};
      for (const f of def.fields) {
        // A hidden field is left as saved, so switching to the platform's line
        // keeps the carrier details for the day you switch back.
        if (!applies(f)) continue;
        const v = values[f.name];
        if (f.secret) {
          // Blank means "keep the saved one". Only send what was typed.
          if (typeof v === "string" && v.trim()) payload[f.name] = v.trim();
        } else if (f.type === "number") {
          payload[f.name] = v === "" ? null : Number(v);
        } else {
          payload[f.name] = typeof v === "string" ? v.trim() || null : v;
        }
      }
      const saved = await saveChannelSettings(agentId, def.channel, {
        is_enabled: useOwn,
        values: payload,
      });
      onSaved(saved);
      setValues(initialValues(def, saved));
      setMessage({
        ok: true,
        text: !useOwn
          ? `Saved. ${job} use${job.endsWith("s") ? "" : "s"} the platform default; your details are kept for later.`
          : connectedLine(saved)
            ? "Saved, and your phone line is connected to the call server. Use “Send now” on a reminder to ring a real phone and be sure."
            : `Saved. ${job} on this agent now use${job.endsWith("s") ? "" : "s"} your details.`,
      });
    } catch (e) {
      setMessage({ ok: false, text: errorText(e, "Could not save these details.") });
    } finally {
      setSaving(false);
    }
  }

  async function forget() {
    const after = ownOnly
      ? "The sales assistant stops answering on WhatsApp until you add them again."
      : `${job} go back to the platform default.`;
    if (!window.confirm(`Delete your saved ${def.title} details? ${after}`)) {
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const cleared = await forgetChannelSettings(agentId, def.channel);
      onSaved(cleared);
      setUseOwn(ownOnly);
      setValues(initialValues(def, cleared));
      setMessage({ ok: true, text: "Your details were deleted." });
    } catch (e) {
      setMessage({ ok: false, text: errorText(e, "Could not delete these details.") });
    } finally {
      setSaving(false);
    }
  }

  async function test() {
    setTesting(true);
    setMessage(null);
    try {
      const result = await testChannelSettings(agentId, def.channel, testTo || undefined);
      const whose = result.source === "agent" ? " (your details)" : result.source === "platform" ? " (platform default)" : "";
      setMessage({ ok: result.ok, text: result.message + (result.ok ? whose : "") });
    } catch (e) {
      setMessage({ ok: false, text: errorText(e, "The test could not run.") });
    } finally {
      setTesting(false);
    }
  }

  async function copyWebhook() {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked; the URL is still visible to select by hand */
    }
  }

  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <span className="text-text-muted">{def.icon}</span>
            {def.title}
          </span>
        }
        subtitle={def.blurb}
        action={<Badge tone={status.tone}>{status.label}</Badge>}
      />
      <CardBody className="space-y-5">
        {ownOnly ? (
          <p className="text-xs text-text-dim">
            Customers message this number, so it must be the business's own. There is no shared number
            for sales.
          </p>
        ) : (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <SegmentedControl
            aria-label={`Which ${def.title} details to use`}
            value={useOwn ? "own" : "platform"}
            onChange={(v) => setUseOwn(v === "own")}
            options={[
              { value: "platform", label: "Platform default" },
              { value: "own", label: "My own details" },
            ]}
          />
          {!useOwn && (
            <p className="text-xs text-text-dim">
              {current.platform_available
                ? "Sent from the platform's shared details."
                : "The platform has no details for this yet, so this channel is skipped."}
            </p>
          )}
        </div>
        )}

        {current.note && (
          <p className="rounded-ctl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {current.note}
          </p>
        )}

        {useOwn && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {visibleFields.map((f) =>
                f.type === "choice" ? (
                  <div key={f.name} className="sm:col-span-2">
                    <Field label={f.label} hint={f.hint}>
                      <SegmentedControl
                        aria-label={f.label}
                        value={String(values[f.name] ?? "")}
                        onChange={(v) => set(f.name, v)}
                        options={f.options ?? []}
                      />
                    </Field>
                  </div>
                ) : f.type === "select" ? (
                  <Field key={f.name} label={f.label} hint={f.hint}>
                    <select
                      value={String(values[f.name] ?? "")}
                      onChange={(e) => set(f.name, e.target.value)}
                      className={inputClass}
                    >
                      {(f.options ?? []).map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                ) : f.type === "checkbox" ? (
                  <label key={f.name} className="flex items-center gap-2 text-sm text-text-muted sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={values[f.name] === true}
                      onChange={(e) => set(f.name, e.target.checked)}
                      className="h-4 w-4 accent-[var(--color-accent,currentColor)]"
                    />
                    {f.label}
                  </label>
                ) : (
                  <Field key={f.name} label={f.label} hint={f.hint}>
                    <input
                      type={f.secret ? "password" : f.type ?? "text"}
                      autoComplete={f.secret ? "new-password" : "off"}
                      value={String(values[f.name] ?? "")}
                      placeholder={
                        f.secret && current.secrets_saved[f.name]
                          ? "Saved — leave blank to keep it"
                          : f.placeholder
                      }
                      onChange={(e) => set(f.name, e.target.value)}
                      className={inputClass}
                    />
                  </Field>
                ),
              )}
            </div>

            {def.channel === "call" && values.line === "own" && line && (
              <p className="flex items-center gap-2 rounded-ctl border border-success/25 bg-success/10 px-3 py-2 text-sm text-success">
                <Check size={14} className="shrink-0" />
                <span>
                  Connected to the call server
                  {line.since ? ` since ${line.since}` : ""}.{" "}
                  <span className="text-text-dim">Line {line.id}</span>
                </span>
              </p>
            )}

            {advanced.length > 0 && (
              <button
                type="button"
                onClick={() => setShowAdvanced((s) => !s)}
                className="text-xs font-medium text-accent hover:underline"
              >
                {showAdvanced ? "Hide advanced settings" : "Show advanced settings"}
              </button>
            )}

            {def.channel === "whatsapp" && showAdvanced && webhookUrl && (
              <Field label="Webhook URL for your Meta app" hint="Paste this into Meta → WhatsApp → Configuration → Webhook.">
                <div className="flex gap-2">
                  <input readOnly value={webhookUrl} className={inputClass} onFocus={(e) => e.target.select()} />
                  <Button type="button" variant="secondary" onClick={copyWebhook} icon={copied ? <Check size={14} /> : <Copy size={14} />}>
                    {copied ? "Copied" : "Copy"}
                  </Button>
                </div>
              </Field>
            )}
          </>
        )}

        {message && (
          <p
            role="status"
            className={
              message.ok
                ? "rounded-ctl border border-success/25 bg-success/10 px-3 py-2 text-sm text-success"
                : "rounded-ctl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
            }
          >
            {message.text}
          </p>
        )}

        <div className="flex flex-wrap items-end gap-2.5 border-t border-border pt-4">
          <Button variant="primary" onClick={save} loading={saving} icon={<Save size={15} />}>
            Save
          </Button>

          {def.channel === "email" && (
            <input
              type="email"
              aria-label="Send the test email to"
              placeholder="Send test to…"
              value={testTo}
              onChange={(e) => setTestTo(e.target.value)}
              className={`${inputClass} w-auto min-w-[200px] flex-1 sm:flex-none`}
            />
          )}
          <Button
            variant="secondary"
            onClick={test}
            loading={testing}
            disabled={current.status === "off" || (def.channel === "email" && !testTo.trim())}
            icon={<Send size={15} />}
            title="Tests what is saved, not what is typed above"
          >
            {def.channel === "email" ? "Send test" : "Test connection"}
          </Button>

          {hasSaved && (
            <Button variant="ghost" onClick={forget} disabled={saving} icon={<RotateCcw size={14} />} className="sm:ml-auto">
              Delete my details
            </Button>
          )}
        </div>
      </CardBody>
    </Card>
  );
}
