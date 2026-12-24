import { Link } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Clock, MessageCircle } from "lucide-react";
import Badge from "@/components/shared/Badge";
import type { WhatsAppPreview, WhatsAppStagePreview } from "@/types/reminder";

/**
 * What WhatsApp will actually send for this reminder, as the owner types.
 *
 * The problem: a WhatsApp reminder can only use a template Meta approved, so
 * the message is not the title the owner typed. A passport warning nine months
 * early goes out as Meta's approved sentence with three blanks filled in, or
 * not at all if no approved template fits. The owner should see that here,
 * before saving, not find out from a missed reminder.
 *
 * The server builds this with the same resolver real delivery uses. Nothing is
 * saved or sent.
 */

interface Props {
  preview: WhatsAppPreview | null;
  loading: boolean;
  error: string | null;
  /** Whether WhatsApp is in this reminder's ladder at all. */
  inLadder: boolean;
  /** Why the preview cannot run yet, e.g. "add a date". */
  waitingFor: string | null;
  channelsLink: string;
}

const STAGE_LABEL: Record<string, string> = {
  advance: "Advance warning",
  due: "On the day",
  overdue: "Follow-up",
};

const WHY_SOURCE: Record<string, string> = {
  user: "your reason",
  preset: "the preset's default reason",
  intent: "the general default reason",
};

function when(local: string): string {
  return local.replace("T", " ").slice(0, 16);
}

function StageCard({ stage }: { stage: WhatsAppStagePreview }) {
  return (
    <div className="rounded-ctl border border-border p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-text">{STAGE_LABEL[stage.stage] ?? stage.stage}</span>
        <span className="inline-flex items-center gap-1 text-xs text-text-dim">
          <Clock size={12} /> first one {when(stage.sends_at_local)}
        </span>
        {stage.sendable ? (
          <>
            <Badge tone="success" icon={<CheckCircle2 size={11} />} className="normal-case">
              {stage.template} · {stage.language}
            </Badge>
            {stage.category && stage.category !== "UTILITY" && (
              <Badge tone="warning">{stage.category}</Badge>
            )}
          </>
        ) : (
          <Badge tone="danger" className="normal-case">not sent on WhatsApp</Badge>
        )}
      </div>

      {stage.sendable && stage.message ? (
        <div className="max-w-md rounded-lg rounded-tl-none bg-success/10 px-3 py-2 text-sm text-text">
          <p className="whitespace-pre-line">{stage.message}</p>
          {stage.buttons.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5 border-t border-border pt-2">
              {stage.buttons.map((b) => (
                <span
                  key={b}
                  className="rounded-full border border-border bg-bg-card px-2.5 py-0.5 text-xs text-accent"
                >
                  {b}
                </span>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-sm text-danger">{stage.reason}</p>
          {stage.prepared && (
            <div className="max-w-md rounded-lg border border-dashed border-border px-3 py-2 text-sm text-text-dim">
              <p className="mb-1 text-[11px] uppercase tracking-wide">
                Prepared wording ({stage.prepared.template}), waiting for Meta
              </p>
              <p className="whitespace-pre-line">{stage.prepared.message}</p>
            </div>
          )}
        </div>
      )}

      {stage.why_this_reminder && stage.why_source && (
        <p className="mt-2 text-xs text-text-dim">
          Reason in the message comes from {WHY_SOURCE[stage.why_source] ?? stage.why_source}.
        </p>
      )}

      {stage.warnings.length > 0 && (
        <ul className="mt-2 space-y-1">
          {stage.warnings.map((w) => (
            <li key={w} className="flex gap-1.5 text-xs text-warning">
              <AlertTriangle size={12} className="mt-0.5 shrink-0" />
              <span>{w}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function WhatsAppPreviewPanel({
  preview,
  loading,
  error,
  inLadder,
  waitingFor,
  channelsLink,
}: Props) {
  return (
    <section className="rounded-xl border border-border bg-bg-card p-5">
      <div className="mb-1 flex items-center gap-2">
        <MessageCircle size={16} className="text-success" />
        <h2 className="text-sm font-semibold text-text">What WhatsApp will send</h2>
        {loading && <span className="text-xs text-text-dim">updating…</span>}
      </div>
      <p className="mb-4 text-xs text-text-dim">
        Built by the same code that sends, using Meta's real approvals. Nothing is saved or sent.
        {!inLadder && " WhatsApp is not in this reminder's ladder, so this is for reference only."}
      </p>

      {waitingFor ? (
        <p className="text-sm text-text-muted">To see it, {waitingFor}.</p>
      ) : error ? (
        <p className="text-sm text-danger">{error}</p>
      ) : !preview ? (
        <p className="text-sm text-text-muted">Loading the preview…</p>
      ) : (
        <div className="space-y-3">
          {!preview.whatsapp_ready && (
            <p className="rounded-ctl border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning">
              {preview.setup_note ?? "WhatsApp is not set up for this agent."}{" "}
              <Link to={channelsLink} className="font-medium underline">
                Channel config
              </Link>
            </p>
          )}

          <p className="text-xs text-text-dim">
            {preview.approval_note}
            {preview.approvals_stale && (
              <span className="text-warning"> These approvals are old; refresh them in </span>
            )}
            {preview.approvals_stale && (
              <Link to={channelsLink} className="font-medium text-accent hover:underline">
                Channel config
              </Link>
            )}
            {!preview.allow_marketing && " Templates Meta filed as Marketing are not used."}
          </p>

          {preview.nothing_scheduled ? (
            <p className="text-sm text-danger">
              This schedule produces no reminders, so nothing would be sent. Check the dates.
            </p>
          ) : (
            preview.stages.map((s) => <StageCard key={s.stage} stage={s} />)
          )}
        </div>
      )}
    </section>
  );
}
