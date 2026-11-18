import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Users, Plus, Ban } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Button from "@/components/shared/Button";
import Badge from "@/components/shared/Badge";
import EmptyState from "@/components/shared/EmptyState";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import { listAgents, listPeople, updatePerson } from "@/api/reminders";
import { LANGUAGES, spokenLanguage } from "@/lib/constants";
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
 *
 * Language is editable here, and this is the only place it can be changed.
 * Everyone created before the picker existed is stored as "en", so without
 * this the one thing the product is for — a Tamil voice at 21:00 — would need
 * a hand-written PATCH for every person already on the roster.
 */
export default function PeoplePage() {
  const { slug } = useParams<{ slug: string }>();
  const [agentId, setAgentId] = useState<string | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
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
        if (!cancelled) {
          setAgentId(agent.id);
          setPeople(roster);
        }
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

  async function changeLanguage(person: Person, language: string) {
    if (!agentId) return;
    setSavingId(person.id);
    setError(null);
    try {
      const saved = await updatePerson(agentId, person.id, { language });
      setPeople((list) => list.map((p) => (p.id === saved.id ? saved : p)));
    } catch {
      setError(`Could not change the language for ${person.name}.`);
    } finally {
      setSavingId(null);
    }
  }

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

                <div className="flex shrink-0 items-center gap-2">
                  <select
                    aria-label={`Language for ${person.name}`}
                    value={spokenLanguage(person.language)}
                    // Nothing will ever be spoken to someone who opted out, in
                    // any language. Leaving this editable invites the owner to
                    // fiddle with a setting that cannot have an effect.
                    disabled={savingId === person.id || person.opted_out_at !== null}
                    onChange={(e) => void changeLanguage(person, e.target.value)}
                    className="rounded-ctl border border-border bg-bg-card px-2 py-1 text-xs text-text outline-none focus:border-accent disabled:opacity-50"
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.name}
                      </option>
                    ))}
                  </select>
                  <span className="text-xs text-text-dim">{person.timezone}</span>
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

      {people.length > 0 && (
        <p className="text-sm text-text-dim">
          Language changes what a call says, not what an email says — reminder
          emails are English for now. Anyone added before this picker existed
          reads as English here, which is what they would have been spoken to
          in anyway.
        </p>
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
