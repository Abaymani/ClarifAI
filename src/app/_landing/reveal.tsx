"use client";

import { createContext, useContext, useRef, type ReactNode } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";

// Fast at first and slow to settle, for every reveal and count (DL-106).
export const EASE_OUT = [0.16, 1, 0.3, 1] as const;

// Whether the block around a figure has been seen, so its numbers and chart
// start when the reader gets there rather than on load. Outside any block,
// everything counts as seen.
const RevealContext = createContext(true);

export function useRevealed(): boolean {
  return useContext(RevealContext);
}

// Fades and lifts a block in the first time enough of it is on screen. It is a
// trigger, not tied to the scroll position: it plays once, at its own pace,
// and scrolling back neither replays nor reverses it.
export function Reveal({
  children,
  className,
  delay = 0,
  amount = 0.2,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  // How much of the block must be visible, from 0 to 1.
  amount?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount });
  const reduced = useReducedMotion();
  const shown = inView || reduced === true;

  return (
    <RevealContext value={shown}>
      <motion.div
        ref={ref}
        // Lets the page's <noscript> style show the block without JavaScript.
        data-reveal
        className={className}
        initial={{ opacity: 0, y: 24 }}
        animate={shown ? { opacity: 1, y: 0 } : undefined}
        transition={
          reduced ? { duration: 0 } : { duration: 0.7, ease: EASE_OUT, delay }
        }
      >
        {children}
      </motion.div>
    </RevealContext>
  );
}

// A table row that slides in a moment after the row above it, once its block
// has been revealed (DL-109).
export function RevealRow({
  index,
  className,
  children,
}: {
  // The row's place in its table, which sets its delay.
  index: number;
  className?: string;
  children: ReactNode;
}) {
  const shown = useRevealed();
  const reduced = useReducedMotion();

  return (
    <motion.tr
      data-reveal
      className={className}
      initial={{ opacity: 0, x: -16 }}
      animate={shown ? { opacity: 1, x: 0 } : undefined}
      transition={
        reduced
          ? { duration: 0 }
          : { duration: 0.6, ease: EASE_OUT, delay: 0.2 + index * 0.05 }
      }
    >
      {children}
    </motion.tr>
  );
}

// Without JavaScript nothing would reveal the blocks, so show them.
export function RevealFallback() {
  return (
    <noscript>
      <style>
        {"[data-reveal]{opacity:1!important;transform:none!important}"}
      </style>
    </noscript>
  );
}
