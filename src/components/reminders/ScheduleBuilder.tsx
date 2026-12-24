import Field from "@/components/shared/Field";
import type { ScheduleKind } from "@/types/reminder";

/**
 * When a reminder fires.
 *
 * The problem: nobody is going to type FREQ=MONTHLY;BYMONTHDAY=5. But the
 * engine needs exactly that, and it needs all three shapes, because adding the
 * third one later means rewriting occurrence generation:
 *
 *   repeating   electricity bill, 5th of every month   -> a repeat rule
 *   once        dentist on 14 January, 10:30           -> a date, optional warnings
 *   expiry      passport expires 12 March 2027         -> a date plus warnings
 *   balance     FASTag running low                     -> not built yet
 *
 * A preset can carry a rule this control has no words for ("08:00 and 20:00
 * every day", "every six months on the 1st"). That rule is kept exactly as it
 * is, shown in the server's plain words, until the owner picks another one.
 *
 * So this control speaks plain English and emits the rule. The expiry shape is
 * the one people get wrong: a passport reminder ON the expiry day is useless,
 * because most countries refuse entry with under six months left. Hence the
 * warnings before it, which default to nine months, three months, one month
 * and the day itself.
 */

export interface ScheduleValue {
  schedule_kind: ScheduleKind;
  rrule: string | null;
  due_date: string | null;
  warn_before_days: number[] | null;
  time_of_day: string;
}

export const DEFAULT_SCHEDULE: ScheduleValue = {
  schedule_kind: "repeating",
  rrule: "FREQ=DAILY",
  due_date: null,
  warn_before_days: null,
  time_of_day: "09:00",
};

type Repeat = "daily" | "weekly" | "monthly" | "yearly";

const WEEKDAYS = [
  { value: "MO", label: "Mon" },
  { value: "TU", label: "Tue" },
  { value: "WE", label: "Wed" },
  { value: "TH", label: "Thu" },
  { value: "FR", label: "Fri" },
  { value: "SA", label: "Sat" },
  { value: "SU", label: "Sun" },
];

const WARNING_CHOICES = [
  { days: 270, label: "9 months before" },
  { days: 180, label: "6 months before" },
  { days: 90, label: "3 months before" },
  { days: 30, label: "1 month before" },
  { days: 7, label: "1 week before" },
  { days: 0, label: "On the day" },
];

const DEFAULT_WARNINGS = [270, 90, 30, 0];

// A one-time reminder warns nobody by default: the dentist on the 14th is
// usually wanted on the day. The owner adds a day or a week before if useful.
const ONCE_WARNING_CHOICES = [
  { days: 7, label: "1 week before" },
  { days: 3, label: "3 days before" },
  { days: 1, label: "1 day before" },
];

function daysLabel(days: number): string {
  if (days === 0) return "On the day";
  if (days === 1) return "1 day before";
  if (days % 30 === 0) return `${days / 30} month${days === 30 ? "" : "s"} before`;
  if (days % 7 === 0) return `${days / 7} week${days === 7 ? "" : "s"} before`;
  return `${days} days before`;
}

/** The standard chips, plus any day a preset chose that is not among them. */
function warningChoices(base: { days: number; label: string }[], chosen: number[]) {
  const known = new Set(base.map((c) => c.days));
  const extra = chosen.filter((d) => !known.has(d)).map((d) => ({ days: d, label: daysLabel(d) }));
  return [...base, ...extra].sort((a, b) => b.days - a.days);
}

/** Pull the shape back out of an rrule, so editing shows what was saved. */
export function readRrule(rrule: string | null): {
  repeat: Repeat;
  weekday: string;
  monthday: number;
} {
  const fallback = { repeat: "daily" as Repeat, weekday: "MO", monthday: 1 };
  if (!rrule) return fallback;

  const parts = Object.fromEntries(
    rrule.split(";").map((p) => {
      const [k, v] = p.split("=");
      return [k.toUpperCase(), v];
    }),
  );

  const freq = (parts.FREQ ?? "DAILY").toUpperCase();
  const repeat: Repeat =
    freq === "WEEKLY"
      ? "weekly"
      : freq === "MONTHLY"
        ? "monthly"
        : freq === "YEARLY"
          ? "yearly"
          : "daily";

  return {
    repeat,
    weekday: parts.BYDAY ?? "MO",
    monthday: Number(parts.BYMONTHDAY ?? 1),
  };
}

