import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertCircle, CheckCircle2, Hand } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Badge from "@/components/shared/Badge";
import { Card, CardHeader } from "@/components/shared/Card";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import SegmentedControl from "@/components/shared/SegmentedControl";
import { DataScopeToggle, TestDataBanner, Tile, pct, replyWords } from "@/components/sales/Stats";
import { useAgentStore } from "@/stores/agentStore";
import { errorText, leadsApi } from "@/api/sales";
import type { DataScope, SalesOverview } from "@/types/sales";
import { when } from "@/components/sales/LeadPanel";

/**
 * Overview: the first page an owner opens in the morning.
 *
 * The problem: the answers were spread over three pages. "Is anyone waiting
 * for me?" was in Conversations, "how are leads doing?" in Leads, "did the
 * Diwali ad work?" in Campaigns. Here they sit together.
 *
 * Every number comes from the same calculation as its own page, so the
 * Overview can never disagree with Leads or Campaigns.
 */

type Range = "7" | "30" | "90";

export default function SalesOverviewPage() {
  const { slug } = useParams<{ slug: string }>();
  const agent = useAgentStore((s) => s.agents.find((a) => a.slug === slug) ?? null);
  const agentId = agent?.id ?? "";
  const [range, setRange] = useState<Range>("30");
  const [data, setData] = useState<DataScope>("real");
  const [ov, setOv] = useState<SalesOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!agentId) return;
    const since = new Date(Date.now() - Number(range) * 86400000).toISOString();
    // Only the newest choice counts: a slow answer for "Test chat" must not
    // appear after the owner has gone back to "Real customers".
    let current = true;
    leadsApi.overview(agentId, { since, data })
      .then((o) => { if (current) { setOv(o); setError(null); } })
      .catch((e) => { if (current) { setOv(null); setError(errorText(e, "Could not load the overview.")); } });
    return () => { current = false; };
  }, [agentId, range, data]);

  if (!ov && !error) return <LoadingSpinner />;
  const L = ov?.leads;
  const ld = L?.definitions ?? {};
  const camps = ov ? [...ov.campaigns].filter((c) => c.enquiries || c.leads).sort((a, b) => (b.leads ?? 0) - (a.leads ?? 0) || b.enquiries - a.enquiries) : [];
  const maxOpen = Math.max(1, ...(ov?.open_leads_by_stage.map((s) => s.leads) ?? [1]));

  return (
    <div className="space-y-5">
      <PageHeader title="Overview" subtitle="Who is waiting for you, where your leads stand, and what brought them." />
      {error && <p role="alert" className="rounded-ctl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <DataScopeToggle value={data} onChange={setData} />
        <SegmentedControl<Range> aria-label="Period" value={range} onChange={setRange}
          options={[{ value: "7", label: "7 days" }, { value: "30", label: "30 days" }, { value: "90", label: "90 days" }]} />
      </div>
      {ov && <TestDataBanner scope={data} note={ov.data_note} />}

      {ov && L && (
        <>
          <Card className="overflow-hidden">
            <CardHeader title={`Waiting for you (${ov.attention_total})`} subtitle={ov.definitions.attention} />
            {ov.attention.length === 0 ? (
              <p className="flex items-center gap-2 px-5 py-4 text-sm text-text-muted">
                <CheckCircle2 size={16} className="text-success" /> Nobody is waiting for you right now.
              </p>
            ) : (
              <ul className="divide-y divide-border px-2 py-2">
                {ov.attention.map((a) => (
                  <li key={a.conversation_id}>
                    <Link to={`../sales-chats?c=${a.conversation_id}`} relative="path"
                      className="flex items-start gap-3 rounded-ctl px-3 py-2.5 hover:bg-bg-hover">
                      {a.taken_over ? <Hand size={16} className="mt-0.5 text-accent" /> : <AlertCircle size={16} className="mt-0.5 text-warning" />}
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-text">
                          {a.customer_name || a.customer_number}
                          {a.lead_stage_label && <Badge>{a.lead_stage_label}</Badge>}
                          {a.taken_over && <Badge tone="info">Taken over</Badge>}
                          {a.waiting_questions > 0 && <Badge tone="warning">{a.waiting_questions} question{a.waiting_questions > 1 ? "s" : ""}</Badge>}
                        </span>
                        {a.oldest_question && <span className="block truncate text-xs text-text-muted">“{a.oldest_question}”</span>}
                      </span>
                      {a.waiting_since && <span className="shrink-0 text-xs text-text-dim">{when(a.waiting_since)}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
            <Tile label="Leads opened" value={L.total_leads} hint={`${L.new_leads} new · ${L.returning_leads} returning`} def={ld.total_leads} />
            <Tile label="Qualified" value={L.qualified_leads ?? "Not set up"} def={ld.qualified_leads} />
            <Tile label="Won (confirmed)" value={L.won} def={ld.won} />
            <Tile label="Lost" value={L.lost} def={ld.lost} />
            <Tile label="Conversion rate" value={pct(L.conversion_rate)} hint="won ÷ leads opened" def={ld.conversion_rate} />
            <Tile label="Open right now" value={ov.open_leads_now} hint="whenever opened" def={ov.definitions.open_leads_now} />
          </div>
          <p className="rounded-ctl bg-bg-subtle px-3 py-2 text-xs text-text-muted">{L.note}</p>

          {(ov.followups || ov.broadcasts) && (
            <Card className="space-y-3 p-5">
              <p className="text-sm font-semibold text-text">Follow-ups and broadcasts</p>
              {ov.followups && (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
                  <Tile label="Follow-ups waiting" value={ov.followups.scheduled_now} hint="right now" def={ov.definitions.followups_scheduled} />
                  <Tile label="Follow-ups sent" value={ov.followups.sent} def={ov.definitions.followups_sent} />
                  <Tile label="Answered" value={ov.followups.replied} hint={`${pct(ov.followups.reply_rate)} · ${replyWords(ov.followups.replied_exact, ov.followups.replied_inferred)}`} def={ov.definitions.followups_replied} />
                  <Tile label="Stopped" value={ov.followups.cancelled + ov.followups.skipped} hint="each with its reason" def={ov.definitions.followups_stopped} />
                  <Tile label="Failed or uncertain" value={ov.followups.failed} def={ov.definitions.followups_failed} />
                </div>
              )}
              {ov.followups && ov.followups.stopped_reasons.length > 0 && (
                <p className="text-xs text-text-muted">
                  Why stopped: {ov.followups.stopped_reasons.slice(0, 4).map((r) => `${r.reason} (${r.count})`).join(" · ")}
                </p>
              )}
              {ov.broadcasts && (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
                  <Tile label="Broadcast messages sent" value={ov.broadcasts.sent} hint={`${ov.broadcasts.started} broadcasts`} def={ov.definitions.broadcasts_sent} />
                  <Tile label="Delivered" value={ov.broadcasts.delivered} def={ov.definitions.broadcasts_delivered} />
                  <Tile label="Read" value={ov.broadcasts.read} def={ov.definitions.broadcasts_read} />
                  <Tile label="Replied" value={ov.broadcasts.replied} hint={`${pct(ov.broadcasts.reply_rate)} · ${replyWords(ov.broadcasts.replied_exact, ov.broadcasts.replied_inferred)}`} def={ov.definitions.broadcasts_replied} />
                  <Tile label="Unsubscribed" value={ov.broadcasts.unsubscribed} hint="within 7 days" def={ov.definitions.broadcasts_unsubscribed} />
                </div>
              )}
            </Card>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="space-y-2 p-5">
              <p className="text-sm font-semibold text-text">Pipeline today</p>
              <p className="text-xs text-text-dim">{ov.definitions.open_leads_now}</p>
              <ul className="space-y-1.5 pt-1">
                {ov.open_leads_by_stage.map((s) => (
                  <li key={s.stage} className="grid grid-cols-[9rem_1fr_2rem] items-center gap-2 text-xs">
                    <span className="truncate text-text">{s.label}</span>
                    <span className="h-2 rounded-full bg-bg-hover">
                      <span className="block h-2 rounded-full bg-accent" style={{ width: `${(s.leads / maxOpen) * 100}%` }} />
                    </span>
                    <span className="text-right text-text-muted">{s.leads}</span>
                  </li>
                ))}
              </ul>
            </Card>
            <Card className="space-y-2 p-5">
              <p className="text-sm font-semibold text-text">Campaigns in this period</p>
              <p className="text-xs text-text-dim">{ov.definitions.campaigns}</p>
              <table className="w-full text-xs">
                <thead className="text-text-dim">
                  <tr><th className="py-1 text-left font-normal">Campaign</th><th className="font-normal">Enquiries</th><th className="font-normal">Leads</th><th className="font-normal">Won</th></tr>
                </thead>
                <tbody>
                  {camps.length === 0 && <tr><td colSpan={4} className="py-2 text-text-dim">No campaign brought anyone in this period.</td></tr>}
                  {camps.map((c) => (
                    <tr key={c.campaign_id ?? "none"} className="border-t border-border text-center text-text">
                      <td className="py-1.5 text-left">{c.name}</td><td>{c.enquiries}</td><td>{c.leads}</td><td>{c.confirmed_conversions}</td>
                    </tr>
                  ))}
                  <tr className="border-t border-border text-center text-text-muted">
                    <td className="py-1.5 text-left">Not from a campaign</td><td>—</td><td>{ov.not_from_campaigns.leads}</td><td>{ov.not_from_campaigns.confirmed_conversions}</td>
                  </tr>
                </tbody>
              </table>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
