"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "@/lib/motion-pref";
import { genie, shotFits, snapshot, warmGenie, type Shot } from "@/lib/genie";

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
/** Quiet time after the last change in an open panel before its snapshot is retaken. */
const SETTLE_MS = 450;

/**
 * Shows one dock panel at a time and moves it with the Genie (`lib/genie.ts`): closing pours it
 * into its own dock icon, opening pours it back out. The panel itself is the element marked
 * `data-genie` inside what `children` renders.
 *
 * A snapshot takes a moment, so each panel's is kept ready: retaken whenever the open panel has
 * been still for a beat, and kept after it closes. Closing then starts at once from that picture
 * (or takes one first if the panel just changed), and opening pours out the last picture while the
 * real panel mounts unseen, then shows the real one on the final frame. A click mid-way turns
 * the running genie around. With reduced motion, or no WebGL, it is a 150ms fade.
 */
export function GenieHost<K extends string>({ open, icon, slow, children }: {
  open: K | null;
  /** The dock button the panel belongs to, read live on every frame. */
  icon: (key: K) => HTMLElement | null;
  /** Read when a change starts: true plays it at the slow-motion speed. */
  slow?: () => boolean;
  children: (key: K) => ReactNode;
}) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState<K | null>(open);
  const [veiled, setVeiled] = useState(false);
  const now = useRef({ shown: open as K | null, veiled: false });
  const box = useRef<HTMLDivElement>(null);
  const seq = useRef(0);
  const shots = useRef(new Map<K, Shot>());
  /** The open panel changed since its snapshot. */
  const dirty = useRef(true);
  const iconRef = useRef(icon);
  const slowRef = useRef(slow);
  useEffect(() => { iconRef.current = icon; slowRef.current = slow; });
  useEffect(() => { if (!reduced) warmGenie(); }, [reduced]);

  const panel = () => box.current?.querySelector<HTMLElement>("[data-genie]") ?? null;

  // Keep the open panel's snapshot current while it sits still.
  useEffect(() => {
    if (reduced || !shown || veiled || !genie.supported()) return;
    const key = shown;
    const root = box.current;
    if (!root) return;
    let timer = 0;
    let alive = true;
    const retake = () => {
      dirty.current = true;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const el = panel();
        if (!el) return;
        const taking = () => void snapshot(el).then((shot) => {
          if (!alive || !shot || now.current.shown !== key || now.current.veiled) return;
          shots.current.set(key, shot);
          dirty.current = false;
        });
        if ("requestIdleCallback" in window) window.requestIdleCallback(taking, { timeout: 600 });
        else taking();
      }, SETTLE_MS);
    };
    const watch = new MutationObserver(retake);
    watch.observe(root, { subtree: true, childList: true, characterData: true, attributes: true });
    root.addEventListener("scroll", retake, true);
    root.addEventListener("input", retake, true);
    retake();
    return () => {
      alive = false;
      window.clearTimeout(timer);
      watch.disconnect();
      root.removeEventListener("scroll", retake, true);
      root.removeEventListener("input", retake, true);
    };
  }, [shown, veiled, reduced]);

  useEffect(() => {
    const show = (key: K | null, veil: boolean) => {
      if (key !== now.current.shown || veil) dirty.current = true;
      now.current = { shown: key, veiled: veil };
      setShown(key);
      setVeiled(veil);
    };
    const id = ++seq.current;
    const stale = () => id !== seq.current;
    if (reduced || !genie.supported()) {
      if (now.current.shown !== open || now.current.veiled) show(open, false);
      return;
    }
    const target = (key: K) => () => iconRef.current(key)?.getBoundingClientRect() ?? null;
    void (async () => {
      const cur = now.current.shown;
      if (cur === open) return;
      const isSlow = genie.slow(slowRef.current?.() ?? false);
      if (cur) {
        if (genie.active(cur)) genie.steer(cur, true);
        else if (!now.current.veiled) {
          const ready = shots.current.get(cur);
          let shot: Shot | null = !dirty.current && shotFits(ready) ? ready : null;
          if (!shot) {
            const el = panel();
            shot = el ? await snapshot(el) : null;
            if (stale()) return;
            if (shot) shots.current.set(cur, shot);
          }
          if (shot) genie.run({ key: cur, image: shot.image, rect: shot.rect, target: target(cur), minimize: true, slow: isSlow });
        }
        show(null, false);
      }
      if (!open) return;
      const reveal = (minimized: boolean) => {
        if (!minimized && now.current.shown === open) show(open, false);
      };
      show(open, true);
      // Still on its way in from an earlier close: turn it around.
      if (genie.steer(open, false, reveal)) return;
      const ready = shots.current.get(open);
      if (shotFits(ready) && genie.run({ key: open, image: ready.image, rect: ready.rect, target: target(open), minimize: false, slow: isSlow, onDone: reveal })) return;
      // First time open: the panel has to be drawn once before it can pour out.
      for (let i = 0; i < 4 && !panel(); i++) await nextFrame();
      await nextFrame();
      if (stale()) return;
      const el = panel();
      const shot = el ? await snapshot(el) : null;
      if (stale()) return;
      if (shot) shots.current.set(open, shot);
      if (!shot || !genie.run({ key: open, image: shot.image, rect: shot.rect, target: target(open), minimize: false, slow: isSlow, onDone: reveal })) show(open, false);
    })();
  }, [open, reduced]);

  if (reduced) {
    return (
      <AnimatePresence mode="wait" initial={false}>
        {open && (
          <motion.div key={open} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
            {children(open)}
          </motion.div>
        )}
      </AnimatePresence>
    );
  }
  if (!shown) return null;
  return (
    <div key={shown} ref={box} aria-hidden={veiled || undefined}
      className={veiled ? "pointer-events-none opacity-0" : undefined}>
      {children(shown)}
    </div>
  );
}