function buildRrule(repeat: Repeat, weekday: string, monthday: number): string {
  switch (repeat) {
    case "weekly":
      return `FREQ=WEEKLY;BYDAY=${weekday}`;
    case "monthly":
      return `FREQ=MONTHLY;BYMONTHDAY=${monthday}`;
    case "yearly":
      return "FREQ=YEARLY";
    default:
      return "FREQ=DAILY";
  }
}

const selectClass =
  "w-full rounded-ctl border border-border bg-bg-card px-3 py-2 text-sm text-text outline-none focus:border-accent";

/** True when the rule is one this control can show and rebuild exactly. */
export function isSimpleRrule(rrule: string | null): boolean {
  if (!rrule) return true;
  const { repeat, weekday, monthday } = readRrule(rrule);
  return buildRrule(repeat, weekday, monthday) === rrule.toUpperCase();
}

interface Props {
  value: ScheduleValue;
  onChange: (next: ScheduleValue) => void;
  /** Server-side complaint about the schedule, shown on the right control. */
  error?: string;
  /** The server's plain words for the current rule, when it has them. */
  describedAs?: string | null;
}

const KIND_BUTTON_ON = "rounded-ctl border border-accent bg-accent/10 px-3 py-2.5 text-left";
const KIND_BUTTON_OFF =
  "rounded-ctl border border-border bg-bg-card px-3 py-2.5 text-left hover:border-border-light";

