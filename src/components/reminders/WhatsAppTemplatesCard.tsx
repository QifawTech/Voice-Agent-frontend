import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { AlertTriangle, RefreshCw } from "lucide-react";
import Button from "@/components/shared/Button";
import Badge from "@/components/shared/Badge";
import { Card, CardBody, CardHeader } from "@/components/shared/Card";
import {
  getWhatsAppTemplates,
  setAllowMarketingTemplates,
  syncWhatsAppTemplates,
} from "@/api/reminders";
import type { WhatsAppTemplateRow, WhatsAppTemplateStatus } from "@/types/reminder";

/**
 * Which WhatsApp templates Meta has approved for this agent's account.
 *
 * The problem: a WhatsApp reminder can only go out on a template Meta
 * approved, and Meta changes its mind: it approves, rejects, pauses, or moves
 * a template to Marketing. The owner needs to see what Meta says now, when it
 * was last checked, and whether the last check worked, so a stale or failed
 * check is never mistaken for a fresh one.
 *
 * Refresh is read-only at Meta. A failed refresh keeps the last good statuses,
 * which delivery keeps using.
 */

const STATUS_TONE: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  APPROVED: "success",
  PENDING: "warning",
  IN_APPEAL: "warning",
  REJECTED: "danger",
  PAUSED: "danger",
  DISABLED: "danger",
  UNAVAILABLE: "danger",
  NOT_SUBMITTED: "neutral",
};

function at(iso: string | null): string {
  if (!iso) return "never";
  return new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function every(minutes: number): string {
  if (minutes <= 0) return "Automatic checks are off.";
  if (minutes % 60 === 0) return `Checked automatically every ${minutes / 60} hour${minutes === 60 ? "" : "s"}.`;
  return `Checked automatically every ${minutes} minutes.`;
}

function describeError(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err) && typeof err.response?.data?.detail === "string") {
    return err.response.data.detail;
  }
  return fallback;
}

function Row({ row }: { row: WhatsAppTemplateRow }) {
  return (
    <tr className="border-t border-border align-top">
      <td className="py-2 pr-3">
        <span className="font-mono text-xs text-text">{row.name}</span>
        {!row.part_of_submission && <span className="ml-1.5 text-[11px] text-text-dim">(older)</span>}
      </td>
      <td className="py-2 pr-3 text-xs text-text-muted">{row.language_name}</td>
      <td className="py-2 pr-3">
        <Badge tone={STATUS_TONE[row.meta_status] ?? "neutral"} className="normal-case">
          {row.meta_status.replace(/_/g, " ").toLowerCase()}
        </Badge>
        {row.meta_rejected_reason && (
          <p className="mt-1 text-[11px] text-danger">{row.meta_rejected_reason}</p>
        )}
      </td>
      <td className="py-2 pr-3">
        {row.meta_category ? (
          <Badge tone={row.meta_category === "UTILITY" ? "neutral" : "warning"}>
            {row.meta_category.toLowerCase()}
          </Badge>
        ) : (
          <span className="text-xs text-text-dim">—</span>
        )}
      </td>
      <td className="py-2 text-xs">
        {row.usable ? (
          <span className="text-success">Used</span>
        ) : row.held_back_as_marketing ? (
          <span className="text-warning">Held back: Marketing</span>
        ) : (
          <span className="text-text-dim">Not yet</span>
        )}
      </td>
    </tr>
  );
}

