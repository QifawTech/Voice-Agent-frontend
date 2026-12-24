import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Building2, RefreshCw, AlertTriangle, Inbox, Mic, ArrowUpRight } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuthStore } from "@/stores/authStore";
import { getOverview, listConversations } from "@/api/analytics";
import { getAccount, listAccounts } from "@/api/accounts";
import type { AnalyticsOverview, ConversationLog, DailyAnalytics } from "@/types/analytics";
import type { Account } from "@/types/account";
import PageHeader from "@/components/shared/PageHeader";
import SegmentedControl from "@/components/shared/SegmentedControl";
import EmptyState from "@/components/shared/EmptyState";
import Button from "@/components/shared/Button";
import Waveform from "@/components/shared/Waveform";
import { DashboardSkeleton } from "@/components/shared/Skeleton";
import { SERIES, CHART_INK, axisProps, ChartTooltip, Legend } from "@/lib/chart";
import { useCountUp } from "@/lib/motion";
import {
  cn,
  formatCurrency,
  formatCompact,
  formatCompactCurrency,
  formatDuration,
  formatShortDate,
  formatTimeAgo,
  percentChange,
  sumBy,
} from "@/lib/utils";

const RANGES = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
];

const OUTCOME_LABEL: Record<string, string> = {
  ordered: "Order placed",
  browsed: "Browsed menu",
  cancelled: "Cancelled",
};

/** Calls in ink, orders in saffron: they differ in lightness, not just hue. */
const CALLS_COLOR = SERIES[1];
const ORDERS_COLOR = SERIES[2];

/** Staggered fade-up for the page's sections (CSS, so it costs nothing). */
const stagger = (i: number) => ({ animationDelay: `${i * 60}ms` });

/**
 * Split the window in half and compare the later half to the earlier one.
 * This is the only honest period-over-period signal available from a single
 * overview response, so it's labelled as such.
 */
