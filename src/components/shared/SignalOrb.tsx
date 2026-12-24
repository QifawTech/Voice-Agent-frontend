import { Mic, MicOff, Phone } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * idle        — no call. Slow breathing, so the screen doesn't look dead.
 * connecting  — joining the room. Turning ring.
 * listening   — caller is talking. Rings spread outward.
 * thinking    — agent is working out a reply. Turning ring + dots.
 * speaking    — agent is talking. Bars bounce inside a saffron disc.
 * muted       — mic off. Quiet ink disc with a crossed mic.
 *
 * "live" is kept for callers that only know "connected": it draws as
 * listening.
 */
export type OrbState =
  | "idle"
  | "connecting"
  | "listening"
  | "thinking"
  | "speaking"
  | "muted"
  | "live";

interface Props {
  state: OrbState;
  size?: "md" | "lg";
  className?: string;
}

const LABELS: Record<OrbState, string> = {
  idle: "Voice agent idle",
  connecting: "Connecting to the agent",
  listening: "Agent is listening",
  thinking: "Agent is thinking",
  speaking: "Agent is speaking",
  muted: "Microphone muted",
  live: "Agent is listening",
};

// Staggered delays so the bars never move in unison.
const BAR_DELAYS = ["-0.6s", "-0.2s", "-0.45s", "-0.1s", "-0.35s"];

/**
 * The voice orb — the one place in the console that is allowed to move on
 * its own. Every state is told three ways: shape, motion, and the caption the
 * page renders next to it. Never by colour alone. All motion flattens under
 * prefers-reduced-motion via the global rule in index.css.
 */
export default function SignalOrb({ state: raw, size = "lg", className }: Props) {
  const state = raw === "live" ? "listening" : raw;
  const box = size === "lg" ? "h-40 w-40 sm:h-44 sm:w-44" : "h-28 w-28";
  const disc = size === "lg" ? "h-28 w-28 sm:h-32 sm:w-32" : "h-20 w-20";
  const icon = size === "lg" ? 38 : 28;

  return (
    <div role="img" aria-label={LABELS[state]} className={cn("relative grid place-items-center", box, className)}>
      {state === "listening" && (
        <>
          <span aria-hidden className={cn("orb-ripple absolute rounded-full border-2 border-band-live", disc)} />
          <span
            aria-hidden
            className={cn("orb-ripple absolute rounded-full border-2 border-band-live", disc)}
            style={{ animationDelay: "0.8s" }}
          />
        </>
      )}

      {(state === "thinking" || state === "connecting") && (
        <span
          aria-hidden
          className="orb-spin absolute inset-1 rounded-full border-[3px] border-bg-subtle border-t-voice border-r-band-live"
        />
      )}

      <div
        className={cn(
          "relative grid place-items-center rounded-full transition-colors duration-300",
          disc,
          state === "idle" && "orb-breathe bg-voice-soft",
          state === "connecting" && "bg-voice-soft",
          state === "listening" && "bg-voice text-white",
          state === "thinking" && "bg-voice-soft",
          state === "speaking" && "bg-voice text-white shadow-[0_0_0_12px_var(--color-voice-soft)]",
          state === "muted" && "border border-border bg-bg-subtle",
        )}
      >
        {state === "idle" && <span aria-hidden className="h-1/3 w-1/3 rounded-full bg-voice" />}
        {state === "connecting" && <Phone aria-hidden size={icon - 6} className="text-voice-strong" />}
        {state === "listening" && <Mic aria-hidden size={icon} strokeWidth={2} />}
        {state === "thinking" && (
          <span aria-hidden className="flex gap-1.5">
            {[0, 0.2, 0.4].map((d) => (
              <span
                key={d}
                className="orb-dot h-2 w-2 rounded-full bg-voice-strong"
                style={{ animationDelay: `${d}s` }}
              />
            ))}
          </span>
        )}
        {state === "speaking" && (
          <span aria-hidden className="flex h-1/3 items-center gap-[5px]">
            {BAR_DELAYS.map((d, i) => (
              <span
                key={i}
                className="orb-bar h-full w-[5px] rounded-full bg-white"
                style={{ animationDelay: d }}
              />
            ))}
          </span>
        )}
        {state === "muted" && <MicOff aria-hidden size={icon} strokeWidth={1.75} className="text-text-dim" />}
      </div>
    </div>
  );
}
