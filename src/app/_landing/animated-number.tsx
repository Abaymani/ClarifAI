"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";

import {
  DASH,
  formatCount,
  formatPoints,
  formatShare,
  formatStatistic,
} from "@/app/_landing/format";
import { EASE_OUT, useRevealed } from "@/app/_landing/reveal";

// Chosen by name, since server components cannot pass a function to a client one.
const FORMATS = {
  count: (value: number) => formatCount(Math.round(value)),
  share: formatShare,
  points: formatPoints,
  statistic: formatStatistic,
} satisfies Record<string, (value: number) => string>;

export type NumberFormat = keyof typeof FORMATS;

// Counts up from zero once its block is in view, and from the old value to the
// new one when a switch changes it (DL-106).
export function AnimatedNumber({
  value,
  format,
}: {
  value: number | null;
  format: NumberFormat;
}) {
  const shown = useRevealed();
  const reduced = useReducedMotion();
  const current = useMotionValue(value ?? 0);
  const text = useTransform(current, FORMATS[format]);
  const counted = useRef(false);

  // The server renders the final value, so the figure is right without
  // JavaScript. In the browser it drops to zero before the first paint, while
  // its block is still hidden.
  useLayoutEffect(() => {
    if (!reduced) current.jump(0);
  }, [current, reduced]);

  useEffect(() => {
    if (!shown || value === null) return;
    if (reduced) {
      current.jump(value);
      return;
    }
    const first = !counted.current;
    counted.current = true;
    const controls = animate(current, value, {
      duration: first ? 1.6 : 0.6,
      ease: EASE_OUT,
    });
    return () => controls.stop();
  }, [current, reduced, shown, value]);

  if (value === null) return <>{DASH}</>;
  return (
    <>
      {/* Screen readers get the final value, never a figure on its way there. */}
      <motion.span aria-hidden="true">{text}</motion.span>
      <span className="sr-only">{FORMATS[format](value)}</span>
    </>
  );
}
