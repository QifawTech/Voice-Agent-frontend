import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Send, Trash2 } from "lucide-react";
import axios from "axios";
import PageHeader from "@/components/shared/PageHeader";
import Button from "@/components/shared/Button";
import Field from "@/components/shared/Field";
import LoadingSpinner from "@/components/shared/LoadingSpinner";
import ScheduleBuilder, {
  DEFAULT_SCHEDULE,
  type ScheduleValue,
} from "@/components/reminders/ScheduleBuilder";
import {
  createPerson,
  createReminder,
  deleteReminder,
  listAgents,
  listPeople,
  listReminders,
  sendNow,
  updateReminder,
} from "@/api/reminders";
import { LANGUAGES } from "@/lib/constants";
import type { Channel, Person, ReminderSaved } from "@/types/reminder";

/**
 * Setting up one reminder.
 *
 * The steps are in the order the plan specifies, and the first one is the one
 * that matters: WHO is being reminded, asked before anything else, because it
 * changes everything after it. The person may not be the account holder — the
 * whole product exists for the case where it isn't. Amma has a basic phone, no
 * app and no English; her son sets this up in Chennai and sees a green tick.
 */

const CATEGORIES = [
  { value: "medicine", label: "Medicine" },
  { value: "bill", label: "Bill" },
  { value: "renewal", label: "Renewal" },
  { value: "document", label: "Document" },
  { value: "personal", label: "Personal" },
];

const LADDERS: { value: Channel[]; label: string; hint: string }[] = [
  { value: ["email"], label: "Email only", hint: "The only channel working today" },
  {
    value: ["call", "whatsapp", "email"],
    label: "Call → WhatsApp → Email",
    hint: "For medicine: a ringing phone cannot be swiped away",
  },
  {
    value: ["whatsapp", "call", "email"],
    label: "WhatsApp → Call → Email",
    hint: "For bills: less urgent, cheaper",
  },
];

const inputClass =
  "w-full rounded-ctl border border-border bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-accent";

