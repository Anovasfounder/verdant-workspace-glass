"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CalendarClock, FileText, IndianRupee, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Lee } from "@/components/brand/Brand";
import { useReducedMotion } from "@/lib/motion-pref";
import { markTour, tourMarks, tourStore, tourUi } from "@/lib/tour";
import { haptic, useSheet } from "./Sheet";

/*
 * One-time "Meet Lee" card on Home. It comes once the Home tour has been answered (and before
 * the Refresh hint), bottom-left like the tour's question: Lee peeks over a tilted card while
 * a few of the things he really does tick off. "Ask Lee" opens his bar (QuickDock listens for
 * OPEN_LEE); any answer puts it away for good (per person, saved with the tours).
 */

export const LEE_INTRO = "hint:lee";
export const OPEN_LEE = "quicklee:open-lee";

const spring = { type: "spring", stiffness: 380, damping: 36 } as const;
const soft = { type: "spring", stiffness: 260, damping: 30 } as const;

// Only things Lee does today (see CLAUDE.md → Lee's brain). The last one is shown "working".
const rows = [
  { Icon: IndianRupee, text: "Reminds clients about late invoices" },
  { Icon: CalendarClock, text: "Books and moves your meetings" },
] as const;
const working = "Drafting a proposal…";

function Tick({ delay, reduce }: { delay: number; reduce: boolean }) {
  return (
    <svg viewBox="0 0 20 20" className="size-5 shrink-0 text-[oklch(0.66_0.14_152)]" aria-hidden>
      <motion.circle cx="10" cy="10" r="8.25" fill="none" stroke="currentColor" strokeWidth="1.6"
        initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }} />
      <motion.path d="M6.4 10.3l2.4 2.4 4.9-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
        initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3, delay: delay + 0.3, ease: "easeOut" }} />
    </svg>
  );
}

function Scene({ reduce }: { reduce: boolean }) {
  const enter = (i: number) => reduce ? {} : {
    initial: { opacity: 0, y: 8, filter: "blur(6px)" },
    animate: { opacity: 1, y: 0, filter: "blur(0px)" },
    transition: { ...soft, delay: 0.35 + i * 0.32 },
  };
  return (
    <div aria-hidden className="relative h-[178px] overflow-hidden">
      <motion.div className="absolute left-7 top-3"
        initial={reduce ? false : { y: 26, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...soft, delay: 0.1 }}>
        <Lee mood="hello" size={76} />
      </motion.div>
      <motion.div className="absolute inset-x-5 top-[74px] -bottom-6 origin-bottom-left rounded-[22px] border border-[var(--hairline)] bg-popover px-3 pt-3 shadow-[0_12px_32px_-18px_oklch(0_0_0/0.35)]"
        initial={reduce ? { rotate: -3 } : { rotate: 0, y: 24, opacity: 0 }} animate={{ rotate: -3, y: 0, opacity: 1 }} transition={{ ...soft, delay: 0.18 }}>
        <ul className="space-y-1.5">
          {rows.map(({ Icon, text }, i) => (
            <motion.li key={text} {...enter(i)} className="flex items-center gap-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-foreground/[0.06]"><Icon size={15} strokeWidth={2} /></span>
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{text}</span>
              <Tick delay={(reduce ? 0 : 0.55) + i * 0.32} reduce={reduce} />
            </motion.li>
          ))}
          <motion.li {...enter(rows.length)} className="flex items-center gap-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-foreground/[0.06] text-muted-foreground"><FileText size={15} strokeWidth={2} /></span>
            <span className="shimmer-text text-[13px] font-medium">
              {working}
              <span aria-hidden className="shimmer-win"><span>{working}</span></span>
            </span>
          </motion.li>
        </ul>
      </motion.div>
    </div>
  );
}

export function LeeIntro({ user }: { user: string }) {
  const { live } = tourUi.use();
  const { current } = useSheet();
  const marks = tourMarks(tourStore.use(), user);
  const reduce = useReducedMotion();
  const due = !marks[LEE_INTRO] && !!marks["home"] && !live && !current;
  const [show, setShow] = useState(false);

  // Let the page settle after the tour, and never on top of a form or a layer.
  useEffect(() => {
    if (!due) { setShow(false); return; }
    let t = 0, tries = 0;
    const attempt = () => {
      const calm = !document.querySelector(".modal-scrim") && !document.documentElement.classList.contains("layer-open") && document.visibilityState === "visible";
      if (calm) setShow(true); else if (++tries < 20) t = window.setTimeout(attempt, 800);
    };
    t = window.setTimeout(attempt, 1400);
    return () => window.clearTimeout(t);
  }, [due]);

  const end = useCallback((how: "done" | "declined") => { markTour(user, LEE_INTRO, how); setShow(false); }, [user]);
  const ask = () => { haptic(); end("done"); window.dispatchEvent(new Event(OPEN_LEE)); };

  return (
    <AnimatePresence>
      {due && show && (
        <motion.div key="lee-intro" role="dialog" aria-modal="false" aria-labelledby="lee-intro-title" aria-describedby="lee-intro-body"
          onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); end("declined"); } }}
          initial={{ opacity: 0, y: reduce ? 0 : 16 }} animate={{ opacity: 1, y: 0, transition: spring }} exit={{ opacity: 0, y: reduce ? 0 : 10, transition: { duration: 0.15 } }}
          className="pop-glass ui-scale fixed inset-x-3 bottom-[calc(84px+env(safe-area-inset-bottom))] z-[80] overflow-hidden rounded-[28px] sm:inset-x-auto sm:left-6 sm:w-[372px] md:bottom-8 md:left-[124px]">
          <button type="button" aria-label="Close" onClick={() => end("declined")}
            className="absolute right-3 top-3 z-10 grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.07] hover:text-foreground">
            <X size={16} />
          </button>
          <Scene reduce={reduce} />
          <div className="relative border-t border-[var(--hairline)] p-4 pt-3.5">
            <p id="lee-intro-title" className="type-headline">Meet Lee, your assistant</p>
            <p id="lee-intro-body" className="type-subhead mt-0.5 text-muted-foreground">
              Ask about your clients, money or projects, or tell him what to do. He shows you each step and waits for your yes.
            </p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button type="button" onClick={() => end("declined")} className="type-subhead h-10 rounded-full px-4 font-medium text-muted-foreground transition-colors hover:text-foreground">Not now</button>
              <motion.button type="button" whileTap={{ scale: 0.96 }} onClick={ask} aria-keyshortcuts="Alt+L"
                className="type-subhead flex h-10 items-center gap-2 rounded-full bg-ink px-4 font-medium text-ink-foreground">
                Ask Lee<kbd aria-hidden className="rounded-md bg-ink-foreground/15 px-1.5 py-0.5 text-[10px] font-medium">Alt L</kbd>
              </motion.button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
