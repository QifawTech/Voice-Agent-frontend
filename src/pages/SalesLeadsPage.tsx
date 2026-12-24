import { useCallback, useEffect, useState, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { Download, MessageCircle, Search, Target } from "lucide-react";
import Button from "@/components/shared/Button";
import { DataScopeToggle, TestDataBanner, Tile, pct } from "@/components/sales/Stats";
import PageHeader from "@/components/shared/PageHeader";
import Badge from "@/components/shared/Badge";
import { Card, CardHeader } from "@/components/shared/Card";
import EmptyState from "@/components/shared/EmptyState";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import SegmentedControl from "@/components/shared/SegmentedControl";
import { useAgentStore } from "@/stores/agentStore";
import { errorText, getSalesSettings, leadsApi, offeringsApi } from "@/api/sales";
import type { DataScope, Lead, LeadAnalytics, NamedRef, SalesConfig, TeamMember } from "@/types/sales";
import LeadPanel, { show, when } from "@/components/sales/LeadPanel";
import { cn } from "@/lib/utils";

/**
 * Leads: every opportunity, where it stands, and how many became sales.
 *
 * The problem it solves: a shop gets forty chats a week. Without this page
 * the owner cannot say how many were serious, which ones are stuck, or how
 * many actually bought. Here each opportunity has a stage, and the numbers
 * at the top are counted from those stages, with each rule written out.
 *
 * Only a person marks a lead won. So "Won" means sales the business itself
 * confirmed, never a customer saying "I'll take it". No ad spend or return
 * on spend is shown, because none of that is known here.
 */

const input =
  "w-full rounded-ctl border border-border bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-border-strong";

type Range = "7" | "30" | "90" | "365";


export default function SalesLeadsPage() {
  const { slug } = useParams<{ slug: string }>();
  const agent = useAgentStore((s) => s.agents.find((a) => a.slug === slug) ?? null);
  const agentId = agent?.id ?? "";
  const [range, setRange] = useState<Range>("30");
  const [data, setData] = useState<DataScope>("real");
  const [exporting, setExporting] = useState(false);
  const [stats, setStats] = useState<LeadAnalytics | null>(null);
  const [rows, setRows] = useState<Lead[] | null>(null);
  const [config, setConfig] = useState<SalesConfig | null>(null);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [offerings, setOfferings] = useState<NamedRef[]>([]);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const [stage, setStage] = useState("");
  const [assigned, setAssigned] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!agentId) return;
    getSalesSettings(agentId).then((s) => setConfig(s.config)).catch(() => setConfig(null));
    leadsApi.team(agentId).then(setTeam).catch(() => setTeam([]));
    offeringsApi.list(agentId).then((o) => setOfferings(o.map((x) => ({ id: x.id, name: x.name })))).catch(() => setOfferings([]));
  }, [agentId]);

  const loadStats = useCallback(() => {
    if (!agentId) return;
    const since = new Date(Date.now() - Number(range) * 86400000).toISOString();
    let current = true; // a slow answer for "Test chat" must not appear under "Real customers"
    leadsApi.analytics(agentId, { since, data })
      .then((x) => { if (current) setStats(x); })
      .catch((e) => { if (current) setError(errorText(e, "Could not load the numbers.")); });
    return () => { current = false; };
  }, [agentId, range, data]);

  const newest = useRef(0); // only the newest question's answer is shown
  const loadRows = useCallback(() => {
    if (!agentId) return;
    const mine = ++newest.current;
    leadsApi
      .list(agentId, { q: q.trim() || undefined, kind: kind || undefined, stage: stage || undefined, assigned: assigned || undefined, data })
      .then((r) => { if (mine === newest.current) setRows(r); })
      .catch((e) => { if (mine === newest.current) setError(errorText(e, "Could not load leads.")); });
  }, [agentId, q, kind, stage, assigned, data]);

  const exportCsv = async () => {
    setExporting(true);
    setError(null);
    try {
      await leadsApi.exportCsv(agentId, { q: q.trim() || undefined, kind: kind || undefined, stage: stage || undefined, data });
    } catch (e) {
      setError(errorText(e, "Could not export the leads."));
    } finally {
      setExporting(false);
    }
  };

  useEffect(loadStats, [loadStats]);
  useEffect(() => {
    const t = setTimeout(loadRows, 250);
    return () => clearTimeout(t);
  }, [loadRows]);

  const current = rows?.find((r) => r.id === selected) ?? null;
  const d = stats?.definitions ?? {};

  if (!stats && !rows && !error) return <LoadingSpinner />;

  return (
    <div className="space-y-5">
      <PageHeader title="Leads" subtitle="Every opportunity, where it stands, and how many became confirmed sales." />
      {error && <p role="alert" className="rounded-ctl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}

      {stats && (
        <Card className="space-y-4 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-text">Leads opened in the last {range} days</p>
            <div className="flex flex-wrap gap-2">
            <DataScopeToggle value={data} onChange={setData} />
            <SegmentedControl<Range> aria-label="Period" value={range} onChange={setRange}
              options={[{ value: "7", label: "7 days" }, { value: "30", label: "30 days" }, { value: "90", label: "90 days" }, { value: "365", label: "1 year" }]} />
            </div>
          </div>
          <TestDataBanner scope={data} note={stats.data_note} />
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:grid-cols-8">
            <Tile label="Leads" value={stats.total_leads} hint={`${stats.new_leads} new · ${stats.returning_leads} returning`} def={d.total_leads} />
            <Tile label="Qualified" value={stats.qualified_leads ?? "Not set up"}
              hint={stats.qualified_leads === null ? "Mark details as needed to qualify in Settings" : undefined} def={d.qualified_leads} />
            <Tile label="Waiting for you" value={stats.needs_attention} def={d.needs_attention} />
            <Tile label="Still open" value={stats.open_leads} def={d.open_leads} />
            <Tile label="Won (confirmed)" value={stats.won} def={d.won} />
            <Tile label="Lost" value={stats.lost} def={d.lost} />
            <Tile label="Conversion rate" value={pct(stats.conversion_rate)} hint="won ÷ leads" def={d.conversion_rate} />
            <Tile label="Amounts recorded" value={stats.won_value_recorded ? `₹${Number(stats.won_value_recorded).toLocaleString("en-IN")}` : "—"}
              hint={`from ${stats.won_with_value} of ${stats.won} won`} def={d.won_value_recorded} />
          </div>
          <p className="rounded-ctl bg-bg-subtle px-3 py-2 text-xs text-text-muted">{stats.note}</p>

          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-text-dim">By stage</p>
              <ul className="space-y-1.5">
                {stats.by_stage.map((s) => {
                  const max = Math.max(1, ...stats.by_stage.map((x) => x.leads));
                  return (
                    <li key={s.stage} className="grid grid-cols-[9rem_1fr_2rem] items-center gap-2 text-xs">
                      <span className="truncate text-text">{s.label}</span>
                      <span className="h-2 rounded-full bg-bg-hover">
                        <span className={cn("block h-2 rounded-full", s.kind === "won" ? "bg-success" : s.kind === "lost" ? "bg-danger/60" : "bg-accent")}
                          style={{ width: `${(s.leads / max) * 100}%` }} />
                      </span>
                      <span className="text-right text-text-muted">{s.leads}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-text-dim" title={d.by_campaign}>By campaign that brought the lead</p>
              <table className="w-full text-xs">
                <thead className="text-text-dim">
                  <tr><th className="py-1 text-left font-normal">Campaign</th><th className="font-normal">Leads</th><th className="font-normal">Qualified</th><th className="font-normal">Won</th><th className="font-normal">Rate</th></tr>
                </thead>
                <tbody>
                  {stats.by_campaign.length === 0 && <tr><td colSpan={5} className="py-2 text-text-dim">No leads in this period.</td></tr>}
                  {stats.by_campaign.map((c) => (
                    <tr key={c.campaign_id ?? "none"} className="border-t border-border text-center text-text">
                      <td className="py-1.5 text-left">{c.name}</td><td>{c.leads}</td><td>{c.qualified}</td><td>{c.won}</td><td>{pct(c.conversion_rate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <details className="text-xs text-text-muted">
            <summary className="cursor-pointer">How each number is counted</summary>
            <dl className="mt-2 space-y-1.5">
              {Object.entries(d).map(([k, v]) => (
                <div key={k}><dt className="font-medium text-text">{k.replaceAll("_", " ")}</dt><dd>{v}</dd></div>
              ))}
            </dl>
          </details>
        </Card>
      )}

      <div className={cn("grid gap-4", current && "xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]")}>
        <Card className="overflow-hidden">
          <CardHeader title={data === "test" ? "Test chat leads" : "All leads"}
            subtitle="Newest activity first. Open one to see and change it."
            action={<Button size="sm" variant="secondary" icon={<Download size={14} />} loading={exporting} onClick={exportCsv}>
              Export CSV
            </Button>} />
          <div className="grid gap-2 px-4 pb-3 pt-3 sm:grid-cols-4">
            <label className="relative block sm:col-span-1">
              <Search size={14} className="absolute left-2.5 top-2.5 text-text-dim" />
              <input className={cn(input, "pl-8")} placeholder="Search" aria-label="Search leads" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
            <select className={input} aria-label="Open, won or lost" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="">Open, won and lost</option>
              <option value="open">Open</option>
              <option value="won">Won</option>
              <option value="lost">Lost</option>
            </select>
            <select className={input} aria-label="Stage" value={stage} onChange={(e) => setStage(e.target.value)}>
              <option value="">Every stage</option>
              {config?.pipeline_stages.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
            <select className={input} aria-label="Looked after by" value={assigned} onChange={(e) => setAssigned(e.target.value)}>
              <option value="">Anyone</option>
              <option value="me">Me</option>
              <option value="nobody">Nobody yet</option>
            </select>
          </div>
          {rows && rows.length === 0 ? (
            <EmptyState icon={<Target size={22} />} title="No leads match"
              description="A lead opens when a customer messages. Try Test chat to see one appear." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-y border-border bg-bg-subtle text-xs text-text-dim">
                  <tr>
                    <th className="px-4 py-2 text-left font-medium">Customer</th>
                    <th className="px-2 py-2 text-left font-medium">Stage</th>
                    <th className="px-2 py-2 text-left font-medium">Wants</th>
                    <th className="px-2 py-2 text-left font-medium">Came from</th>
                    <th className="px-2 py-2 text-left font-medium">Last message</th>
                  </tr>
                </thead>
                <tbody>
                  {(rows ?? []).map((l) => {
                    const wants = l.fields.find((f) => f.role === "requirements")?.value ?? l.offerings.map((o) => o.name).join(", ");
                    return (
                      <tr key={l.id} onClick={() => setSelected(l.id)}
                        className={cn("cursor-pointer border-b border-border hover:bg-bg-hover", selected === l.id && "bg-bg-hover")}>
                        <td className="px-4 py-2.5">
                          <p className="font-medium text-text">{l.customer_name || l.customer_number}</p>
                          <p className="text-xs text-text-dim">{l.title || l.customer_number}</p>
                        </td>
                        <td className="px-2">
                          <div className="flex flex-wrap gap-1">
                            <Badge tone={l.stage_kind === "won" ? "success" : l.stage_kind === "lost" ? "danger" : "neutral"}>{l.stage_label}</Badge>
                            {l.open_questions.length > 0 && <Badge tone="warning">{l.open_questions.length} waiting</Badge>}
                          </div>
                        </td>
                        <td className="max-w-[14rem] truncate px-2 text-text-muted">{show(wants)}</td>
                        <td className="px-2 text-xs text-text-muted">{l.first_campaign?.name ?? "Direct"}</td>
                        <td className="px-2 text-xs text-text-dim">{when(l.last_interaction_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {current && config && (
          <Card className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-text">{current.customer_name || current.customer_number}</p>
              <Link to={`/a/${slug}/sales-chats?c=${current.conversation_id}`} className="flex items-center gap-1 text-xs text-info underline">
                <MessageCircle size={12} /> Open chat
              </Link>
            </div>
            <LeadPanel agentId={agentId} lead={current} config={config} team={team} offerings={offerings}
              onChanged={() => { loadRows(); loadStats(); }} />
          </Card>
        )}
      </div>
    </div>
  );
}
