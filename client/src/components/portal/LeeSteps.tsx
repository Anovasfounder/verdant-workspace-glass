import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { Audience } from "@/data/assistant";
import { leeSteps } from "@/lib/lee-steps";
import { useReducedMotion } from "@/lib/motion-pref";

const spring = { type: "spring", stiffness: 420, damping: 34 } as const;
/** How long each step shows before the next one starts (the last one waits for the answer). */
const STEP_MS = [520, 760, 820, 880];

/** While Lee works: steps appear one by one on a small timeline, the current one shimmering. */
export function LeeWorking({
  question,
  who,
}: {
  question: string;
  who: Audience;
}) {
  const steps = useMemo(() => leeSteps(question, who), [question, who]);
  const reduce = useReducedMotion();
  const [at, setAt] = useState(0);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (at >= steps.length - 1) return;
    const t = window.setTimeout(() => setAt((n) => n + 1), STEP_MS[at] ?? 900);
    return () => clearTimeout(t);
  }, [at, steps.length]);
  useEffect(() => {
    const start = performance.now();
    const t = window.setInterval(
      () => setSeconds(Math.round((performance.now() - start) / 1000)),
      1000,
    );
    return () => clearInterval(t);
  }, []);
  return (
    <div role="status" aria-live="polite" className="lee-steps">
      <AnimatePresence initial={false}>
        {steps.slice(0, at + 1).map((step, i) => (
          <motion.div
            key={step}
            className="lee-step"
            data-state={i < at ? "done" : "active"}
            initial={reduce ? false : { opacity: 0, y: 6, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={spring}
          >
            <StepMark done={i < at} />
            {i < at ? (
              <span className="lee-step-text">{step}</span>
            ) : (
              <span className="shimmer-text lee-working lee-step-text font-medium">
                {step}…
                <span aria-hidden className="shimmer-win">
                  <span>{step}…</span>
                </span>
              </span>
            )}
            {i === at && seconds > 0 && (
              <span
                aria-hidden
                className="ml-auto tabular-nums text-muted-foreground"
              >
                {seconds}s
              </span>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/** Under a finished answer: "Worked for 3s", opening to the steps it went through. */
export function LeeWorked({
  question,
  who,
  ms,
}: {
  question: string;
  who: Audience;
  ms: number;
}) {
  const steps = useMemo(() => leeSteps(question, who), [question, who]);
  const [open, setOpen] = useState(false);
  const secs = Math.max(1, Math.round(ms / 1000));
  return (
    <div className="mb-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="type-footnote flex items-center gap-1 text-muted-foreground hover:text-foreground"
      >
        Worked for {secs}s
        <ChevronRight
          className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-90" : ""}`}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="lee-steps pt-2">
              {steps.map((step) => (
                <div key={step} className="lee-step" data-state="done">
                  <StepMark done />
                  <span className="lee-step-text">{step}</span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StepMark({ done }: { done: boolean }) {
  return (
    <span aria-hidden className="lee-step-mark">
      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <motion.span
            key="done"
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={spring}
            className="grid place-items-center"
          >
            <Check size={11} strokeWidth={3} />
          </motion.span>
        ) : (
          <motion.span
            key="busy"
            className="lee-step-pulse"
            exit={{ scale: 0.4, opacity: 0 }}
          />
        )}
      </AnimatePresence>
    </span>
  );
}
