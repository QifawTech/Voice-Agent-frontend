import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { Send, Sparkles, X } from "lucide-react";
import {
  builderTurn,
  type BuilderMessage,
  type BuilderProposal,
} from "@/api/instructionBuilder";
import Button from "@/components/shared/Button";
import { LANGUAGES } from "@/lib/constants";
import { cn } from "@/lib/utils";

/**
 * The AI instruction builder, inside the "How the call sounds" card.
 *
 * The problem: four empty boxes (tone, opening, who is calling, facts) and an
 * owner who knows everything about the person being called but not what to
 * type. The builder already knows who the reminders are for, what they are
 * and when they ring; it says that back and asks the rest, one question at a
 * time, then fills the boxes.
 *
 * "Use these" only fills the card's boxes. The owner still reads them and
 * presses Save, which checks them again on the server.
 */

const TONE_LABEL: Record<string, string> = {
  warm: "Warm",
  formal: "Formal",
  gentle: "Extra gentle",
};

function errorText(e: unknown): string {
  if (axios.isAxiosError(e) && typeof e.response?.data?.detail === "string") {
    return e.response.data.detail;
  }
  return "The AI helper could not be reached. Please try again in a moment.";
}

interface Props {
  agentId: string;
  /** Put the proposal into the card's boxes (not saved). */
  onUse: (proposal: BuilderProposal) => void;
  onClose: () => void;
}

export default function InstructionBuilder({ agentId, onUse, onClose }: Props) {
  const [history, setHistory] = useState<BuilderMessage[]>([]);
  const [proposal, setProposal] = useState<BuilderProposal | null>(null);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  async function turn(next: BuilderMessage[]) {
    setThinking(true);
    setError(null);
    try {
      const result = await builderTurn(agentId, next, proposal);
      setHistory([...next, { role: "assistant", content: result.reply }]);
      if (result.proposal) setProposal(result.proposal);
    } catch (e) {
      setError(errorText(e));
      setHistory(next);
    } finally {
      setThinking(false);
    }
  }

  // Open with what the builder already knows and its first question.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // Runs once: `started` guards against React running effects twice in
    // development, which would ask the AI the opening question twice.
    void turn([]);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "nearest" });
  }, [history, thinking, proposal]);

  function send() {
    const text = input.trim();
    if (!text || thinking) return;
    setInput("");
    void turn([...history, { role: "user", content: text }]);
  }

  const openings = Object.entries(proposal?.openings ?? {}).filter(([, v]) => v);

  return (
    <div className="space-y-3 rounded-lg border border-accent/30 bg-accent/5 p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-medium text-text">
          <Sparkles size={15} className="text-accent" />
          Build with AI
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close the AI builder"
          className="rounded p-1 text-text-dim hover:bg-bg-hover hover:text-text"
        >
          <X size={15} />
        </button>
      </div>

      <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
        {history.map((m, i) => (
            <div
              key={i}
              className={cn(
                "max-w-[85%] whitespace-pre-line rounded-lg px-3 py-2 text-sm",
                m.role === "user"
                  ? "ml-auto bg-text text-white"
                  : "border border-border/60 bg-bg-card text-text",
              )}
            >
              {m.content}
            </div>
        ))}
        {thinking && <p className="text-xs text-text-dim">Thinking…</p>}

        {proposal && (
          <div className="space-y-2 rounded-lg border border-border bg-bg-card p-3 text-sm">
            <p className="font-medium text-text">Suggested</p>
            <dl className="space-y-1.5 text-text-muted">
              <div>
                <dt className="inline text-text-dim">Tone: </dt>
                <dd className="inline">{TONE_LABEL[proposal.tone ?? "warm"]}</dd>
              </div>
              {openings.map(([lang, text]) => (
                <div key={lang}>
                  <dt className="inline text-text-dim">
                    {LANGUAGES.find((l) => l.code === lang)?.name ?? lang} opening:{" "}
                  </dt>
                  <dd className="inline">{text}</dd>
                </div>
              ))}
              {proposal.caller && (
                <div>
                  <dt className="inline text-text-dim">Who is calling: </dt>
                  <dd className="inline">{proposal.caller}</dd>
                </div>
              )}
              {proposal.facts && (
                <div>
                  <dt className="text-text-dim">Extra facts:</dt>
                  <dd className="whitespace-pre-line">{proposal.facts}</dd>
                </div>
              )}
            </dl>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button type="button" variant="primary" onClick={() => onUse(proposal)}>
                Use these
              </Button>
              <p className="text-xs text-text-dim">
                Fills the boxes below. Nothing is saved until you press Save.
              </p>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {error && <p className="text-sm text-danger">{error}</p>}

      <div className="flex items-end gap-2">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={proposal ? "Ask for a change, e.g. make it more formal" : "Type your answer"}
          rows={2}
          className="w-full"
          disabled={thinking}
        />
        <Button
          type="button"
          variant="primary"
          icon={<Send size={15} />}
          onClick={send}
          disabled={!input.trim() || thinking}
        >
          Send
        </Button>
      </div>
    </div>
  );
}
