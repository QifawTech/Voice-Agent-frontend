import { useEffect, useState } from "react";
import { BellOff, Megaphone, Send, ShieldCheck } from "lucide-react";
import Badge from "@/components/shared/Badge";
import Button from "@/components/shared/Button";
import LoadFailed from "@/components/shared/LoadFailed";
import { input } from "@/components/sales/MetaTemplates";
import { when } from "@/components/sales/LeadPanel";
import { chatAutomationApi, consentApi, errorText, newClientId, templatesApi } from "@/api/sales";
import type { ChatAutomation, TemplatePreview } from "@/types/sales";

/**
 * The inbox's view of follow-ups, broadcasts and consent for one chat.
 *
 * The problem: an owner opens Priya's chat and cannot tell whether she
 * agreed to offers, whether a follow-up is about to go out, or why last
 * week's broadcast never reached her. This panel answers all three, in the
 * chat itself.
 */

const STATUS_TONE: Record<string, "neutral" | "info" | "success" | "warning" | "danger"> = {
  scheduled: "info", claimed: "info", sent: "success", pending: "info",
  cancelled: "neutral", skipped: "warning", failed: "danger", uncertain: "warning",
};

export function useChatAutomation(agentId: string, conversationId: string, version: unknown) {
  const [data, setData] = useState<ChatAutomation | null>(null);
  const [failed, setFailed] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let current = true; // an answer for the chat that was open before must not show in this one
    chatAutomationApi.get(agentId, conversationId)
      .then((d) => { if (current) { setData(d); setFailed(false); } })
      .catch(() => { if (current) { setData(null); setFailed(true); } });
    return () => { current = false; };
  }, [agentId, conversationId, version, tick]);
  return { data, failed, reload: () => setTick((t) => t + 1) };
}

