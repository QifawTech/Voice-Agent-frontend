import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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
import PresetPicker from "@/components/reminders/PresetPicker";
import WhatsAppPreviewPanel from "@/components/reminders/WhatsAppPreviewPanel";
import {
  createPerson,
  createReminder,
  deleteReminder,
  getReminderCatalogue,
  listAgents,
  listPeople,
  listReminders,
  previewWhatsAppDraft,
  sendNow,
  updateReminder,
} from "@/api/reminders";
import { getAgentConfig } from "@/api/agentConfig";
import { LANGUAGES } from "@/lib/constants";
import type {
  Channel,
  Person,
  ReminderCatalogue,
  ReminderCreate,
  ReminderPreset,
  ReminderSaved,
  WhatsAppPreview,
} from "@/types/reminder";

/**
 * Setting up one reminder.
 *
 * The steps are in the order the plan specifies, and the first one is the one
 * that matters: WHO is being reminded, asked before anything else, because it
 * changes everything after it. The person may not be the account holder — the
 * whole product exists for the case where it isn't. Amma has a basic phone, no
 * app and no English; her son sets this up in Chennai and sees a green tick.
 */

// Used only if the catalogue cannot be loaded. The real list comes from the
// server, with the intents and the 190 presets.
const FALLBACK_CATEGORIES = ["medicine", "bills", "documents", "personal"];

const LEAD_CHOICES = [0, 15, 30, 60, 120, 180];
const FOLLOW_UP_CHOICES = [1, 2, 3, 5, 7, 14, 30];

function leadLabel(minutes: number): string {
  if (minutes === 0) return "At the time itself";
  if (minutes < 60) return `${minutes} minutes before`;
  return `${minutes / 60} hour${minutes === 60 ? "" : "s"} before`;
}

function titleCase(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).replace(/_/g, " ");
}

