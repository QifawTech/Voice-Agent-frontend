import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  BellRing,
  Check,
  Clock,
  Plus,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Button from "@/components/shared/Button";
import Badge from "@/components/shared/Badge";
import EmptyState from "@/components/shared/EmptyState";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import {
  getAgenda,
  getDeliveries,
  listAgents,
  markDone,
  snooze,
} from "@/api/reminders";
import type {
  Agenda,
  AgendaItem,
  Delivery,
  OccurrenceStatus,
} from "@/types/reminder";

/**
 * What is coming, and what was missed.
 *
 * Grouped Overdue / Today / This week / Later rather than listed flat, because
 * reminders are time-shaped and that grouping answers the question someone
 * opens the page with. The server does the grouping — "today" means today
 * where the person being reminded is, which the browser cannot work out.
 *
 * Overdue is red and sits at the top. The plan is blunt about why: without
 * SMS, someone who misses the call and does not read WhatsApp has effectively
 * not been reminded, and a dashboard that files that under "sent" is lying.
 */

const EMPTY: Agenda = {
  overdue: [],
  today: [],
  this_week: [],
  later: [],
  total: 0,
};

function timeOf(iso: string): string {
  // local_due_at is already wall-clock where the person is, so it must be
  // read as-is rather than converted again into the viewer's timezone.
  const [, clock] = iso.split("T");
  return clock ? clock.slice(0, 5) : "--:--";
}

