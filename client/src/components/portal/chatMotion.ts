import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

/*
 * Motion for chat threads (DESIGN_SYSTEM.md §9, §13).
 * - A thread that loads reveals as one block (no bubble-by-bubble pop of the whole history).
 * - Only messages that arrive while it is open get the bubble animation: they grow out of their
 *   tail corner (bottom right for mine, bottom left for theirs) on one quick spring.
 * - It opens at the newest message without scrolling through the history, and follows new
 *   messages smoothly while you are near the bottom (always for your own).
 */

export const bubbleSpring = { type: "spring", stiffness: 520, damping: 36, mass: 0.8 } as const;

/** Enter props for one bubble: animated only when it arrived after the thread opened. */
export function bubbleIn(mine: boolean, arrived: boolean) {
  if (!arrived) return { initial: false as const };
  return {
    initial: { opacity: 0, y: 14, scale: 0.96 },
    animate: { opacity: 1, y: 0, scale: 1 },
    transition: bubbleSpring,
    style: { transformOrigin: mine ? "100% 100%" : "0% 100%" },
  };
}

/** The thread's reveal once its first page is in. */
export const threadReveal = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] as const },
};

/**
 * Which messages arrived after the thread was first shown. Messages already there, and older
 * ones loaded above them later ("Load earlier"), count as history and don't animate.
 */
export function useArrivals(ids: string[], ready: boolean) {
  const known = useRef<Set<string> | null>(null);
  if (!ready) return () => false;
  if (!known.current) known.current = new Set(ids);
  const k = known.current;
  const firstKnown = ids.findIndex((i) => k.has(i));
  ids.forEach((i, n) => { if (n < firstKnown) k.add(i); });
  return (id: string) => !k.has(id);
}

/** Keeps a scroll box at the newest message (see above). `last` is the newest message's id. */
export function useStickToBottom(box: RefObject<HTMLElement | null>, last: string | undefined, ready: boolean, mine: boolean) {
  const first = useRef(true);
  const near = useRef(true);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // Only scrolling up leaves the newest message; content growing underneath doesn't count.
    let top = el.scrollTop;
    const on = () => {
      const close = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
      if (close || el.scrollTop < top - 2) near.current = close;
      top = el.scrollTop;
    };
    // Pictures load after the messages and push the newest one out of view: stay with it.
    const grown = () => { if (near.current) el.scrollTop = el.scrollHeight; };
    el.addEventListener("scroll", on, { passive: true });
    el.addEventListener("load", grown, true);
    return () => { el.removeEventListener("scroll", on); el.removeEventListener("load", grown, true); };
  }, [box, ready]);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !ready) return;
    if (first.current) { el.scrollTop = el.scrollHeight; first.current = false; return; }
    // Scroll the box itself: scrollIntoView would also scroll the page on phones.
    if (near.current || mine) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [box, last, ready]); // eslint-disable-line react-hooks/exhaustive-deps
}