function halves(rows: DailyAnalytics[]) {
  if (rows.length < 4) return null;
  const mid = Math.floor(rows.length / 2);
  return { previous: rows.slice(0, mid), current: rows.slice(mid) };
}

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();

  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [calls, setCalls] = useState<ConversationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [ownAccount, setOwnAccount] = useState<Account | null>(null);
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [accountsResolved, setAccountsResolved] = useState(false);
  const [days, setDays] = useState(30);

  const isSuperAdmin = user?.role === "super_admin";

  useEffect(() => {
    if (!user) return;
    if (isSuperAdmin) {
      listAccounts(1, 100)
        .then((res) => {
          setAccounts(res.accounts);
          if (res.accounts.length > 0) setSelectedAccountId(res.accounts[0].id);
          else setLoading(false);
        })
        .catch(() => {
          setError("Couldn't load your workspaces. Check that the backend is running, then try again.");
          setLoading(false);
        })
        .finally(() => setAccountsResolved(true));
    } else if (user.account_id) {
      setSelectedAccountId(user.account_id);
      setAccountsResolved(true);
      // Only for the page title; the dashboard works without it.
      getAccount(user.account_id).then(setOwnAccount).catch(() => {});
    } else {
      setLoading(false);
      setAccountsResolved(true);
    }
  }, [user, isSuperAdmin]);

  const fetchAll = useCallback(
    (opts?: { silent?: boolean }) => {
      if (!selectedAccountId) return;
      if (opts?.silent) setRefreshing(true);
      else setLoading(true);
      setError("");
      Promise.all([
        getOverview(selectedAccountId, days),
        // The band is a bonus: if it fails, the dashboard still renders.
        listConversations(selectedAccountId, 1, 4).catch(() => null),
      ])
        .then(([overview, recent]) => {
          setData(overview);
          setCalls(recent?.conversations ?? []);
        })
        .catch(() =>
          setError(
            "The analytics service didn't respond. Check that the backend is reachable, then try again.",
          ),
        )
        .finally(() => {
          setLoading(false);
          setRefreshing(false);
        });
    },
    [selectedAccountId, days],
  );

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const daily = data?.daily_breakdown ?? [];

  const chartData = useMemo(
    () =>
      daily.map((d) => ({
        date: formatShortDate(d.date),
        calls: d.total_conversations,
        orders: d.total_orders,
        revenue: d.total_revenue,
      })),
    [daily],
  );

  const deltas = useMemo(() => {
    const split = halves(daily);
    if (!split) return null;
    const { current, previous } = split;
    const conv = (r: DailyAnalytics[]) => sumBy(r, (d) => d.total_conversations);
    const ord = (r: DailyAnalytics[]) => sumBy(r, (d) => d.total_orders);
    const rev = (r: DailyAnalytics[]) => sumBy(r, (d) => d.total_revenue);
    const rate = (r: DailyAnalytics[]) => {
      const c = conv(r);
      return c === 0 ? 0 : (ord(r) / c) * 100;
    };
    return {
      calls: percentChange(conv(current), conv(previous)),
      orders: percentChange(ord(current), ord(previous)),
      revenue: percentChange(rev(current), rev(previous)),
      conversion: percentChange(rate(current), rate(previous)),
    };
  }, [daily]);

  const selectedAccount = isSuperAdmin
    ? accounts.find((t) => t.id === selectedAccountId)
    : ownAccount;
  const title = selectedAccount?.name ?? "Dashboard";

  // ── Non-data states ────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title={title} subtitle="Loading your workspace…" />
        <DashboardSkeleton />
      </div>
    );
  }

  if (isSuperAdmin && accountsResolved && accounts.length === 0 && !error) {
    return (
      <div className="space-y-6">
        <PageHeader title="Dashboard" />
        <EmptyState
          icon={<Building2 size={24} />}
          title="Create your first account"
          description="Analytics appear once an account exists and its voice agent starts taking calls."
          action={
            <Button variant="primary" icon={<Building2 size={15} />} onClick={() => navigate("/accounts")}>
              Create account
            </Button>
          }
        />
      </div>
    );
  }

  if (!isSuperAdmin && accountsResolved && !user?.account_id) {
    return (
      <div className="space-y-6">
        <PageHeader title="Dashboard" />
        <EmptyState
          icon={<AlertTriangle size={24} />}
          title="Your account isn't linked to a restaurant yet"
          description="An administrator needs to connect your account to a workspace. Once they do, refresh this page to see your calls and orders."
        />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title={title} />
        <EmptyState
          icon={<AlertTriangle size={24} />}
          tone="danger"
          title="Couldn't load analytics"
          description={error || "The analytics service didn't return any data for this workspace."}
          action={
            <Button variant="secondary" icon={<RefreshCw size={15} />} onClick={() => fetchAll()}>
              Try again
            </Button>
          }
        />
      </div>
    );
  }

  // Degrade to zeros rather than white-screen on a partial payload.
  const topItems = data.top_items ?? [];
  const totalCalls = data.total_conversations ?? 0;
  const totalOrders = data.total_orders ?? 0;
  const totalRevenue = data.total_revenue ?? 0;
  const conversionRate = data.conversion_rate ?? 0;
  const avgSession = data.avg_session_duration ?? 0;
  const maxItemCount = Math.max(1, ...topItems.map((i) => i.count));

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        subtitle={`Calls and orders over the last ${days} days`}
        actions={
          <>
            {isSuperAdmin && accounts.length > 0 && (
              <select
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                aria-label="Select workspace"
                className="h-9 text-sm"
              >
                {accounts.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
            <SegmentedControl aria-label="Time range" value={days} onChange={setDays} options={RANGES} />
            <Button
              size="sm"
              variant="ghost"
              aria-label="Refresh"
              title="Refresh"
              onClick={() => fetchAll({ silent: true })}
              className="h-9 w-9 px-0"
              icon={<RefreshCw size={15} className={refreshing ? "animate-spin" : undefined} />}
            />
          </>
        }
      />

      {/* ── Summary cards: numbers count up once when the page opens ──── */}
      <div className="animate-fade-up space-y-2" style={stagger(1)}>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          <Metric label="Calls" value={totalCalls} format={(n) => Math.round(n).toLocaleString("en-IN")} delta={deltas?.calls} />
          <Metric label="Orders placed" value={totalOrders} format={(n) => Math.round(n).toLocaleString("en-IN")} delta={deltas?.orders} />
          <Metric label="Revenue" value={totalRevenue} format={(n) => formatCurrency(Math.round(n))} delta={deltas?.revenue} />
          <Metric label="Call to order" value={conversionRate} format={(n) => `${Math.round(n)}%`} delta={deltas?.conversion} />
          <Metric label="Average call" value={avgSession} format={(n) => formatDuration(Math.round(n))} />
        </dl>
        {deltas && (
          <p className="text-xs text-text-dim">
            Changes compare the second half of this period with the first half.
          </p>
        )}
      </div>

      <div className="animate-fade-up" style={stagger(2)}>
        <CallsBand calls={calls} />
      </div>

      {/* ── Trends ───────────────────────────────────────────────────── */}
      <div
        className="animate-fade-up grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]"
        style={stagger(3)}
      >
        <section aria-labelledby="calls-orders-h" className="rounded-card border border-border bg-bg-card p-5">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 id="calls-orders-h" className="text-[15px] font-semibold text-text">
              Calls and orders by day
            </h2>
            <Legend
              items={[
                { label: "Calls", color: CALLS_COLOR },
                { label: "Orders", color: ORDERS_COLOR },
              ]}
            />
          </div>
          {/*
            An empty chart drew a made-up 0–4 scale (and ₹0–₹4 below), which
            reads like real numbers. Say there is nothing yet instead, the same
            way "Most ordered by voice" already does.
          */}
          {totalCalls === 0 && totalOrders === 0 ? (
            <ChartEmpty height="h-[240px]" text="No calls or orders in this period yet." />
          ) : (
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 4, right: 12, bottom: 0, left: -12 }} barGap={2}>
                <CartesianGrid vertical={false} stroke={CHART_INK.grid} strokeWidth={1} />
                <XAxis dataKey="date" {...axisProps} interval="preserveStartEnd" minTickGap={28} />
                <YAxis {...axisProps} width={44} tickFormatter={(v: number) => formatCompact(v)} />
                <Tooltip cursor={{ fill: "rgba(31,26,23,0.04)" }} content={<ChartTooltip />} />
                <Bar dataKey="calls" name="Calls" fill={CALLS_COLOR} radius={[3, 3, 0, 0]} maxBarSize={18} animationDuration={700} />
                <Bar dataKey="orders" name="Orders" fill={ORDERS_COLOR} radius={[3, 3, 0, 0]} maxBarSize={18} animationDuration={700} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          )}
        </section>

        <section aria-labelledby="top-items-h" className="rounded-card border border-border bg-bg-card p-5">
          <h2 id="top-items-h" className="mb-4 text-[15px] font-semibold text-text">
            Most ordered by voice
          </h2>
          {topItems.length > 0 ? (
            <ol className="space-y-3.5">
              {topItems.slice(0, 6).map((item) => (
                <li key={item.name} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="truncate text-text">{item.name}</span>
                    <span className="tabular text-text-dim">{item.count}</span>
                  </div>
                  {/* Share of the top item: ink bar on a soft track */}
                  <div aria-hidden className="h-1.5 rounded-full bg-bg-subtle">
                    <div
                      className="h-1.5 rounded-full bg-accent"
                      style={{ width: `${(item.count / maxItemCount) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <div className="flex flex-col items-start py-6">
              <Inbox size={20} className="text-text-dim" />
              <p className="mt-2 text-sm text-text-muted">Your best sellers show up here once orders come in.</p>
            </div>
          )}
        </section>
      </div>

      <section
        aria-labelledby="revenue-h"
        className="animate-fade-up rounded-card border border-border bg-bg-card p-5"
        style={stagger(4)}
      >
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 id="revenue-h" className="text-[15px] font-semibold text-text">
            Revenue by day
          </h2>
          <span className="tabular font-display text-sm font-semibold text-text">
            {formatCurrency(totalRevenue)}
          </span>
        </div>
        {totalRevenue === 0 ? (
          <ChartEmpty height="h-[220px]" text="No revenue in this period yet." />
        ) : (
        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 4, right: 16, bottom: 0, left: -8 }}>
              <CartesianGrid vertical={false} stroke={CHART_INK.grid} strokeWidth={1} />
              <XAxis dataKey="date" {...axisProps} interval="preserveStartEnd" minTickGap={28} />
              <YAxis {...axisProps} width={56} tickFormatter={(v: number) => formatCompactCurrency(v)} />
              <Tooltip
                cursor={{ stroke: CHART_INK.axis, strokeWidth: 1 }}
                content={<ChartTooltip format={{ revenue: (v) => formatCurrency(v) }} />}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                name="Revenue"
                stroke={SERIES[1]}
                strokeWidth={2}
                fill={SERIES[1]}
                fillOpacity={0.06}
                animationDuration={800}
                activeDot={{ r: 4, fill: SERIES[2], stroke: CHART_INK.surface, strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        )}
      </section>
    </div>
  );
}

// ── Pieces ────────────────────────────────────────────────────────────

function Metric({
  label,
  value,
  format,
  delta,
}: {
  label: string;
  value: number;
  format: (n: number) => string;
  delta?: number | null;
}) {
  const shown = useCountUp(value);
  const hasDelta = delta != null && Number.isFinite(delta);
  const rounded = hasDelta ? Math.round(delta!) : 0;
  return (
    // Five cards on a 2- or 3-column grid: the last one spans the leftover
    // cells so the grid never shows an empty slot.
    <div className="flex flex-col gap-1.5 rounded-card border border-border bg-bg-card px-4 py-4 transition-[border-color,transform] duration-200 last:col-span-2 hover:-translate-y-px hover:border-border-light sm:px-5 xl:last:col-span-1">
      <dt className="text-[13px] text-text-dim">{label}</dt>
      {/* aria-label holds the final value so screen readers never hear the count-up */}
      <dd
        aria-label={format(value)}
        className="tabular font-display text-2xl font-bold leading-tight tracking-tight text-text sm:text-[28px]"
      >
        {format(shown)}
      </dd>
      {hasDelta && (
        <dd
          className={cn(
            "self-start rounded-full px-2 py-0.5 text-xs font-semibold",
            rounded > 0
              ? "bg-success/10 text-success"
              : rounded < 0
                ? "bg-danger/10 text-danger"
                : "bg-bg-subtle text-text-dim",
          )}
        >
          {rounded > 0 ? "+" : rounded < 0 ? "−" : ""}
          {Math.abs(rounded)}%
        </dd>
      )}
    </div>
  );
}

function lastLine(c: ConversationLog): { who: string; text: string } | null {
  const msgs = (c.messages as { role?: string; content?: string }[] | null) ?? [];
  for (let i = msgs.length - 1; i >= 0; i--) {
    const m = msgs[i];
    if (m?.content && (m.role === "user" || m.role === "assistant")) {
      return { who: m.role === "user" ? "Caller" : "Agent", text: m.content };
    }
  }
  return null;
}

/**
 * The "Live line" band — the dashboard's one heavy element. It shows the most
 * recent calls as channel strips. Logs are written when a call ends, so a row
 * only reads "Live" if the backend ever stores a call without an end time.
 */
function CallsBand({ calls }: { calls: ConversationLog[] }) {
  // This page is mounted both at /dashboard and at /a/<slug>/dashboard. Links
  // out of it must keep whichever of those they started from: a bare
  // /conversations from inside an agent drops the slug, and the sidebar then
  // reads "no agent" and throws you back to the account-level menu.
  const { slug } = useParams<{ slug?: string }>();
  const base = slug ? `/a/${slug}` : "";

  const liveCount = calls.filter((c) => !c.ended_at).length;

  return (
    <section aria-labelledby="calls-band-h" className="rounded-2xl bg-band px-5 pb-2 pt-4 text-band-text sm:px-6">
      <div className="mb-2 flex items-center justify-between gap-4">
        <h2 id="calls-band-h" className="flex items-center gap-2.5 font-sans text-sm font-medium">
          <span
            aria-hidden
            className={cn(
              "h-2 w-2 rounded-full",
              liveCount > 0 ? "live-dot bg-band-live" : "bg-band-muted",
            )}
          />
          {liveCount > 0 ? `${liveCount} ${liveCount === 1 ? "call" : "calls"} live` : "Latest calls"}
        </h2>
        <Link
          to={`${base}/conversations`}
          className="inline-flex items-center gap-1 rounded-chip text-[13px] text-band-muted transition-colors hover:text-band-text"
        >
          All conversations
          <ArrowUpRight size={14} />
        </Link>
      </div>

      {calls.length === 0 ? (
        <div className="flex flex-col gap-3 border-t border-band-line py-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-band-muted">
            Calls appear here as soon as your agent answers one.
          </p>
          <Link
            to={`${base}/voice-test`}
            className="inline-flex w-fit items-center gap-2 rounded-ctl bg-band-text px-3.5 py-2 text-sm font-medium text-band transition-opacity hover:opacity-90"
          >
            <Mic size={15} />
            Make a test call
          </Link>
        </div>
      ) : (
        <ul>
          {calls.map((c) => {
            const live = !c.ended_at;
            const line = lastLine(c);
            const bars = Math.min(30, Math.max(10, Math.round((c.duration_seconds || 60) / 8)));
            return (
              <li
                key={c.id}
                className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-t border-band-line py-3 text-[13px] md:grid-cols-[132px_120px_minmax(0,1fr)_80px_88px]"
              >
                <Waveform
                  seed={c.session_id || c.id}
                  bars={bars}
                  height={24}
                  live={live}
                  barClassName={live ? "bg-band-live" : "bg-band-muted/70"}
                  className="hidden md:inline-flex"
                />
                <span className={cn("font-medium", live ? "text-band-live" : "text-band-text")}>
                  {live ? "Live" : OUTCOME_LABEL[c.outcome ?? ""] ?? "Call ended"}
                </span>
                <span className="col-span-3 row-start-2 truncate text-band-muted md:col-span-1 md:row-start-auto">
                  {line ? (
                    <>
                      <span className="mr-1.5 text-band-muted/70">{line.who}</span>
                      <span className="text-band-text/85">{line.text}</span>
                    </>
                  ) : (
                    `${c.message_count} messages`
                  )}
                </span>
                <span className="tabular text-right font-display text-[15px] font-medium">
                  {c.order_value ? formatCurrency(c.order_value) : "—"}
                </span>
                <span className="tabular text-right text-band-muted">
                  {live ? formatDuration(c.duration_seconds) : formatTimeAgo(c.started_at)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** The space a chart would take, saying plainly that there is no data yet. */
function ChartEmpty({ height, text }: { height: string; text: string }) {
  return (
    <div className={`${height} flex w-full flex-col items-center justify-center rounded-ctl border border-dashed border-border`}>
      <Inbox size={20} className="text-text-dim" />
      <p className="mt-2 text-sm text-text-muted">{text}</p>
    </div>
  );
}