export default function ReminderFormPage() {
  const { slug, reminderId } = useParams<{ slug: string; reminderId?: string }>();
  const navigate = useNavigate();
  const editing = Boolean(reminderId);

  const [agentId, setAgentId] = useState<string | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scheduleError, setScheduleError] = useState<string | undefined>();
  const [saved, setSaved] = useState<ReminderSaved | null>(null);

  // The reminder itself
  const [personId, setPersonId] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("medicine");
  const [schedule, setSchedule] = useState<ScheduleValue>(DEFAULT_SCHEDULE);
  const [ladder, setLadder] = useState<Channel[]>(["email"]);

  // Adding a person inline, because being sent away to another screen in the
  // middle of making a reminder is how people abandon the form.
  const [addingPerson, setAddingPerson] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  // The language the call speaks. Defaulting this to English would quietly
  // undo the point of the product: Amma's reminder has to arrive in Tamil, and
  // nobody setting her up is going to think to go and change it afterwards.
  const [newLanguage, setNewLanguage] = useState("english");
  const [consent, setConsent] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const agents = await listAgents();
        const agent = agents.find((a) => a.slug === slug);
        if (!agent) {
          if (!cancelled) {
            setError("That agent does not exist.");
            setLoading(false);
          }
          return;
        }
        if (cancelled) return;
        setAgentId(agent.id);

        const roster = await listPeople(agent.id);
        if (cancelled) return;
        setPeople(roster);
        if (roster.length > 0) setPersonId((p) => p || roster[0].id);

        if (reminderId) {
          const all = await listReminders(agent.id);
          const existing = all.find((r) => r.id === reminderId);
          if (existing && !cancelled) {
            setPersonId(existing.person_id);
            setTitle(existing.title);
            setCategory(existing.category);
            setLadder(existing.channel_ladder);
            setSchedule({
              schedule_kind: existing.schedule_kind,
              rrule: existing.rrule,
              due_date: existing.due_date,
              warn_before_days: existing.warn_before_days,
              time_of_day: existing.time_of_day.slice(0, 5),
            });
          }
        }
      } catch {
        if (!cancelled) setError("Could not load this page.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [slug, reminderId]);

  const chosenPerson = useMemo(
    () => people.find((p) => p.id === personId) ?? null,
    [people, personId],
  );

  function describeError(err: unknown): string {
    if (axios.isAxiosError(err) && err.response?.data?.detail) {
      const detail = err.response.data.detail;
      if (typeof detail === "string") return detail;
      // FastAPI validation errors arrive as a list; the message is the useful
      // part and is already written to be read by a person.
      if (Array.isArray(detail) && detail[0]?.msg) {
        return String(detail[0].msg).replace(/^Value error,\s*/, "");
      }
    }
    return "That did not save.";
  }

  async function addPerson() {
    if (!agentId) return;
    setSaving(true);
    setError(null);
    try {
      const person = await createPerson(agentId, {
        name: newName,
        email: newEmail || null,
        phone: newPhone || null,
        language: newLanguage,
        consent_confirmed: consent,
      });
      setPeople((list) => [...list, person]);
      setPersonId(person.id);
      setAddingPerson(false);
      setNewName("");
      setNewEmail("");
      setNewPhone("");
      setNewLanguage("english");
      setConsent(false);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setSaving(false);
    }
  }

  async function save() {
    if (!agentId) return;
    setSaving(true);
    setError(null);
    setScheduleError(undefined);
    try {
      const body = {
        title,
        category,
        channel_ladder: ladder,
        schedule_kind: schedule.schedule_kind,
        rrule: schedule.rrule,
        due_date: schedule.due_date,
        warn_before_days: schedule.warn_before_days,
        time_of_day: schedule.time_of_day,
      };

      const result = editing
        ? await updateReminder(agentId, reminderId!, body)
        : await createReminder(agentId, { ...body, person_id: personId });

      setSaved(result);
    } catch (err) {
      const message = describeError(err);
      // Schedule complaints belong on the schedule control, not at the top of
      // the page where they read as "something went wrong".
      if (/schedule|rrule|expir|repeat|date/i.test(message)) {
        setScheduleError(message);
      } else {
        setError(message);
      }
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!agentId || !reminderId) return;
    setSaving(true);
    try {
      await deleteReminder(agentId, reminderId);
      navigate(`/a/${slug}/reminders`);
    } catch (err) {
      setError(describeError(err));
      setSaving(false);
    }
  }

  if (loading) return <LoadingSpinner />;

  // After saving: the proof step. Nobody trusts a reminder system until they
  // have seen one arrive, so this is where the test button lives.
  if (saved) {
    const produced = saved.occurrences_created;
    return (
      <div className="space-y-6">
        <PageHeader
          title={editing ? "Reminder updated" : "Reminder created"}
          subtitle={saved.schedule}
        />

        <div
          className={
            produced === 0
              ? "rounded-xl border border-danger/30 bg-danger/5 p-5"
              : "rounded-xl border border-border bg-bg-card p-5"
          }
        >
          {produced === 0 ? (
            <>
              <p className="text-sm font-medium text-danger">
                This schedule produced no reminders at all.
              </p>
              <p className="mt-1 text-sm text-text-muted">
                Nothing will ever fire. Go back and check the dates — an expiry
                already in the past generates nothing.
              </p>
            </>
          ) : (
            <>
              <p className="text-sm text-text">
                <span className="font-semibold">{produced}</span> reminder
                {produced === 1 ? "" : "s"} scheduled.
              </p>
              {saved.next_due_local && (
                <p className="mt-1 text-sm text-text-muted">
                  The first one is{" "}
                  {saved.next_due_local.replace("T", " ").slice(0, 16)} —
                  {chosenPerson
                    ? ` local time for ${chosenPerson.name}.`
                    : " local time for the person being reminded."}
                </p>
              )}
              {saved.schedule_changed && saved.occurrences_cancelled ? (
                <p className="mt-1 text-xs text-text-dim">
                  {saved.occurrences_cancelled} previously scheduled moment
                  {saved.occurrences_cancelled === 1 ? " was" : "s were"} replaced.
                  Anything already sent was left alone.
                </p>
              ) : null}
            </>
          )}
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button
            variant="primary"
            icon={<Send size={15} />}
            loading={saving}
            onClick={async () => {
              if (!agentId) return;
              setSaving(true);
              try {
                await sendNow(agentId, saved.reminder.id);
                setError(null);
              } catch (err) {
                setError(describeError(err));
              } finally {
                setSaving(false);
              }
            }}
          >
            Send one now
          </Button>
          <Link to={`/a/${slug}/reminders`}>
            <Button variant="secondary">Back to the agenda</Button>
          </Link>
        </div>

        <p className="text-sm text-text-dim">
          “Send one now” writes a single reminder due this minute and lets the
          normal sending path handle it. It is how you hear it ring once before
          trusting it.
        </p>

        {error && (
          <div
            role="alert"
            className="rounded-ctl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
          >
            {error}
          </div>
        )}
      </div>
    );
  }

  const canSave = Boolean(title.trim() && (editing || personId));

  return (
    <div className="space-y-6">
      <PageHeader
        title={editing ? "Edit reminder" : "New reminder"}
        subtitle={
          editing
            ? "Changing when it fires rebuilds what is still ahead. Anything already sent stays."
            : "Who it is for comes first — it changes everything after it."
        }
        actions={
          <Link to={`/a/${slug}/reminders`}>
            <Button variant="ghost" icon={<ArrowLeft size={15} />}>
              Back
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

      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        {/* 1 — Who */}
        <section className="rounded-xl border border-border bg-bg-card p-5">
          <h2 className="mb-4 text-sm font-semibold text-text">
            Who is being reminded?
          </h2>

          {people.length === 0 && !addingPerson && (
            <p className="mb-3 text-sm text-text-muted">
              Nobody on this agent yet. The person being reminded needs no
              account and no app — just a way to reach them.
            </p>
          )}

          {people.length > 0 && !addingPerson && (
            <Field
              label="Person"
              hint={
                chosenPerson?.opted_out_at
                  ? undefined
                  : "They will be reached in their own language and timezone."
              }
              error={
                chosenPerson?.opted_out_at
                  ? `${chosenPerson.name} opted out and cannot be sent reminders.`
                  : undefined
              }
            >
              <select
                value={personId}
                onChange={(e) => setPersonId(e.target.value)}
                disabled={editing}
                className={inputClass}
              >
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.opted_out_at ? " (opted out)" : ""}
                  </option>
                ))}
              </select>
            </Field>
          )}

          {editing && (
            <p className="mt-2 text-xs text-text-dim">
              A reminder cannot be moved to a different person: the reminders
              already sent went to this one, and the history has to stay true.
            </p>
          )}

          {!editing && !addingPerson && (
            <button
              type="button"
              onClick={() => setAddingPerson(true)}
              className="mt-3 text-sm font-medium text-accent hover:underline"
            >
              Add someone new
            </button>
          )}

          {addingPerson && (
            <div className="mt-2 space-y-4">
              <Field label="Their name">
                <input
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className={inputClass}
                  placeholder="Amma"
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Email" hint="The only channel working today.">
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className={inputClass}
                    placeholder="name@example.com"
                  />
                </Field>
                <Field label="Phone" hint="For when calling is switched on.">
                  <input
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className={inputClass}
                    placeholder="+91 98410 00000"
                  />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Language"
                  hint="What the call speaks. Email is English either way."
                >
                  <select
                    value={newLanguage}
                    onChange={(e) => setNewLanguage(e.target.value)}
                    className={inputClass}
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <label className="flex items-start gap-2.5 text-sm text-text-muted">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  This person has agreed to be contacted. We record who
                  confirmed it and when — this platform does not call anyone
                  whose consent has not been recorded.
                </span>
              </label>

              <div className="flex gap-2.5">
                <Button
                  type="button"
                  variant="primary"
                  loading={saving}
                  disabled={!newName.trim() || !consent || (!newEmail && !newPhone)}
                  onClick={() => void addPerson()}
                >
                  Add them
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setAddingPerson(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </section>

        {/* 2 — What */}
        <section className="rounded-xl border border-border bg-bg-card p-5">
          <h2 className="mb-4 text-sm font-semibold text-text">
            What is the reminder?
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="What is it?">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={255}
                className={inputClass}
                placeholder="BP tablet"
              />
            </Field>
            <Field label="Kind">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputClass}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </section>

        {/* 3 — When */}
        <section className="rounded-xl border border-border bg-bg-card p-5">
          <h2 className="mb-4 text-sm font-semibold text-text">When?</h2>
          <ScheduleBuilder
            value={schedule}
            onChange={setSchedule}
            error={scheduleError}
          />
        </section>

        {/* 4 — How */}
        <section className="rounded-xl border border-border bg-bg-card p-5">
          <h2 className="mb-1 text-sm font-semibold text-text">How to reach them?</h2>
          <p className="mb-4 text-xs text-text-dim">
            Tried in order, until someone answers. Calling and WhatsApp are not
            connected yet, so those rungs are skipped and recorded — the
            reminder still arrives by email.
          </p>
          <div className="space-y-2">
            {LADDERS.map((option) => {
              const on = option.value.join(",") === ladder.join(",");
              return (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => setLadder(option.value)}
                  className={
                    on
                      ? "block w-full rounded-ctl border border-accent bg-accent/10 px-3 py-2.5 text-left"
                      : "block w-full rounded-ctl border border-border px-3 py-2.5 text-left hover:border-border-light"
                  }
                >
                  <span className="block text-sm font-medium text-text">
                    {option.label}
                  </span>
                  <span className="block text-xs text-text-dim">{option.hint}</span>
                </button>
              );
            })}
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button type="submit" variant="primary" loading={saving} disabled={!canSave}>
            {editing ? "Save changes" : "Create reminder"}
          </Button>
          {editing && (
            <Button
              type="button"
              variant="danger"
              icon={<Trash2 size={15} />}
              disabled={saving}
              onClick={() => void remove()}
            >
              Delete
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