const LADDERS: { value: Channel[]; label: string; hint: string }[] = [
  { value: ["email"], label: "Email only", hint: "The simplest: no phone line or WhatsApp needed" },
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

const CHANNEL_WORDS: Record<string, string> = {
  call: "calling",
  whatsapp: "WhatsApp",
  email: "email",
};

function joinWords(words: string[]): string {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const inputClass =
  "w-full rounded-ctl border border-border bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-accent";

export default function ReminderFormPage() {
  const { slug, reminderId } = useParams<{ slug: string; reminderId?: string }>();
  const navigate = useNavigate();
  const editing = Boolean(reminderId);

  const [agentId, setAgentId] = useState<string | null>(null);
  // Which channels can actually send for this agent right now, from Agent
  // config. null until loaded, or if that call fails — then nothing is
  // claimed either way rather than guessing.
  const [readyChannels, setReadyChannels] = useState<Record<string, boolean> | null>(null);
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

  // What the reminder is about, from the catalogue. Each intent says which of
  // the optional fields it uses, so the form only asks what matters: an
  // amount for a bill, a reason for a renewal, a lead time for a flight.
  const [catalogue, setCatalogue] = useState<ReminderCatalogue | null>(null);
  const [presetId, setPresetId] = useState<string | null>(null);
  const [intent, setIntent] = useState("take");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [reason, setReason] = useState("");
  const [instructions, setInstructions] = useState("");
  const [leadMinutes, setLeadMinutes] = useState(0);
  const [followUps, setFollowUps] = useState<number[]>([]);

  // The live WhatsApp preview.
  const [preview, setPreview] = useState<WhatsAppPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const previewAbort = useRef<AbortController | null>(null);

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

        // Best-effort: without the catalogue the form still works with a
        // short category list and no presets.
        getReminderCatalogue()
          .then((c) => {
            if (!cancelled) setCatalogue(c);
          })
          .catch(() => undefined);

        // Best-effort: the form works without it, it just says less.
        getAgentConfig(agent.id)
          .then((config) => {
            if (cancelled) return;
            setReadyChannels(
              Object.fromEntries(
                config.channels.map((c) => [
                  c.channel,
                  c.status === "own" || c.status === "platform",
                ]),
              ),
            );
          })
          .catch(() => undefined);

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
            setPresetId(existing.preset_id ?? null);
            setIntent(existing.intent ?? "custom");
            setAmount(existing.amount != null ? String(existing.amount) : "");
            setCurrency(existing.currency ?? "INR");
            setReason(existing.reason ?? "");
            setInstructions(existing.instructions ?? "");
            setLeadMinutes(existing.lead_minutes ?? 0);
            setFollowUps(existing.follow_up_days ?? []);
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

  const intentInfo = catalogue?.intents.find((i) => i.key === intent) ?? null;
  const uses = (field: string) => Boolean(intentInfo?.fields.includes(field));
  const preset = catalogue?.presets.find((p) => p.id === presetId) ?? null;

  function applyPreset(p: ReminderPreset) {
    // The title is replaced only if the owner has not typed their own.
    const previous = catalogue?.presets.find((x) => x.id === presetId);
    if (!title.trim() || (previous && title === previous.label)) setTitle(p.label);
    setPresetId(p.id);
    setCategory(p.category);
    setIntent(p.intent);
    setLeadMinutes(p.lead_minutes);
    setFollowUps(p.follow_up_days);
    setSchedule((current) => ({
      schedule_kind: p.schedule_kind,
      rrule: p.schedule_kind === "repeating" ? p.rrule : null,
      due_date: p.schedule_kind === "repeating" ? null : current.due_date,
      warn_before_days: p.schedule_kind === "repeating" ? null : p.warn_before_days,
      time_of_day: p.time_of_day.slice(0, 5),
    }));
  }

  // Only the fields this intent uses are sent; the others go as null, so an
  // edit that changes the intent also clears what no longer applies.
  function detailFields(): Pick<
    ReminderCreate,
    "intent" | "preset_id" | "amount" | "currency" | "reason" | "instructions" | "lead_minutes" | "follow_up_days"
  > {
    return {
      intent,
      preset_id: presetId,
      amount: uses("amount") && amount.trim() ? amount.trim() : null,
      currency: uses("amount") && amount.trim() ? currency.trim().toUpperCase() || "INR" : null,
      reason: uses("reason") && reason.trim() ? reason.trim() : null,
      instructions: uses("instructions") && instructions.trim() ? instructions.trim() : null,
      lead_minutes: uses("lead_minutes") ? leadMinutes : 0,
      follow_up_days: intentInfo?.allows_overdue && followUps.length ? followUps : null,
    };
  }

  // What the preview still needs before it can run.
  let previewWaitingFor: string | null = null;
  if (!title.trim()) previewWaitingFor = "say what the reminder is";
  else if (schedule.schedule_kind !== "repeating" && !schedule.due_date)
    previewWaitingFor = "choose the date";

  // Rebuild the preview shortly after the owner stops typing. The previous
  // request is cancelled, so an old answer never overwrites a newer one.
  const draftKey = JSON.stringify({
    personId, title, category, schedule, intent, amount, currency, reason, instructions,
    leadMinutes, followUps, presetId,
  });
  useEffect(() => {
    if (!agentId || previewWaitingFor) {
      setPreview(null);
      return;
    }
    const timer = window.setTimeout(async () => {
      previewAbort.current?.abort();
      const controller = new AbortController();
      previewAbort.current = controller;
      setPreviewLoading(true);
      setPreviewError(null);
      try {
        const result = await previewWhatsAppDraft(
          agentId,
          {
            ...(personId ? { person_id: personId } : {}),
            title,
            category,
            channel_ladder: ladder,
            schedule_kind: schedule.schedule_kind,
            rrule: schedule.rrule,
            due_date: schedule.due_date,
            warn_before_days: schedule.warn_before_days,
            time_of_day: schedule.time_of_day,
            ...detailFields(),
          } as ReminderCreate,
          controller.signal,
        );
        setPreview(result);
      } catch (err) {
        if (axios.isCancel(err)) return;
        setPreview(null);
        setPreviewError(describeError(err).replace("That did not save.", "The preview could not be built."));
      } finally {
        if (previewAbort.current === controller) setPreviewLoading(false);
      }
    }, 600);
    return () => window.clearTimeout(timer);
    // detailFields and ladder are covered by draftKey; the preview does not
    // depend on the ladder's order.
  }, [agentId, draftKey, previewWaitingFor]);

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
        ...detailFields(),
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

  // Said next to a greyed-out button. A disabled button with no reason is a
  // dead end: the owner cannot tell whether the form is broken or waiting.
  const missing: string[] = [];
  if (!editing && !personId) missing.push("choose who it is for");
  if (!title.trim()) missing.push("say what the reminder is");

  // What the ladder will really do for this agent, from Channel config — not a
  // sentence typed in once, which went stale the day an agent saved its own
  // WhatsApp number.
  const unreadyInLadder = readyChannels
    ? ladder.filter((ch) => readyChannels[ch] === false)
    : [];
  const readyInLadder = readyChannels
    ? ladder.filter((ch) => readyChannels[ch])
    : [];
  let ladderNote: ReactNode = null;
  if (readyChannels && unreadyInLadder.length > 0) {
    const configLink = (
      <Link to={`/a/${slug}/channels`} className="font-medium text-accent hover:underline">
        Channel config
      </Link>
    );
    ladderNote =
      readyInLadder.length === 0 ? (
        <span className="text-danger">
          None of these are set up for this agent yet, so this reminder would
          reach nobody. Set one up in {configLink}.
        </span>
      ) : (
        <>
          {capitalise(joinWords(unreadyInLadder.map((ch) => CHANNEL_WORDS[ch] ?? ch)))}{" "}
          {unreadyInLadder.length === 1 ? "is" : "are"} not set up for this
          agent yet, so {unreadyInLadder.length === 1 ? "that step is" : "those steps are"}{" "}
          skipped and recorded. Set {unreadyInLadder.length === 1 ? "it" : "them"} up
          in {configLink}.
        </>
      );
  }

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
                <Field label="Email" hint="Where email reminders go.">
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className={inputClass}
                    placeholder="name@example.com"
                  />
                </Field>
                <Field label="Phone" hint="For calls, and WhatsApp unless they use another number.">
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

        {/* 2 — Start from a preset */}
        {catalogue && catalogue.presets.length > 0 && (
          <section className="rounded-xl border border-border bg-bg-card p-5">
            <h2 className="mb-1 text-sm font-semibold text-text">Start from a preset</h2>
            <p className="mb-4 text-xs text-text-dim">
              Optional. A preset fills in the kind, the schedule, the warnings and the
              follow-ups. Everything stays editable.
            </p>
            <PresetPicker
              presets={catalogue.presets}
              selectedId={presetId}
              onPick={applyPreset}
              onClear={() => setPresetId(null)}
            />
          </section>
        )}

        {/* 3 — What */}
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
            <Field
              label="What should they do?"
              hint="Decides the wording of every message and which WhatsApp template is used."
            >
              <select
                value={intent}
                onChange={(e) => setIntent(e.target.value)}
                className={inputClass}
              >
                {(catalogue?.intents ?? [{ key: intent, label: titleCase(intent) }]).map((i) => (
                  <option key={i.key} value={i.key}>
                    {i.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Kind" hint="For grouping on the agenda.">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputClass}
              >
                {Array.from(new Set([...(catalogue?.categories ?? FALLBACK_CATEGORIES), category])).map(
                  (c) => (
                    <option key={c} value={c}>
                      {titleCase(c)}
                    </option>
                  ),
                )}
              </select>
            </Field>

            {uses("amount") && (
              <Field label="Amount (optional)" hint="Shown in the message: ₹2,350 is due on the 5th.">
                <div className="flex gap-2">
                  <input
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value.slice(0, 3))}
                    className={`${inputClass} w-20`}
                    aria-label="Currency"
                  />
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className={inputClass}
                    placeholder="2350"
                  />
                </div>
              </Field>
            )}

            {uses("lead_minutes") && (
              <Field label="How long before?" hint="When the reminder goes out, before the time itself.">
                <select
                  value={leadMinutes}
                  onChange={(e) => setLeadMinutes(Number(e.target.value))}
                  className={inputClass}
                >
                  {Array.from(new Set([...LEAD_CHOICES, leadMinutes]))
                    .sort((a, b) => a - b)
                    .map((m) => (
                      <option key={m} value={m}>
                        {leadLabel(m)}
                      </option>
                    ))}
                </select>
              </Field>
            )}
          </div>

          {uses("reason") && (
            <div className="mt-4">
              <Field
                label="Why this reminder? (optional)"
                hint={
                  preset?.reason
                    ? `Left empty, the message says: “${preset.reason}”. Keep it factual: no offers or prices.`
                    : "Left empty, a short general reason is used. Keep it factual: no offers or prices."
                }
              >
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={300}
                  className={inputClass}
                  placeholder={preset?.reason ?? "Needed for the US trip in March"}
                />
              </Field>
            </div>
          )}

          {uses("instructions") && (
            <div className="mt-4">
              <Field
                label="Instructions (optional)"
                hint="Read out on calls and written in emails. WhatsApp templates cannot carry it."
              >
                <textarea
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  rows={2}
                  maxLength={500}
                  className={inputClass}
                  placeholder="After dinner, with water"
                />
              </Field>
            </div>
          )}

          {intentInfo?.allows_overdue && (
            <div className="mt-4">
              <Field
                label="Follow up if it is still not done (optional)"
                hint="Each follow-up names the original due date."
              >
                <div className="flex flex-wrap gap-2">
                  {Array.from(new Set([...FOLLOW_UP_CHOICES, ...followUps]))
                    .sort((a, b) => a - b)
                    .map((d) => {
                      const on = followUps.includes(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            setFollowUps((list) =>
                              on ? list.filter((x) => x !== d) : [...list, d].sort((a, b) => a - b),
                            )
                          }
                          className={
                            on
                              ? "rounded-full border border-accent bg-accent/10 px-3 py-1 text-xs font-medium text-accent"
                              : "rounded-full border border-border px-3 py-1 text-xs text-text-muted hover:border-border-light"
                          }
                        >
                          {d === 1 ? "1 day after" : `${d} days after`}
                        </button>
                      );
                    })}
                </div>
              </Field>
            </div>
          )}
        </section>

        {/* 4 — When */}
        <section className="rounded-xl border border-border bg-bg-card p-5">
          <h2 className="mb-4 text-sm font-semibold text-text">When?</h2>
          <ScheduleBuilder
            value={schedule}
            onChange={setSchedule}
            error={scheduleError}
            describedAs={preview?.schedule}
          />
        </section>

        {/* 5 — How */}
        <section className="rounded-xl border border-border bg-bg-card p-5">
          <h2 className="mb-1 text-sm font-semibold text-text">How to reach them?</h2>
          <p className="mb-4 text-xs text-text-dim">
            Tried in order, until someone answers. {ladderNote}
          </p>
          <div className="space-y-2">
            {LADDERS.map((option) => {
              const on = option.value.join(",") === ladder.join(",");
              return (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => setLadder(option.value)}
                  aria-pressed={on}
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

        {/* 6 — What WhatsApp will send */}
        <WhatsAppPreviewPanel
          preview={preview}
          loading={previewLoading}
          error={previewError}
          inLadder={ladder.includes("whatsapp")}
          waitingFor={previewWaitingFor}
          channelsLink={`/a/${slug}/channels`}
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <Button type="submit" variant="primary" loading={saving} disabled={!canSave}>
            {editing ? "Save changes" : "Create reminder"}
          </Button>
          {!canSave && missing.length > 0 && (
            <p className="text-xs text-text-dim">
              To {editing ? "save" : "create"} it, {joinWords(missing)}.
            </p>
          )}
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