export default function WhatsAppTemplatesCard({ agentId }: { agentId: string }) {
  const [data, setData] = useState<WhatsAppTemplateStatus | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [savingSwitch, setSavingSwitch] = useState(false);
  const [showTamil, setShowTamil] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await getWhatsAppTemplates(agentId));
      setLoadError(null);
    } catch (err) {
      setLoadError(describeError(err, "Could not load the template statuses."));
    }
  }, [agentId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function refresh() {
    setRefreshing(true);
    setRefreshError(null);
    try {
      await syncWhatsAppTemplates(agentId);
    } catch (err) {
      setRefreshError(describeError(err, "The check with Meta failed."));
    } finally {
      // Reload either way: a failure is recorded, and the card should show it.
      await load();
      setRefreshing(false);
    }
  }

  async function toggleMarketing(allow: boolean) {
    setSavingSwitch(true);
    try {
      await setAllowMarketingTemplates(agentId, allow);
      await load();
    } catch (err) {
      setRefreshError(describeError(err, "That setting did not save."));
    } finally {
      setSavingSwitch(false);
    }
  }

  const sync = data?.sync;
  const rows = (data?.templates ?? []).filter(
    (r) => (r.language === "en" || showTamil) && (r.part_of_submission || r.meta_status !== "NOT_SUBMITTED"),
  );
  const approved = rows.filter((r) => r.meta_status === "APPROVED").length;

  return (
    <Card>
      <CardHeader
        title="WhatsApp templates"
        subtitle="What Meta has approved for this agent's WhatsApp account. Reminders only use approved templates."
        action={
          <Button
            variant="secondary"
            icon={<RefreshCw size={14} className={refreshing ? "animate-spin" : undefined} />}
            loading={refreshing}
            disabled={!data?.whatsapp_ready || !data?.business_account_id}
            onClick={() => void refresh()}
          >
            Refresh from Meta
          </Button>
        }
      />
      <CardBody>
        {loadError ? (
          <p className="text-sm text-danger">{loadError}</p>
        ) : !data ? (
          <p className="text-sm text-text-dim">Loading…</p>
        ) : (
          <div className="space-y-4">
            {!data.whatsapp_ready ? (
              <p className="text-sm text-text-muted">{data.setup_note ?? "WhatsApp is not set up yet."}</p>
            ) : !data.business_account_id ? (
              <p className="text-sm text-text-muted">
                Add the WhatsApp Business Account ID above to check approvals. Until then only the two
                templates approved before checking existed are used.
              </p>
            ) : null}

            <div className="space-y-1 text-sm">
              <p className="text-text">
                Last checked with Meta: <span className="font-medium">{at(sync?.last_success_at ?? data.checked_with_meta_at)}</span>
                {sync?.last_trigger && sync.last_success_at && (
                  <span className="text-text-dim"> ({sync.last_trigger})</span>
                )}
              </p>
              <p className="text-xs text-text-dim">{every(sync?.sync_every_minutes ?? 0)}</p>
            </div>

            {(sync?.last_error || refreshError) && (
              <div
                role="alert"
                className="flex gap-2 rounded-ctl border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
              >
                <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                <span>
                  {sync?.last_error
                    ? `The check at ${at(sync.last_attempt_at)} failed${
                        sync.failures_in_a_row > 1 ? ` (${sync.failures_in_a_row} in a row)` : ""
                      }: ${sync.last_error}`
                    : refreshError}{" "}
                  The statuses below are from the last check that worked, and are still used.
                </span>
              </div>
            )}

            {data.approvals_stale && !sync?.last_error && (
              <p className="flex gap-2 rounded-ctl border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning">
                <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                These statuses are more than {sync?.stale_after_hours ?? 48} hours old. They are still used;
                refresh to be sure Meta has not changed them.
              </p>
            )}

            <label className="flex items-start gap-2.5 rounded-ctl border border-border px-3 py-2.5 text-sm">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={data.allow_marketing}
                disabled={savingSwitch}
                onChange={(e) => void toggleMarketing(e.target.checked)}
              />
              <span>
                <span className="block font-medium text-text">Use templates Meta filed as Marketing</span>
                <span className="block text-xs text-text-dim">
                  Off by default. Meta sometimes moves a reminder template to Marketing. Those cost more,
                  Meta limits how often they are delivered, and people can mute them as adverts. Off, the
                  next approved Utility template is used instead, or WhatsApp is skipped and the next
                  channel tried.
                </span>
              </span>
            </label>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs text-text-dim">
                  {approved} of {rows.length} approved
                </p>
                <button
                  type="button"
                  onClick={() => setShowTamil((v) => !v)}
                  className="text-xs font-medium text-accent hover:underline"
                >
                  {showTamil ? "English only" : "Show Tamil too"}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="text-xs text-text-dim">
                      <th className="pb-1.5 pr-3 font-medium">Template</th>
                      <th className="pb-1.5 pr-3 font-medium">Language</th>
                      <th className="pb-1.5 pr-3 font-medium">Meta status</th>
                      <th className="pb-1.5 pr-3 font-medium">Category</th>
                      <th className="pb-1.5 font-medium">In reminders</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <Row key={`${r.name}-${r.language}`} row={r} />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
