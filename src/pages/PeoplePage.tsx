import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Users, Plus, Ban } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Button from "@/components/shared/Button";
import Badge from "@/components/shared/Badge";
import EmptyState from "@/components/shared/EmptyState";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import { listAgents, listPeople } from "@/api/reminders";
import type { Person } from "@/types/reminder";

/**
 * Everyone this agent reminds.
 *
 * These are not users. Amma has no login, no app and no English — her son set
 * her up from Chennai. So this page shows how each person can be reached and
 * when they must not be disturbed, and nothing about accounts.
 *
 * Opting out is shown and never editable. The plan is blunt about why: if a
 * business owner can re-enable someone who said STOP, the platform's sending
 * number gets reported, and that takes down every other account on it — not
 * just theirs. The server has no route that undoes it either.
 */
export default function PeoplePage() {
  const { slug } = useParams<{ slug: string }>();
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
        const roster = await listPeople(agent.id);
        if (!cancelled) setPeople(roster);
      } catch {
        if (!cancelled) setError("Could not load the people on this agent.");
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
        title="People"
        subtitle="Who this agent reminds. They need no account of their own."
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

      {people.length === 0 ? (
        <EmptyState
          icon={<Users size={22} />}
          title="Nobody here yet"
          description="People are added while you set up a reminder, so you never have to fill in two forms before anything works."
          action={
            <Link to={`/a/${slug}/reminders/new`}>
              <Button variant="primary" icon={<Plus size={15} />}>
                New reminder
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-bg-card">
          <ul className="divide-y divide-border">
            {people.map((person) => (
              <li
                key={person.id}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-text">
                    {person.name}
                    {person.is_account_holder && (
                      <span className="ml-2 text-xs font-normal text-text-dim">
                        (you)
                      </span>
                    )}
                  </p>
                  <p className="truncate text-xs text-text-dim">
                    {[person.email, person.phone, person.whatsapp]
                      .filter(Boolean)
                      .join(" · ") || "No way to reach them"}
                  </p>
                </div>

                <div className="shrink-0 text-xs text-text-dim">
                  {person.language.toUpperCase()} · {person.timezone}
                </div>

                <div className="shrink-0 text-xs text-text-dim">
                  quiet {person.quiet_hours_start.slice(0, 5)}–
                  {person.quiet_hours_end.slice(0, 5)}
                </div>

                {person.opted_out_at ? (
                  <Badge tone="danger" icon={<Ban size={11} />}>
                    opted out
                  </Badge>
                ) : (
                  <Badge tone="success">active</Badge>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {people.some((p) => p.opted_out_at) && (
        <p className="text-sm text-text-dim">
          Someone who opted out cannot be messaged again, and that cannot be
          undone from here or anywhere else in the product. It is what keeps the
          platform's number from being reported and every other account from
          going dark with it.
        </p>
      )}
    </div>
  );
}
