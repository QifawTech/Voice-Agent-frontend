import { useMemo, useState } from "react";
import axios from "axios";
import { Check, RotateCcw, Save } from "lucide-react";
import { updateAgent } from "@/api/reminders";
import { useAgentStore } from "@/stores/agentStore";
import type { Agent } from "@/types/reminder";
import Button from "@/components/shared/Button";
import Field from "@/components/shared/Field";
import { Card, CardBody, CardHeader } from "@/components/shared/Card";
import { cn } from "@/lib/utils";

/**
 * What WhatsApp says back after someone taps a button.
 *
 * The problem: Amma taps "Done" and nothing happens on her phone. She cannot
 * tell whether the tap worked, so she taps again or rings her son. A short
 * reply closes that loop.
 *
 * WhatsApp allows any text for 24 hours after the person writes to the
 * number, and a tap counts. So these need no Meta approval and the owner
 * writes them freely. They are fixed texts, not an AI answering.
 *
 * Saved as voice_config.tap_replies on the agent. The server checks them again
 * (app/services/tap_replies.py), and its built-in wording must match
 * DEFAULTS below.
 */

type Action = "done" | "snooze" | "stop" | "other";
type Replies = Record<Action, string>;

const DEFAULTS: Replies = {
  done: "Thank you, {name}. {reminder} is marked as done ✅",
  snooze: "Okay, {name}. I will remind you about {reminder} again at {time}.",
  stop: "You will not get any more reminders from this number.",
  other: "Thank you, {name}. Please tap one of the buttons on the reminder to answer it.",
};

const ACTIONS: { key: Action; label: string; when: string; blanks: string[] }[] = [
  { key: "done", label: "After “Done”", when: "They tapped Done (or Taken).", blanks: ["name", "reminder"] },
  {
    key: "snooze",
    label: "After “Remind me later”",
    when: "They asked to be reminded again. {time} is when that will be.",
    blanks: ["name", "reminder", "time"],
  },
  { key: "stop", label: "After STOP", when: "They typed or tapped STOP. This is the last message they get.", blanks: ["name"] },
  {
    key: "other",
    label: "After any other message",
    when: "They typed something instead of tapping a button.",
    blanks: ["name"],
  },
];

const MAX_CHARS = 500;
const EXAMPLE = { name: "Amma", reminder: "BP tablet", time: "9:30 pm" };

function readSaved(agent: Agent): Replies {
  const raw = (agent.voice_config ?? {}).tap_replies as Partial<Replies> | undefined;
  return {
    done: raw?.done ?? DEFAULTS.done,
    snooze: raw?.snooze ?? DEFAULTS.snooze,
    stop: raw?.stop ?? DEFAULTS.stop,
    other: raw?.other ?? DEFAULTS.other,
  };
}

function preview(text: string): string {
  return text
    .replace(/\{(\w+)\}/g, (m, key: keyof typeof EXAMPLE) => EXAMPLE[key] ?? m)
    .replace(/[ \t]+([,.!?])/g, "$1")
    .replace(/,([.!?])/g, "$1")
    .trim();
}

function problemFor(text: string, blanks: string[]): string | undefined {
  if (text.length > MAX_CHARS) return `Keep it under ${MAX_CHARS} characters.`;
  for (const m of text.matchAll(/\{([^{}]*)\}/g)) {
    if (!blanks.includes(m[1])) {
      return `{${m[1]}} cannot be used here. You can use: ${blanks.map((b) => `{${b}}`).join(", ")}.`;
    }
  }
  return undefined;
}

function errorText(e: unknown, fallback: string): string {
  if (axios.isAxiosError(e) && typeof e.response?.data?.detail === "string") {
    return e.response.data.detail;
  }
  return fallback;
}

interface Props {
  agent: Agent;
  /** Called with the saved agent, so the page and the other cards see it. */
  onSaved: (agent: Agent) => void;
}

export default function AgentTapRepliesCard({ agent, onSaved }: Props) {
  const replaceAgent = useAgentStore((s) => s.replace);
  const [saved, setSaved] = useState<Replies>(() => readSaved(agent));
  const [draft, setDraft] = useState<Replies>(() => readSaved(agent));
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);

  const problems = useMemo(() => {
    const out: Partial<Record<Action, string>> = {};
    for (const a of ACTIONS) {
      const p = problemFor(draft[a.key], a.blanks);
      if (p) out[a.key] = p;
    }
    return out;
  }, [draft]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const hasProblem = Object.keys(problems).length > 0;

  function set(key: Action, value: string) {
    setStatus(null);
    setDraft((d) => ({ ...d, [key]: value }));
  }

  async function save() {
    setSaving(true);
    setStatus(null);
    try {
      // Only tap_replies is this card's. The voice and call style come from
      // the latest saved agent, so saving here never undoes a change made in
      // the cards above.
      const updated = await updateAgent(agent.id, {
        voice_config: { ...(agent.voice_config ?? {}), tap_replies: draft },
      });
      replaceAgent(updated);
      onSaved(updated);
      const next = readSaved(updated);
      setSaved(next);
      setDraft(next);
      setStatus({ tone: "ok", text: "Saved. The next tap gets this reply." });
    } catch (e) {
      setStatus({ tone: "bad", text: errorText(e, "Could not save. Please try again.") });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader
        title="WhatsApp replies after a tap"
        subtitle="What the person gets back after they answer a reminder on WhatsApp. Leave a box empty to send nothing for that answer."
      />
      <CardBody className="space-y-5 pt-4">
        {ACTIONS.map((a) => {
          const text = draft[a.key];
          const off = !text.trim();
          return (
            <Field
              key={a.key}
              label={`${a.label} (${text.length}/${MAX_CHARS})`}
              error={problems[a.key]}
              hint={
                off
                  ? `${a.when} No reply is sent.`
                  : `${a.when} Amma would see: "${preview(text)}"`
              }
            >
              <div className="space-y-1.5">
                <textarea
                  value={text}
                  onChange={(e) => set(a.key, e.target.value)}
                  rows={2}
                  placeholder="Empty: no reply"
                  aria-label={a.label}
                  className="w-full"
                />
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-dim">
                  <span>
                    Blanks:{" "}
                    {a.blanks.map((b) => (
                      <code key={b} className="mr-1">{`{${b}}`}</code>
                    ))}
                  </span>
                  {text !== DEFAULTS[a.key] && (
                    <button
                      type="button"
                      onClick={() => set(a.key, DEFAULTS[a.key])}
                      className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                    >
                      <RotateCcw size={11} />
                      Use the built-in reply
                    </button>
                  )}
                </div>
              </div>
            </Field>
          );
        })}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="primary"
            icon={<Save size={15} />}
            loading={saving}
            disabled={!dirty || hasProblem}
            onClick={save}
          >
            Save replies
          </Button>
          <p className="text-xs text-text-dim">
            Fixed texts, not an AI. Sent only after they answer, so WhatsApp needs no template for them.
          </p>
        </div>

        {status && (
          <p
            className={cn(
              "flex items-center gap-2 rounded-ctl border px-3 py-2 text-sm",
              status.tone === "ok"
                ? "border-success/30 bg-success/10 text-success"
                : "border-danger/30 bg-danger/10 text-danger",
            )}
          >
            {status.tone === "ok" && <Check size={14} className="shrink-0" />}
            {status.text}
          </p>
        )}
      </CardBody>
    </Card>
  );
}
