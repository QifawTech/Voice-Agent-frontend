import { useMemo } from "react";
import { cn } from "@/lib/utils";

interface Props {
  /** Stable seed (e.g. a session id) so the same call always draws the same shape. */
  seed: string;
  /** Number of bars. Scale it with call length to make duration readable by shape. */
  bars?: number;
  /** Height in px. */
  height?: number;
  /** Animate like a live meter. Flattens under prefers-reduced-motion. */
  live?: boolean;
  className?: string;
  /** Tailwind background class for the bars. */
  barClassName?: string;
}

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * A decorative waveform glyph. It is not real audio: it's a deterministic
 * shape per call, enveloped so it reads as speech. Purely visual, so it is
 * hidden from assistive tech; the row it sits in carries the real data.
 */
export default function Waveform({
  seed,
  bars = 24,
  height = 24,
  live = false,
  className,
  barClassName = "bg-accent",
}: Props) {
  const heights = useMemo(() => {
    let s = hash(seed) || 1;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    return Array.from({ length: bars }, (_, i) => {
      const envelope = Math.sin((Math.PI * (i + 1)) / (bars + 1));
      return Math.max(0.12, 0.25 + 0.75 * envelope * rand());
    });
  }, [seed, bars]);

  return (
    <span
      aria-hidden
      className={cn("inline-flex shrink-0 items-center gap-[2px]", className)}
      style={{ height }}
    >
      {heights.map((h, i) => (
        <span
          key={i}
          className={cn(
            "block w-[3px] rounded-full",
            barClassName,
            live && "origin-center animate-[eq_1.1s_ease-in-out_infinite]",
          )}
          style={{
            height: Math.round(h * height),
            animationDelay: live ? `${-((i * 37) % 11) / 10}s` : undefined,
          }}
        />
      ))}
    </span>
  );
}
