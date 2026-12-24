import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";

/**
 * Motion tokens — the only timings and curves the UI uses. A number typed
 * straight into a component drifts from the rest; one list keeps the whole
 * console moving at the same pace.
 *
 *   fast  150ms  hover, press, colour changes
 *   base  250ms  cards fading up, toasts
 *   slow  400ms  panels opening
 *   count 1000ms number count-up on first load
 *
 * The spring is for one thing only: the green tick "pop" when something the
 * user waited for has happened (a reminder confirmed, an order placed).
 */
export const DURATION = {
  fast: 0.15,
  base: 0.25,
  slow: 0.4,
  count: 1.0,
} as const;

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export const SPRING_POP = { type: "spring", stiffness: 420, damping: 18 } as const;
export const SPRING_SOFT = { type: "spring", stiffness: 260, damping: 24 } as const;

/** Fade-up for a page section. Pass `i` to stagger siblings (capped at 6). */
export function fadeUp(i = 0) {
  return {
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: DURATION.base + 0.1, ease: EASE_OUT, delay: Math.min(i, 6) * 0.06 },
  };
}

/**
 * Counts a number up from 0 the first time it appears, then follows the
 * value. Returns the in-between number; format it yourself.
 *
 * Under reduced motion it returns the final value straight away.
 */
export function useCountUp(target: number, duration = DURATION.count): number {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(reduce ? target : 0);

  useEffect(() => {
    if (reduce || !Number.isFinite(target)) {
      setValue(target);
      return;
    }
    let raf = 0;
    const from = 0;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / (duration * 1000));
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(from + (target - from) * eased);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, reduce]);

  return value;
}