export default function ChatAutomationPanel({ agentId, conversationId, version }: { agentId: string; conversationId: string; version: unknown }) {
  const { data, failed, reload } = useChatAutomation(agentId, conversationId, version);
  const [recording, setRecording] = useState(false);
  const [evidence, setEvidence] = useState("");
  const [err, setErr] = useState<string | null>(null);
  if (!data) return failed ? <LoadFailed what="Consent and follow-ups" retry={reload} /> : null;
  const c = data.consent;

  async function record(action: "grant" | "revoke") {
    setErr(null);
    try {
      await consentApi.record(agentId, c.contact_id, { action, evidence });
      setRecording(false);
      setEvidence("");
      reload();
    } catch (e) {
      setErr(errorText(e, "Could not record this."));
    }
  }

  async function resume() {
    try {
      await chatAutomationApi.resumePromotions(agentId, conversationId);
      reload();
    } catch (e) {
      setErr(errorText(e, "Could not turn promotions back on."));
    }
  }

  return (
    <div className="space-y-4 text-xs">
      <div className="space-y-1.5">
        <p className="font-medium uppercase tracking-wide text-text-dim">Offers and promotions</p>
        <p className="flex flex-wrap items-center gap-1.5">
          <Badge tone={c.opted_out ? "danger" : c.marketing ? "success" : "neutral"}
            icon={c.marketing ? <ShieldCheck size={11} /> : c.opted_out ? <BellOff size={11} /> : undefined}>
            {c.label}
          </Badge>
          {c.since && <span className="text-text-dim">since {when(c.since)}{c.source ? ` · ${c.source}` : ""}</span>}
        </p>
        <p className="text-text-dim">Asking a question is not agreeing to offers. Only a clear yes counts.</p>
        {data.promotions_paused_at && (
          <p className="flex flex-wrap items-center gap-2 text-text-muted">
            Promotions paused when a person took over ({when(data.promotions_paused_at)}).
            <Button size="sm" variant="ghost" onClick={resume}>Turn promotions back on</Button>
          </p>
        )}
        {!c.opted_out && (recording ? (
          <div className="space-y-1.5">
            <textarea className={`${input} h-16 text-xs`} value={evidence} onChange={(e) => setEvidence(e.target.value)}
              placeholder="Where and how they agreed, e.g. “Signed the offers form at the counter on 12 Dec”" />
            <div className="flex gap-1.5">
              <Button size="sm" variant="primary" disabled={evidence.trim().length < 10} onClick={() => record("grant")}>Record their yes</Button>
              {c.marketing && <Button size="sm" variant="danger" onClick={() => record("revoke")}>They said no</Button>}
              <Button size="sm" variant="ghost" onClick={() => setRecording(false)}>Close</Button>
            </div>
          </div>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => setRecording(true)}>Record consent…</Button>
        ))}
        {c.history.length > 0 && (
          <details>
            <summary className="cursor-pointer text-text-muted">History ({c.history.length})</summary>
            <ul className="mt-1.5 space-y-1">
              {c.history.slice().reverse().map((h, i) => (
                <li key={i} className="text-text-muted">
                  {when(h.at)} · <b className="text-text">{h.status === "granted" ? "agreed" : "withdrew"}</b> · {h.source}
                  {h.by ? ` · ${h.by}` : ""}{h.evidence ? ` · “${h.evidence}”` : ""}{h.reason ? ` · ${h.reason}` : ""}
                </li>
              ))}
            </ul>
          </details>
        )}
        {err && <p className="text-danger">{err}</p>}
      </div>

      {data.followups.length > 0 && (
        <div className="space-y-1">
          <p className="font-medium uppercase tracking-wide text-text-dim">Follow-ups</p>
          {data.followups.slice(0, 8).map((f) => (
            <p key={f.id} className="text-text-muted">
              <Badge tone={STATUS_TONE[f.status]}>{f.status}</Badge> {f.rule} #{f.attempt} ·{" "}
              {f.status === "scheduled" ? `due ${when(f.due_at)}` : when(f.sent_at ?? f.due_at)}
              {f.replied_at && <Badge tone="success" className="ml-1">{f.reply_match === "exact" ? "replied to this" : "likely replied"}</Badge>}
              {f.reason && f.status !== "sent" && <span className="block text-text-dim">{f.reason}</span>}
            </p>
          ))}
        </div>
      )}
      {data.broadcasts.length > 0 && (
        <div className="space-y-1">
          <p className="font-medium uppercase tracking-wide text-text-dim">Broadcasts</p>
          {data.broadcasts.slice(0, 8).map((b) => (
            <p key={b.id} className="text-text-muted">
              <Megaphone size={11} className="mr-1 inline" />{b.name} · <Badge tone={STATUS_TONE[b.status]}>{b.status}</Badge>
              {b.replied_at && <Badge tone="success" className="ml-1">{b.reply_match === "exact" ? "replied to this" : "likely replied"}</Badge>}
              {b.reason && b.status !== "sent" && <span className="block text-text-dim">{b.reason}</span>}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Shown in place of the reply box once the 24-hour window has closed.
 * The only thing WhatsApp accepts then is an approved template.
 */
export function TemplateSender({ agentId, conversationId, onSent }: { agentId: string; conversationId: string; onSent: (note: string) => void }) {
  const { data, failed, reload } = useChatAutomation(agentId, conversationId, null);
  const [chosen, setChosen] = useState("");
  const [preview, setPreview] = useState<TemplatePreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [clientId, setClientId] = useState(newClientId);

  useEffect(() => {
    setPreview(null);
    if (!chosen) return;
    let current = true;
    templatesApi.preview(agentId, chosen, conversationId)
      .then((p) => { if (current) setPreview(p); })
      .catch((e) => { if (current) setErr(errorText(e, "Could not show the message. Choose the template again.")); });
    return () => { current = false; };
  }, [agentId, chosen, conversationId]);

  if (!data) return failed ? <LoadFailed what="The approved templates" retry={reload} /> : null;
  const options = data.templates;
  const pick = options.find((t) => t.id === chosen);

  async function send() {
    setBusy(true);
    setErr(null);
    try {
      const r = await templatesApi.send(agentId, conversationId, chosen, clientId);
      setClientId(newClientId());
      setChosen("");
      onSent(r.took_over ? "Template queued. You now have this chat; the assistant is paused for this customer." : "Template queued.");
    } catch (e) {
      setErr(errorText(e, "Could not send the template."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2 border-t border-border px-4 py-3">
      <p className="text-xs font-medium text-text">Send a template</p>
      {options.length === 0 ? (
        <p className="text-xs text-text-dim">No template is ready. Set one up under Messages → Meta templates.</p>
      ) : (
        <>
          <select aria-label="Template" className={input} value={chosen} onChange={(e) => setChosen(e.target.value)}>
            <option value="">Choose an approved template…</option>
            {options.map((t) => (
              <option key={t.id} value={t.id} disabled={!t.allowed}>
                {t.name} ({t.language}{t.marketing ? ", promotion" : ""}){t.allowed ? "" : " — needs their consent to offers"}
              </option>
            ))}
          </select>
          {preview && (
            preview.ok && preview.text
              ? <p className="whitespace-pre-wrap rounded-ctl bg-bg-subtle px-3 py-2 text-sm text-text">{preview.text}</p>
              : <p className="text-xs text-danger">{preview.message ?? preview.problems[0]?.message}</p>
          )}
          {pick?.marketing && <p className="text-xs text-text-dim">A promotion: they agreed to offers, so it can go.</p>}
          <Button size="sm" variant="primary" icon={<Send size={13} />} disabled={!chosen || busy || !(preview?.ok)} onClick={send}>
            Send template
          </Button>
        </>
      )}
      {err && <p className="text-xs text-danger">{err}</p>}
    </div>
  );
}
