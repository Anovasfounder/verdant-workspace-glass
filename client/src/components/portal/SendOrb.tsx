import { AnimatePresence, motion } from "framer-motion";
import { useReducedMotion } from "@/lib/motion-pref";
import { ArrowUp, Square } from "lucide-react";
import { useEffect, useRef } from "react";

/**
 * Quicklee's send button, shared by every chat (`Composer`) and Lee's bar and chat.
 * A clear glass orb with an iridescent rim while there's nothing to send; with text in
 * the field it fills with the brand liquid (lime → mint → green) and the arrow turns
 * forest ink. On send the arrow lifts off and the liquid drains, as if it went with it.
 * `sent` is a counter the parent bumps after each send. Pass `onStop` for a reply that
 * can be stopped (Lee): the orb stays full and shows a square.
 */
export function SendOrb({
  ready,
  sent = 0,
  onStop,
}: {
  ready: boolean;
  sent?: number;
  onStop?: (() => void) | undefined;
}) {
  const reduce = useReducedMotion();
  const stop = !!onStop;
  return (
    <motion.button
      type={stop ? "button" : "submit"}
      aria-label={stop ? "Stop reply" : "Send"}
      title={stop ? "Stop reply" : undefined}
      onClick={onStop}
      disabled={!stop && !ready}
      data-ready={ready || stop ? "" : undefined}
      data-busy={stop ? "" : undefined}
      whileTap={{ scale: 0.88 }}
      className="send-orb grid h-10 w-10 shrink-0 place-items-center rounded-full"
    >
      <span aria-hidden className="send-orb-liquid" />
      <span className="relative z-[3] grid place-items-center [grid-area:1/1]">
        {stop ? (
          <Square size={13} fill="currentColor" />
        ) : (
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={sent}
              className="grid place-items-center"
              initial={reduce ? { opacity: 0 } : { y: 16, opacity: 0 }}
              animate={{
                y: 0,
                opacity: 1,
                transition: {
                  delay: reduce ? 0 : 0.18,
                  type: "spring",
                  stiffness: 420,
                  damping: 26,
                },
              }}
              exit={
                reduce
                  ? { opacity: 0 }
                  : {
                      y: -22,
                      opacity: 0,
                      transition: { duration: 0.22, ease: [0.5, 0, 0.75, 0] },
                    }
              }
            >
              <ArrowUp size={19} strokeWidth={2.4} />
            </motion.span>
          </AnimatePresence>
        )}
      </span>
    </motion.button>
  );
}

/**
 * Put inside a composer form that has the `qk-type` class: each keystroke in the form
 * lights its rim with the brand gradient, fading once typing pauses.
 */
export function KeyLight() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = ref.current?.parentElement;
    if (!form) return;
    const tick = () => {
      form.dataset["key"] = form.dataset["key"] === "a" ? "b" : "a";
    };
    form.addEventListener("input", tick);
    return () => form.removeEventListener("input", tick);
  }, []);
  return <span ref={ref} aria-hidden className="qk-keylight" />;
}