export default function ScheduleBuilder({ value, onChange, error, describedAs }: Props) {
  const { repeat, weekday, monthday } = readRrule(value.rrule);
  const custom = value.schedule_kind === "repeating" && !isSimpleRrule(value.rrule);

  function setRepeating(next: Partial<{ repeat: Repeat; weekday: string; monthday: number }>) {
    const r = next.repeat ?? repeat;
    const w = next.weekday ?? weekday;
    const m = next.monthday ?? monthday;
    onChange({
      ...value,
      schedule_kind: "repeating",
      rrule: buildRrule(r, w, m),
      due_date: null,
      warn_before_days: null,
    });
  }

  function toggleWarning(days: number) {
    const current =
      value.warn_before_days ?? (value.schedule_kind === "expiry" ? DEFAULT_WARNINGS : []);
    const next = current.includes(days)
      ? current.filter((d) => d !== days)
      : [...current, days].sort((a, b) => b - a);
    onChange({ ...value, warn_before_days: next });
  }

  return (
    <div className="space-y-4">
      <Field label="What kind of reminder is this?">
        <div className="grid gap-2 sm:grid-cols-3">
          <button
            type="button"
            onClick={() =>
              onChange({
                ...value,
                schedule_kind: "repeating",
                rrule: value.rrule ?? "FREQ=DAILY",
                due_date: null,
                warn_before_days: null,
              })
            }
            // Without aria-pressed a screen reader announces two identical
            // buttons and never says which one is chosen.
            aria-pressed={value.schedule_kind === "repeating"}
            className={value.schedule_kind === "repeating" ? KIND_BUTTON_ON : KIND_BUTTON_OFF}
          >
            <span className="block text-sm font-medium text-text">
              It happens again and again
            </span>
            <span className="block text-xs text-text-dim">
              A tablet every night, a bill every month
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onChange({
                ...value,
                schedule_kind: "once",
                rrule: null,
                due_date: value.due_date,
                warn_before_days: value.schedule_kind === "once" ? value.warn_before_days : [],
              })
            }
            aria-pressed={value.schedule_kind === "once"}
            className={value.schedule_kind === "once" ? KIND_BUTTON_ON : KIND_BUTTON_OFF}
          >
            <span className="block text-sm font-medium text-text">It happens once</span>
            <span className="block text-xs text-text-dim">
              An appointment, a flight, a deadline
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onChange({
                ...value,
                schedule_kind: "expiry",
                rrule: null,
                due_date: value.due_date,
                warn_before_days:
                  value.schedule_kind === "expiry" && value.warn_before_days
                    ? value.warn_before_days
                    : DEFAULT_WARNINGS,
              })
            }
            aria-pressed={value.schedule_kind === "expiry"}
            className={value.schedule_kind === "expiry" ? KIND_BUTTON_ON : KIND_BUTTON_OFF}
          >
            <span className="block text-sm font-medium text-text">
              Something expires once
            </span>
            <span className="block text-xs text-text-dim">
              A passport, a licence, an insurance policy
            </span>
          </button>
        </div>
      </Field>

      {value.schedule_kind === "repeating" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="How often?">
            <select
              value={custom ? "custom" : repeat}
              onChange={(e) => {
                if (e.target.value !== "custom") setRepeating({ repeat: e.target.value as Repeat });
              }}
              className={selectClass}
            >
              {custom && <option value="custom">As the preset set it</option>}
              <option value="daily">Every day</option>
              <option value="weekly">Every week</option>
              <option value="monthly">Every month</option>
              <option value="yearly">Every year</option>
            </select>
          </Field>

          {custom && (
            <p className="self-end text-xs text-text-dim sm:col-span-1">
              {describedAs ? `${describedAs}.` : value.rrule} Pick another option to change it.
            </p>
          )}

          {!custom && repeat === "weekly" && (
            <Field label="Which day?">
              <select
                value={weekday}
                onChange={(e) => setRepeating({ weekday: e.target.value })}
                className={selectClass}
              >
                {WEEKDAYS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
            </Field>
          )}

          {!custom && repeat === "monthly" && (
            <Field
              label="Which date?"
              hint="A month without this date is skipped, not moved."
            >
              <select
                value={monthday}
                onChange={(e) => setRepeating({ monthday: Number(e.target.value) })}
                className={selectClass}
              >
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <Field
            label={value.schedule_kind === "once" ? "On what date?" : "When does it expire?"}
            error={error}
            hint={
              error
                ? undefined
                : value.schedule_kind === "once"
                  ? "The day it happens: the appointment, the flight, the deadline."
                  : "The date on the document itself."
            }
          >
            <input
              type="date"
              value={value.due_date ?? ""}
              onChange={(e) =>
                onChange({ ...value, due_date: e.target.value || null })
              }
              className={selectClass}
            />
          </Field>

          <Field
            label={value.schedule_kind === "once" ? "Also remind before it (optional)" : "Warn before it does"}
            hint={
              value.schedule_kind === "once"
                ? "Each warning names the date it is about, not the day it is sent."
                : "A passport reminder on the expiry day is too late — most countries refuse entry with under six months left."
            }
          >
            <div className="flex flex-wrap gap-2">
              {warningChoices(
                value.schedule_kind === "once" ? ONCE_WARNING_CHOICES : WARNING_CHOICES,
                value.warn_before_days ?? [],
              ).map((choice) => {
                const chosen =
                  value.warn_before_days ?? (value.schedule_kind === "expiry" ? DEFAULT_WARNINGS : []);
                const on = chosen.includes(choice.days);
                return (
                  <button
                    key={choice.days}
                    type="button"
                    onClick={() => toggleWarning(choice.days)}
                    aria-pressed={on}
                    className={
                      on
                        ? "rounded-full border border-accent bg-accent/10 px-3 py-1 text-xs font-medium text-accent"
                        : "rounded-full border border-border px-3 py-1 text-xs text-text-muted hover:border-border-light"
                    }
                  >
                    {choice.label}
                  </button>
                );
              })}
            </div>
          </Field>
        </div>
      )}

      {/* A rule with its own times ("08:00 and 20:00") ignores this box. */}
      {!(custom && /BYHOUR=/i.test(value.rrule ?? "")) && (
        <Field
          label="At what time?"
          hint="In the timezone of the person being reminded, not yours."
        >
          <input
            type="time"
            value={value.time_of_day}
            onChange={(e) => onChange({ ...value, time_of_day: e.target.value })}
            className={selectClass}
          />
        </Field>
      )}

      {value.schedule_kind === "repeating" && error && (
        <p className="text-xs text-danger">{error}</p>
      )}
    </div>
  );
}
