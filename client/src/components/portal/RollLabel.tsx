"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { ReactNode } from "react";
import { useReducedMotion } from "@/lib/motion-pref";

/*
 * A button label that changes in place ("Copy" → "Copied"): the old line rolls up and out while the new
 * one rolls in from below, clipped to the label, in 260ms. Only the words move; the button keeps its
 * size because every label is laid out invisibly in the same grid cell, so the widest one sets the width.
 * Reduced motion swaps it at once.
 *
 *   <RollLabel at={copied ? 1 : 0} labels={[<><Copy />Copy</>, <><Check />Copied</>]} />
 *
 * Use it for feedback inside the control the person pressed. Change the label only after the thing it
 * claims has happened (see copyText in lib/copy.ts).
 */
const EASE = [0.4, 0, 0.2, 1] as const;

export function RollLabel({
  labels,
  at,
  className = "",
}: {
  labels: ReactNode[];
  at: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const line =
    "col-start-1 row-start-1 flex items-center justify-center gap-[inherit]";
  return (
    <span
      className={`relative inline-grid overflow-hidden py-[0.15em] -my-[0.15em] [gap:inherit] ${className}`}
    >
      {labels.map((l, i) => (
        <span key={i} aria-hidden className={`${line} invisible`}>
          {l}
        </span>
      ))}
      <AnimatePresence initial={false}>
        <motion.span
          key={at}
          className={line}
          initial={reduce ? { opacity: 0 } : { y: "110%" }}
          animate={reduce ? { opacity: 1 } : { y: 0 }}
          exit={
            reduce
              ? { opacity: 0, transition: { duration: 0 } }
              : { y: "-110%" }
          }
          transition={{ duration: reduce ? 0 : 0.26, ease: EASE }}
        >
          {labels[at]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
