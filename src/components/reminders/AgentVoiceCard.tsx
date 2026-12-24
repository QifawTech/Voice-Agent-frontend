import { useEffect, useState } from "react";
import { Check, Save } from "lucide-react";
import { updateAgent } from "@/api/reminders";
import {
  listElevenLabsModels,
  listElevenLabsVoices,
  type ElevenLabsModel,
  type ElevenLabsVoice,
} from "@/api/elevenlabs";
import { useAgentStore } from "@/stores/agentStore";
import type { Agent } from "@/types/reminder";
import Button from "@/components/shared/Button";
import Field from "@/components/shared/Field";
import { Card, CardBody, CardHeader } from "@/components/shared/Card";
import { PROMPT_LANGUAGES } from "@/lib/constants";
import {
  voicesForLanguage,
  DEFAULT_VOICE_BY_LANGUAGE,
  TTS_PROVIDERS,
  ELEVENLABS_MODELS,
  DEFAULT_ELEVENLABS_MODEL,
} from "@/lib/voices";
import { cn } from "@/lib/utils";

/**
 * The voice a reminder call is spoken in.
 *
 * The problem: when Amma's 9pm call rings, her son had no say in how it
 * sounds. Every reminders agent used the platform default — one provider, one
 * female voice, normal speed — even though the person listening may be
 * elderly and may need it slower, or may answer more readily to a different
 * voice.
 *
 * Saved on the agent, in the same shape as a restaurant's voice settings, so
 * the call worker reads both the same way.
 *
 * Deliberately absent: the restaurant's greeting and system prompt editors.
 * An editable prompt would let an owner make the agent say something wrong
 * about medicine or money. What an owner may change about the words (tone,
 * opening sentence, "who is calling", extra facts) is in AgentCallStyleCard,
 * as safe choices, saved under voice_config.call_style.
 */

type VoiceConfig = Record<string, unknown>;

interface Props {
  agent: Agent;
  /** Called with the saved agent, so the page and the other cards see it. */
  onSaved?: (agent: Agent) => void;
}

