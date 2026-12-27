"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "@/lib/motion-pref";

const pour = { type: "spring", stiffness: 520, damping: 38, mass: 0.7 } as const;
const slowPour = { type: "spring", stiffness: 90, damping: 20 } as const;

/**
 * Shows one dock panel at a time. Opening grows it out of its own dock icon, closing shrinks it
 * back in: transform and opacity only, from the icon's centre, so it stays smooth on any machine.
 * (It used to snapshot the panel and warp it in WebGL; the snapshots made the panels lag.)
 * Shift-click plays it slowly. With reduced motion it is a 150ms fade.
 */
export function GenieHost<K extends string>({ open, icon, slow, children }: {
  open: K | null;
  /** The dock button the panel belongs to. */
  icon: (key: K) => HTMLElement | null;
  /** Read when a panel opens: true plays it slowly. */
  slow?: () => boolean;
  children: (key: K) => ReactNode;
}) {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence mode="wait" initial={false}>
      {open && <Pour key={open} target={() => icon(open)} slow={slow} reduced={reduced}>{children(open)}</Pour>}
    </AnimatePresence>
  );
}

function Pour({ target, slow: askSlow, reduced, children }: { target: () => HTMLElement | null; slow?: (() => boolean) | undefined; reduced: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [slow] = useState(() => askSlow?.() ?? false);
  // Grow from (and shrink into) the icon: set before the first paint, kept for the exit.
  useLayoutEffect(() => {
    const el = box.current, t = target()?.getBoundingClientRect();
    if (!el || !t) return;
    // Already drawn at its starting scale (around its centre), so work from the unscaled size.
    const r = el.getBoundingClientRect();
    const left = r.left + r.width / 2 - el.offsetWidth / 2, top = r.top + r.height / 2 - el.offsetHeight / 2;
    el.style.transformOrigin = `${t.left + t.width / 2 - left}px ${t.top + t.height / 2 - top}px`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (reduced) {
    return <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>{children}</motion.div>;
  }
  return (
    <motion.div ref={box} className="will-change-transform"
      initial={{ opacity: 0, scale: 0.4 }}
      animate={{ opacity: 1, scale: 1, transition: slow ? slowPour : pour }}
      exit={{ opacity: 0, scale: 0.4, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] } }}>
      {children}
    </motion.div>
  );
}
