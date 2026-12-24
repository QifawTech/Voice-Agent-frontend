import { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { Check, Save, Sparkles } from "lucide-react";
import { updateAgent } from "@/api/reminders";
import type { BuilderProposal } from "@/api/instructionBuilder";
import InstructionBuilder from "@/components/reminders/InstructionBuilder";
import { useAgentStore } from "@/stores/agentStore";
import type { Agent } from "@/types/reminder";
import Button from "@/components/shared/Button";
import Field from "@/components/shared/Field";
import SegmentedControl from "@/components/shared/SegmentedControl";
import { Card, CardBody, CardHeader } from "@/components/shared/Card";
import { LANGUAGES, type LanguageCode } from "@/lib/constants";
import { cn } from "@/lib/utils";

/**
 * How a reminder call sounds, as the owner wants it.
 *
 * The problem: every reminder agent sounded the same. A clinic phoning
 * patients and a son phoning his mother got the same tone, the same opening
 * sentence and the same answer to "who is this?".
 *
 * Why not a free prompt box, like the restaurant has: the reminder call's
 * instructions are mostly a list of things it must never do (chat, give
 * medical advice, mark a reminder done on a guess). An owner who writes
 * "chat warmly and ask about her day" would undo the thing that gets Amma's
 * tablet taken. So the owner picks from safe choices and the rules stay
 * locked. The server checks every value again (app/services/call_style.py).
 *
 * Saved as voice_config.call_style on the agent, next to the voice.
 */

type Tone = "warm" | "formal" | "gentle";

interface CallStyle {
  tone?: Tone;
  caller?: string;
  facts?: string;
  openings?: Partial<Record<LanguageCode, string>>;
}

const TONES: { value: Tone; label: string; hint: string }[] = [
  { value: "warm", label: "Warm", hint: "Kind and respectful. The default." },
  { value: "formal", label: "Formal", hint: "Polite, like a clinic's front desk." },
  {
    value: "gentle",
    label: "Extra gentle",
    hint: "Very simple words, one short sentence at a time. For someone elderly.",
  },
];

// The built-in sentence for a medicine reminder, shown as an example. The
// real built-in sentence changes with the kind of reminder (a bill says
// "due", a passport says "renew"), which is why an empty box keeps it.
const EXAMPLE_OPENING: Record<LanguageCode, string> = {
  english: "{name}, it is time to take your {reminder}.",
  tamil: "{name}, {reminder} எடுக்கற நேரம்.",
  telugu: "{name}, {reminder} వేసుకునే సమయం.",
  kannada: "{name}, {reminder} ತೆಗೆದುಕೊಳ್ಳುವ ಸಮಯ.",
  malayalam: "{name}, {reminder} കഴിക്കേണ്ട സമയമായി.",
};

// Same limits as the server, so the owner hears about them before saving.
const MAX_CALLER = 150;
const MAX_FACTS = 800;
const MAX_OPENING = 300;
const KNOWN_BLANKS = new Set(["{name}", "{reminder}"]);

function openingProblem(text: string): string | undefined {
  const t = text.trim();
  if (!t) return undefined;
  if (t.length > MAX_OPENING) return `Keep it under ${MAX_OPENING} characters.`;
  if (!t.includes("{reminder}")) return "Include {reminder}, so the person hears what it is about.";
  const unknown = (t.match(/\{[^{}]*\}/g) ?? []).find((b) => !KNOWN_BLANKS.has(b));
  if (unknown) return `${unknown} can't be filled in. Use only {name} and {reminder}.`;
  return undefined;
}

function preview(text: string): string {
  return text.replaceAll("{name}", "Amma").replaceAll("{reminder}", "BP tablet");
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

export default function AgentCallStyleCard({ agent, onSaved }: Props) {
  const replaceAgent = useAgentStore((s) => s.replace);
  const initial = ((agent.voice_config ?? {}).call_style ?? {}) as CallStyle;
  const [saved, setSaved] = useState<CallStyle>(initial);
  const [draft, setDraft] = useState<CallStyle>(initial);
  const [lang, setLang] = useState<LanguageCode>("tamil");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  // Started once the owner opens the builder, and then kept mounted (only
  // hidden) so folding it away does not lose the conversation.
  const [builderStarted, setBuilderStarted] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [justFilled, setJustFilled] = useState(false);
  const fieldsRef = useRef<HTMLDivElement | null>(null);

  // A payment chase opens with who is owed and how much, so its opening is
  // never replaced and the box would do nothing.
  const showOpening = agent.type !== "vasool";

  const tone = draft.tone ?? "warm";
  const caller = draft.caller ?? "";
  const facts = draft.facts ?? "";
  const openings = draft.openings ?? {};
  const opening = openings[lang] ?? "";

  const problems = useMemo(() => {
    const out: Partial<Record<LanguageCode, string>> = {};
    for (const l of LANGUAGES) {
      const p = openingProblem(openings[l.code] ?? "");
      if (p) out[l.code] = p;
    }
    return out;
  }, [openings]);

  const tooLong = caller.length > MAX_CALLER || facts.length > MAX_FACTS;
  const hasProblem = tooLong || (showOpening && Object.keys(problems).length > 0);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  function patch(p: CallStyle) {
    setStatus(null);
    setJustFilled(false);
    setDraft((d) => ({ ...d, ...p }));
  }

  function openBuilder() {
    setBuilderStarted(true);
    setBuilderOpen(true);
    setJustFilled(false);
  }

  // The builder's proposal replaces the boxes it filled in. Fields it left out
  // are cleared, so the boxes show exactly what was suggested.
  //
  // The boxes sit below the chat, so filling them while the chat stays open
  // looked like the button did nothing. The chat folds away and the boxes are
  // brought into view, highlighted for a moment.
  function applyProposal(p: BuilderProposal) {
    setDraft({
      tone: p.tone ?? "warm",
      caller: p.caller ?? "",
      facts: p.facts ?? "",
      openings: (p.openings ?? {}) as CallStyle["openings"],
    });
    const firstLang = Object.keys(p.openings ?? {})[0] as LanguageCode | undefined;
    if (firstLang) setLang(firstLang);
    setStatus(null);
    setBuilderOpen(false);
    setJustFilled(true);
    requestAnimationFrame(() =>
      fieldsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }

  // The highlight is a moment's "look here", not a lasting state.
  useEffect(() => {
    if (!justFilled) return;
    const t = window.setTimeout(() => setJustFilled(false), 4000);
    return () => window.clearTimeout(t);
  }, [justFilled]);

  async function save() {
    setSaving(true);
    setStatus(null);
    try {
      // Only call_style is this card's. Everything else in voice_config (the
      // voice, the speed) is taken from the latest saved agent, so saving here
      // never undoes a change just made in the Voice card.
      const updated = await updateAgent(agent.id, {
        voice_config: { ...(agent.voice_config ?? {}), call_style: draft },
      });
      replaceAgent(updated);
      onSaved(updated);
      const next = ((updated.voice_config ?? {}).call_style ?? {}) as CallStyle;
      setSaved(next);
      setDraft(next);
      setStatus({ tone: "ok", text: "Saved. The next call uses this." });
    } catch (e) {
      setStatus({ tone: "bad", text: errorText(e, "Could not save. Please try again.") });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader
        title="How the call sounds"
        subtitle="Shape the call for the people it rings. The safety rules always stay on: short calls, no medical advice, never pretending to be a doctor or a bank."
      />
      <CardBody className="space-y-5 pt-4">
        {builderStarted && (
          <div className={builderOpen ? "" : "hidden"}>
            <InstructionBuilder
              agentId={agent.id}
              onUse={applyProposal}
              onClose={() => setBuilderOpen(false)}
            />
          </div>
        )}
        {!builderOpen && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border/60 p-3">
            <Button
              type="button"
              variant="secondary"
              icon={<Sparkles size={15} />}
              onClick={openBuilder}
            >
              {builderStarted ? "Back to the AI chat" : "Build with AI"}
            </Button>
            <p className="text-xs text-text-dim">
              {builderStarted
                ? "Ask the AI for another change. Your conversation is kept."
                : "Answer a few questions about the person you are calling, and it fills these in."}
            </p>
          </div>
        )}

        <div
          ref={fieldsRef}
          className={cn(
            "scroll-mt-24 space-y-5 rounded-lg transition-[box-shadow,background-color] duration-500",
            justFilled && "bg-success/5 ring-2 ring-success/40 ring-offset-4 ring-offset-bg-card",
          )}
        >
          {justFilled && (
            <p className="flex items-center gap-2 rounded-ctl border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">
              <Check size={14} className="shrink-0" />
              Filled in from the AI. Read it through, then press Save call style.
            </p>
          )}

          <Field label="Tone" hint={TONES.find((t) => t.value === tone)?.hint}>
            <SegmentedControl
              aria-label="Tone"
              value={tone}
              onChange={(v) => patch({ tone: v })}
              options={TONES.map((t) => ({ value: t.value, label: t.label }))}
            />
          </Field>

          {showOpening && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-text">Opening sentence</p>
              <p className="text-xs text-text-dim">
                The first thing the person hears. Write it in their language, with{" "}
                <code>{"{name}"}</code> and <code>{"{reminder}"}</code> where those go. Leave it
                empty to keep the built-in sentence, which changes with the kind of reminder.
              </p>
              <div className="pt-1">
                <SegmentedControl
                  aria-label="Language"
                  value={lang}
                  onChange={setLang}
                  options={LANGUAGES.map((l) => ({
                    value: l.code,
                    label: (openings[l.code] ?? "").trim() ? `${l.name} •` : l.name,
                  }))}
                />
              </div>
              <Field
                label={`${LANGUAGES.find((l) => l.code === lang)?.name} opening`}
                error={problems[lang]}
                hint={
                  opening.trim()
                    ? `Amma would hear: "${preview(opening.trim())}"`
                    : `Built-in, for a medicine reminder: "${preview(EXAMPLE_OPENING[lang])}"`
                }
              >
                <input
                  type="text"
                  value={opening}
                  onChange={(e) => patch({ openings: { ...openings, [lang]: e.target.value } })}
                  placeholder={EXAMPLE_OPENING[lang]}
                  className="w-full"
                />
              </Field>
            </div>
          )}

          <Field
            label={`Who is calling (${caller.length}/${MAX_CALLER})`}
            error={caller.length > MAX_CALLER ? `Keep it under ${MAX_CALLER} characters.` : undefined}
            hint='Said only if they ask "who is this?". Leave empty and the agent says it is a reminder set up for them.'
          >
            <input
              type="text"
              value={caller}
              onChange={(e) => patch({ caller: e.target.value })}
              placeholder="Ravi set this up for you"
              className="w-full"
            />
          </Field>

          <Field
            label={`Extra facts (${facts.length}/${MAX_FACTS})`}
            error={facts.length > MAX_FACTS ? `Keep them under ${MAX_FACTS} characters.` : undefined}
            hint="Things the agent may repeat if asked, one per line. It says them in the person's language and adds nothing to them."
          >
            <textarea
              value={facts}
              onChange={(e) => patch({ facts: e.target.value })}
              placeholder={"Take it after dinner.\nIf it has run out, call Ravi on 98400 00000."}
              rows={4}
              className="w-full"
            />
          </Field>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="primary"
            icon={<Save size={15} />}
            loading={saving}
            disabled={!dirty || hasProblem}
            onClick={save}
          >
            Save call style
          </Button>
          <p className="text-xs text-text-dim">Use "Test this agent" below to hear it.</p>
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