export default function AgentVoiceCard({ agent, onSaved }: Props) {
  const replaceAgent = useAgentStore((s) => s.replace);
  const [saved, setSaved] = useState<VoiceConfig>(agent.voice_config ?? {});
  const [draft, setDraft] = useState<VoiceConfig>(agent.voice_config ?? {});
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);

  const [elModels, setElModels] = useState<ElevenLabsModel[]>([]);
  const [elVoices, setElVoices] = useState<ElevenLabsVoice[]>([]);
  const [elError, setElError] = useState<string | null>(null);

  const provider = (draft.tts_provider as string) || "auto";
  const voices = (draft.voices ?? {}) as Record<string, string>;
  const pace = Number(draft.pace) || 1;
  const elModel = (draft.elevenlabs_model as string) || DEFAULT_ELEVENLABS_MODEL;
  const elVoiceId = (draft.elevenlabs_voice_id as string) || "";
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  // Load the ElevenLabs lists only when that provider is in use, so agents
  // that never touch it never call the API.
  useEffect(() => {
    if (provider !== "elevenlabs" || elModels.length || elVoices.length) return;
    Promise.all([listElevenLabsModels(), listElevenLabsVoices()])
      .then(([m, v]) => {
        setElModels(m);
        setElVoices(v);
      })
      .catch(() =>
        setElError("Could not load ElevenLabs voices. Check ELEVENLABS_API_KEY on the server."),
      );
  }, [provider, elModels.length, elVoices.length]);

  function patch(p: VoiceConfig) {
    setStatus(null);
    setDraft((d) => ({ ...d, ...p }));
  }

  function setVoice(language: string, voiceId: string) {
    patch({ voices: { ...voices, [language]: voiceId } });
  }

  async function save() {
    setSaving(true);
    setStatus(null);
    try {
      // Save the voice shown for every language, not only the ones touched.
      // An untouched box shows a default, and without this the call would use
      // the server's own default instead, which may be a different voice.
      const filled: Record<string, string> = {};
      for (const lang of PROMPT_LANGUAGES) {
        const v = voices[lang.code] || DEFAULT_VOICE_BY_LANGUAGE[lang.code];
        if (v) filled[lang.code] = v;
      }
      const voicePart: VoiceConfig =
        provider === "auto" ? { ...draft, voices: filled } : { ...draft };
      // call_style belongs to the "How the call sounds" card. This card's copy
      // of it is whatever it was when the page opened, so it is dropped and
      // the latest saved one is kept. Otherwise saving the voice would quietly
      // undo a call style saved a minute ago.
      delete voicePart.call_style;
      const payload = { ...(agent.voice_config ?? {}), ...voicePart };
      const updated = await updateAgent(agent.id, { voice_config: payload });
      replaceAgent(updated);
      onSaved?.(updated);
      setSaved(updated.voice_config ?? {});
      setDraft(updated.voice_config ?? {});
      setStatus({ tone: "ok", text: "Saved. The next call uses this voice." });
    } catch {
      setStatus({ tone: "bad", text: "Could not save the voice. Please try again." });
    } finally {
      setSaving(false);
    }
  }

  const modelOptions =
    elModels.length > 0 ? elModels.map((m) => ({ id: m.model_id, label: m.name })) : ELEVENLABS_MODELS;

  return (
    <Card>
      <CardHeader
        title="Voice"
        subtitle={`How ${agent.name || "this agent"} sounds when it rings someone`}
      />
      <CardBody className="space-y-5 pt-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Voice provider">
            <select
              value={provider}
              onChange={(e) => patch({ tts_provider: e.target.value })}
              className="w-full"
            >
              {TTS_PROVIDERS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </Field>

          <Field
            label={`Speed (${pace.toFixed(2)}×)`}
            hint="1.0 is normal. Try 0.85 for someone elderly or hard of hearing: they hear the reminder once."
          >
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.05}
              value={pace}
              onChange={(e) => patch({ pace: parseFloat(e.target.value) })}
              className="w-full"
            />
          </Field>
        </div>

        {provider === "auto" ? (
          <div className="space-y-2">
            <p className="text-sm font-medium text-text">Voice for each language</p>
            <p className="text-xs text-text-dim">
              One agent can call people in different languages. Each call uses the voice set for
              that person's language.
            </p>
            <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
              {PROMPT_LANGUAGES.map((lang) => (
                <Field key={lang.code} label={lang.name}>
                  <select
                    value={voices[lang.code] || DEFAULT_VOICE_BY_LANGUAGE[lang.code] || ""}
                    onChange={(e) => setVoice(lang.code, e.target.value)}
                    className="w-full"
                  >
                    {voicesForLanguage(lang.code).map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                        {v.gender ? ` (${v.gender === "female" ? "F" : "M"})` : ""}
                      </option>
                    ))}
                  </select>
                </Field>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4 rounded-lg border border-border/60 p-4">
            <p className="text-sm font-medium text-text">ElevenLabs</p>
            <p className="text-xs text-text-dim">One voice speaks every language.</p>
            {elError && <p className="text-sm text-danger">{elError}</p>}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Model">
                <select
                  value={elModel}
                  onChange={(e) => patch({ elevenlabs_model: e.target.value })}
                  className="w-full"
                >
                  {modelOptions.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Voice">
                <select
                  value={elVoiceId}
                  onChange={(e) => patch({ elevenlabs_voice_id: e.target.value })}
                  className="w-full"
                >
                  <option value="">Platform default</option>
                  {elVoices.map((v) => (
                    <option key={v.voice_id} value={v.voice_id}>
                      {v.name}
                      {v.category ? ` (${v.category})` : ""}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="primary"
            icon={<Save size={15} />}
            loading={saving}
            disabled={!dirty}
            onClick={save}
          >
            Save voice
          </Button>
          <p className="text-xs text-text-dim">
            You can't hear it on a real call until the phone line is connected.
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