function dayOf(iso: string): string {
  const [datePart] = iso.split("T");
  if (!datePart) return "";
  const [y, m, d] = datePart.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

function statusTone(status: OccurrenceStatus) {
  switch (status) {
    case "done":
      return "success" as const;
    case "missed":
      return "danger" as const;
    case "sent":
      return "info" as const;
    case "snoozed":
      return "warning" as const;
    default:
      return "neutral" as const;
  }
}

function statusWord(status: OccurrenceStatus): string {
  switch (status) {
    case "scheduled":
      return "waiting";
    case "claimed":
      return "sending";
    // Sent is not the same as answered, and must not read as if it were:
    // without SMS, someone who misses the call and does not read WhatsApp has
    // effectively not been reminded.
    case "sent":
      return "no answer yet";
    case "done":
      return "done";
    case "snoozed":
      return "snoozed";
    case "missed":
      return "missed";
    case "cancelled":
      return "cancelled";
    default:
      return status;
  }
}

/**
 * The one word on the badge for an attempt.
 *
 * "sent" means something different per channel and the difference matters: a
 * mail server accepting an email is not a person hearing anything, whereas a
 * call is only ever recorded as sent once a human has picked up. Saying
 * "answered" for one and "delivered" for the other is the honest version.
 *
 * The reason an attempt failed never goes in here. Badge title-cases what it
 * is given, which is right for one status word and wrong for a sentence —
 * "The line was busy." came out as "The Line Was Busy." So the badge gets the
 * word and the sentence is printed beside it as ordinary text.
 */
function attemptLabel(d: Delivery): string {
  if (d.status === "sent") {
    return d.channel === "call" ? "answered" : "delivered";
  }
  return d.status === "skipped" ? "not tried" : "failed";
}

function attemptTone(status: Delivery["status"]) {
  if (status === "sent") return "success" as const;
  if (status === "failed") return "danger" as const;
  return "neutral" as const;
}

/** created_at carries a timezone, unlike local_due_at, so convert it properly. */
function attemptTime(iso: string): string {
  const at = new Date(iso);
  return Number.isNaN(at.getTime())
    ? "--:--"
    : at.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

/**
 * Every channel tried for one occurrence, and what each one said.
 *
 * This is what makes "missed" honest. Without it the dashboard shows a red
 * badge and no reason, so a son in Chennai cannot tell a phone that was
 * switched off from a number typed in wrong from a platform that never had
 * calling turned on in the first place — three different problems with three
 * different fixes, and only one of them his.
 */
function Attempts({ occurrenceId }: { occurrenceId: string }) {
  const [rows, setRows] = useState<Delivery[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const log = await getDeliveries(occurrenceId);
        if (!cancelled) setRows(log);
      } catch {
        if (!cancelled) setFailed(true);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [occurrenceId]);

  if (failed) {
    return (
      <p className="px-4 pb-3 text-xs text-danger">
        Could not load what was tried.
      </p>
    );
  }
  if (rows === null) {
    return <p className="px-4 pb-3 text-xs text-text-dim">Loading…</p>;
  }
  if (rows.length === 0) {
    return (
      <p className="px-4 pb-3 text-xs text-text-dim">
        Nothing has been tried yet.
      </p>
    );
  }

  return (
    <ul className="space-y-1.5 border-t border-border bg-bg-hover/40 px-4 py-3">
      {rows.map((d, i) => (
        <li
          key={`${d.channel}-${d.created_at}-${i}`}
          className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
        >
          <span className="w-16 shrink-0 font-medium text-text-muted">
            {d.channel}
          </span>
          <span className="w-12 shrink-0 tabular-nums text-text-dim">
            {attemptTime(d.created_at)}
          </span>
          <Badge tone={attemptTone(d.status)}>{attemptLabel(d)}</Badge>
          {d.recipient && (
            <span className="truncate text-text-dim">{d.recipient}</span>
          )}
          {/* Already a sentence about the phone — "The line was busy." rather
              than 486 — so it is printed exactly as the server wrote it. */}
          {d.error && <span className="text-text-muted">{d.error}</span>}
          {d.cost !== null && d.cost > 0 && (
            <span className="ml-auto shrink-0 tabular-nums text-text-dim">
              ₹{d.cost.toFixed(2)}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

interface RowProps {
  item: AgendaItem;
  busy: boolean;
  onDone: (id: string) => void;
  onSnooze: (id: string) => void;
  showDay: boolean;
}

function Row({ item, busy, onDone, onSnooze, showDay }: RowProps) {
  const { occurrence } = item;
  const closed = ["done", "missed", "cancelled"].includes(occurrence.status);
  const [open, setOpen] = useState(false);

  // Nothing has been attempted on a reminder that is still only scheduled, so
  // there is no log to offer and no empty panel to open.
  const hasLog =
    occurrence.status !== "scheduled" || occurrence.attempts_made > 0;

  return (
    <li>
      <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
      <div className="w-24 shrink-0 tabular-nums">
        <p className="text-sm font-semibold text-text">
          {timeOf(occurrence.local_due_at)}
        </p>
        {showDay && (
          <p className="text-xs text-text-dim">{dayOf(occurrence.local_due_at)}</p>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-text">
          {item.reminder_title}
        </p>
        <p className="truncate text-xs text-text-dim">
          for {item.person_name} · {item.channel_ladder.join(" → ")}
        </p>
        {occurrence.outcome_reason && (
          <p className="mt-0.5 truncate text-xs text-text-dim">
            {occurrence.outcome_reason}
          </p>
        )}
      </div>

      <Badge tone={statusTone(occurrence.status)}>
        {statusWord(occurrence.status)}
      </Badge>

      <div className="flex shrink-0 gap-2">
        {!closed && (
          <>
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              icon={<Check size={13} />}
              onClick={() => onDone(occurrence.id)}
            >
              Done
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              icon={<Clock size={13} />}
              onClick={() => onSnooze(occurrence.id)}
            >
              Snooze
            </Button>
          </>
        )}

        {hasLog && (
          <Button
            size="sm"
            variant="ghost"
            aria-expanded={open}
            icon={open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? "Hide" : "What was tried"}
          </Button>
        )}
      </div>
      </div>

      {open && <Attempts occurrenceId={occurrence.id} />}
    </li>
  );
}

interface GroupProps {
  title: string;
  items: AgendaItem[];
  urgent?: boolean;
  showDay?: boolean;
  busyId: string | null;
  onDone: (id: string) => void;
  onSnooze: (id: string) => void;
}

function Group({
  title,
  items,
  urgent,
  showDay = false,
  busyId,
  onDone,
  onSnooze,
}: GroupProps) {
  if (items.length === 0) return null;

  return (
    <section
      className={
        urgent
          ? "overflow-hidden rounded-xl border border-danger/30 bg-bg-card"
          : "overflow-hidden rounded-xl border border-border bg-bg-card"
      }
    >
      <div
        className={
          urgent
            ? "flex items-center gap-2 border-b border-danger/20 bg-danger/5 px-4 py-2.5"
            : "flex items-center gap-2 border-b border-border px-4 py-2.5"
        }
      >
        {urgent && <AlertTriangle size={14} className="text-danger" />}
        <h2
          className={
            urgent
              ? "text-sm font-semibold text-danger"
              : "text-sm font-semibold text-text"
          }
        >
          {title}
        </h2>
        <span className="text-xs text-text-dim">{items.length}</span>
      </div>
      <ul className="divide-y divide-border">
        {items.map((item) => (
          <Row
            key={item.occurrence.id}
            item={item}
            busy={busyId === item.occurrence.id}
            onDone={onDone}
            onSnooze={onSnooze}
            showDay={showDay}
          />
        ))}
      </ul>
    </section>
  );
}

export default function RemindersAgendaPage() {
  const { slug } = useParams<{ slug: string }>();
  const [agentId, setAgentId] = useState<string | null>(null);
  const [agenda, setAgenda] = useState<Agenda>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // The URL carries the slug; the API wants the id. Resolved here rather than
  // read from the store so a cold load on a bookmarked URL works.
  useEffect(() => {
    let cancelled = false;
    async function resolve() {
      try {
        const agents = await listAgents();
        if (cancelled) return;
        const hit = agents.find((a) => a.slug === slug);
        setAgentId(hit?.id ?? null);
        if (!hit) setLoading(false);
      } catch {
        if (!cancelled) {
          setError("Could not load this agent.");
          setLoading(false);
        }
      }
    }
    void resolve();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const refresh = useCallback(async () => {
    if (!agentId) return;
    try {
      setAgenda(await getAgenda(agentId));
      setError(null);
    } catch {
      setError("Could not load the agenda.");
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  useEffect(() => {
    if (agentId) void refresh();
  }, [agentId, refresh]);

  async function handleDone(occurrenceId: string) {
    setBusyId(occurrenceId);
    try {
      await markDone(occurrenceId);
      await refresh();
    } catch {
      setError("That did not save. Try again.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSnooze(occurrenceId: string) {
    setBusyId(occurrenceId);
    try {
      await snooze(occurrenceId, 60);
      await refresh();
    } catch {
      setError("That did not save. Try again.");
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <LoadingSpinner />;

  const nothingAtAll = agenda.total === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agenda"
        subtitle={
          agenda.overdue.length > 0
            ? `${agenda.overdue.length} overdue`
            : "What is coming up"
        }
        actions={
          <Link to={`/a/${slug}/reminders/new`}>
            <Button variant="primary" icon={<Plus size={15} />}>
              New reminder
            </Button>
          </Link>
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

      {nothingAtAll ? (
        <EmptyState
          icon={<BellRing size={22} />}
          title="No reminders yet"
          description="Set one up and it will ring, message or email whoever it is for — they need no app and no account."
          action={
            <Link to={`/a/${slug}/reminders/new`}>
              <Button variant="primary" icon={<Plus size={15} />}>
                New reminder
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          <Group
            title="Overdue"
            items={agenda.overdue}
            urgent
            showDay
            busyId={busyId}
            onDone={handleDone}
            onSnooze={handleSnooze}
          />
          <Group
            title="Today"
            items={agenda.today}
            busyId={busyId}
            onDone={handleDone}
            onSnooze={handleSnooze}
          />
          <Group
            title="This week"
            items={agenda.this_week}
            showDay
            busyId={busyId}
            onDone={handleDone}
            onSnooze={handleSnooze}
          />
          <Group
            title="Later"
            items={agenda.later}
            showDay
            busyId={busyId}
            onDone={handleDone}
            onSnooze={handleSnooze}
          />
        </div>
      )}
    </div>
  );
}
