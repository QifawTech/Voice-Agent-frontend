import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ListChecks, Plus, ChevronRight } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Button from "@/components/shared/Button";
import Badge from "@/components/shared/Badge";
import EmptyState from "@/components/shared/EmptyState";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import { listAgents, listPeople, listReminders } from "@/api/reminders";
import { readRrule } from "@/components/reminders/ScheduleBuilder";
import type { Person, Reminder } from "@/types/reminder";

/**
 * Every reminder you set up, each listed once.
 *
 * The Agenda shows what is coming, so a daily reminder appears there thirty
 * times — Dec 15, Dec 16, Dec 17 — and the one you want to change is buried
 * among copies of itself. This page shows the reminders themselves: "Read",
 * "BP tablet", "Rent". Click one to change it. A reminder added later shows up
 * here on its own, because the list is read fresh from the server each time.
 */

const WEEKDAYS: Record<string, string> = {
  MO: "Monday",
  TU: "Tuesday",
  WE: "Wednesday",
  TH: "Thursday",
  FR: "Friday",
  SA: "Saturday",
  SU: "Sunday",
};

function ordinal(n: number): string {
  const rem = n % 100;
  if (rem >= 11 && rem <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** "Every day at 09:00", "On 14 Jan 2027" — the schedule in words. */
function whenText(r: Reminder): string {
  const time = r.time_of_day.slice(0, 5);
  if (r.schedule_kind === "repeating") {
    const { repeat, weekday, monthday } = readRrule(r.rrule);
    if (repeat === "weekly") return `Every ${WEEKDAYS[weekday] ?? weekday} at ${time}`;
    if (repeat === "monthly") return `Every month on the ${ordinal(monthday)} at ${time}`;
    if (repeat === "yearly") return `Every year at ${time}`;
    return `Every day at ${time}`;
  }
  if (r.due_date) {
    const label = r.schedule_kind === "expiry" ? "Expires" : "On";
    return `${label} ${formatDate(r.due_date)} at ${time}`;
  }
  return `At ${time}`;
}

export default function MyRemindersPage() {
  const { slug } = useParams<{ slug: string }>();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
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
        const [list, roster] = await Promise.all([
          listReminders(agent.id),
          listPeople(agent.id),
        ]);
        if (!cancelled) {
          setReminders(list);
          setPeople(roster);
        }
      } catch {
        if (!cancelled) setError("Could not load your reminders.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const nameOf = useMemo(() => {
    const byId = new Map(people.map((p) => [p.id, p.name]));
    return (id: string) => byId.get(id) ?? "someone";
  }, [people]);

  if (loading) return <LoadingSpinner />;

  const newButton = (
    <Link to={`/a/${slug}/reminders/new`}>
      <Button variant="primary" icon={<Plus size={15} />}>
        New reminder
      </Button>
    </Link>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="My reminders"
        subtitle="Every reminder you set up, listed once. Click one to change it."
        actions={newButton}
      />

      {error && (
        <div
          role="alert"
          className="rounded-ctl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {error}
        </div>
      )}

      {!error && reminders.length === 0 ? (
        <EmptyState
          icon={<ListChecks size={22} />}
          title="No reminders yet"
          description="Reminders you create will be listed here, so you can come back and change them."
          action={newButton}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-bg-card">
          <ul className="divide-y divide-border">
            {reminders.map((r) => (
              <li key={r.id}>
                <Link
                  to={`/a/${slug}/reminders/${r.id}`}
                  className="group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-bg-hover"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-text">{r.title}</p>
                    <p className="truncate text-xs text-text-dim">
                      for {nameOf(r.person_id)} · {whenText(r)} ·{" "}
                      {r.channel_ladder.join(" → ")}
                    </p>
                  </div>
                  <Badge tone="neutral">{r.category}</Badge>
                  {r.is_paused && <Badge tone="warning">paused</Badge>}
                  <ChevronRight
                    size={16}
                    aria-hidden
                    className="shrink-0 text-text-dim transition-transform group-hover:translate-x-0.5"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
