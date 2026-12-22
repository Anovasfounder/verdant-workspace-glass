import { AnimatePresence, animate, motion, useMotionValue, useTransform, type MotionValue } from "framer-motion";
import { useReducedMotion } from "@/lib/motion-pref";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";
import { haptic } from "./Sheet";
import type { WrapTone } from "@/data/welcome";

/*
 * Gifts & moments (DESIGN_SYSTEM.md §17). Physical, colourful objects the studio hands the client:
 * a wrapped box, a "Thanks" envelope, a wax seal, confetti. They're objects, so they keep their
 * colours in both themes. Only transform and opacity animate; one celebration per action.
 */

export type GiftState = "sealed" | "opening" | "open";
const pop = { type: "spring", stiffness: 260, damping: 22 } as const;

/** The wrap's bow: two loops, two tails and a knot. Colour comes from the wrap tone. */
function Bow() {
  return (
    <svg viewBox="0 0 120 70" className="h-full w-full overflow-visible" aria-hidden>
      <path d="M58 34 C40 6 10 2 8 22 C6 40 34 44 58 36Z" className="gift-bow-loop" />
      <path d="M62 34 C80 6 110 2 112 22 C114 40 86 44 62 36Z" className="gift-bow-loop" />
      <path d="M54 38 L38 68 L48 66 L58 40Z" className="gift-bow-tail" />
      <path d="M66 38 L82 68 L72 66 L62 40Z" className="gift-bow-tail" />
      <path d="M20 20 C26 14 40 16 50 28" className="gift-bow-shine" />
      <path d="M100 20 C94 14 80 16 70 28" className="gift-bow-shine" />
      <rect x="49" y="24" width="22" height="20" rx="8" className="gift-bow-knot" />
    </svg>
  );
}

/**
 * A wrapped box. `sealed` shows lid, ribbon and bow; `opening` lifts them off; `open` turns it
 * into a pocket with `card` rising out of it. `overlay` sits on the front (progress capsule, tag).
 */
export function GiftBox({ tone, size, state = "sealed", card, overlay, breathe, className = "", style }: {
  tone: WrapTone; size: number | string; state?: GiftState; card?: ReactNode; overlay?: ReactNode; breathe?: boolean; className?: string; style?: CSSProperties | undefined;
}) {
  const still = useReducedMotion();
  const off = state !== "sealed";
  const t = (d = 0, dur = 0.55) => (still ? { duration: 0 } : { duration: dur, delay: d, ease: [0.22, 1, 0.36, 1] as const });
  return (
    <div className={`gift gift-${tone} ${className}`} style={{ "--s": typeof size === "number" ? `${size}px` : size, ...style } as CSSProperties}>
      <div className={`gift-inner ${breathe && !off ? "anim-breathe" : ""}`}>
        {card && (
          <motion.div className="gift-card" initial={false} animate={off ? { y: "0%", opacity: 1 } : { y: "45%", opacity: 0 }} transition={off ? (still ? { duration: 0 } : { ...pop, delay: state === "opening" ? 0.35 : 0 }) : t()}>
            {card}
          </motion.div>
        )}
        <div className="gift-body"><span className="gift-pat" /></div>
        <motion.span aria-hidden className="gift-rib-h" initial={false} animate={off ? { scaleX: 0, opacity: 0 } : { scaleX: 1, opacity: 1 }} transition={t(0.05, 0.4)} />
        <motion.span aria-hidden className="gift-rib-v" initial={false} animate={off ? { scaleY: 0, opacity: 0 } : { scaleY: 1, opacity: 1 }} transition={t(0.05, 0.4)} />
        <motion.div aria-hidden className="gift-lid" initial={false} animate={off ? { y: "-120%", rotate: -16, opacity: 0 } : { y: "0%", rotate: 0, opacity: 1 }} transition={t(0.12, 0.6)}>
          <span className="gift-pat" /><span className="gift-lid-rib" />
        </motion.div>
        <motion.div aria-hidden className="gift-bow" initial={false} animate={off ? { y: "-80%", scale: 1.35, rotate: 24, opacity: 0 } : { y: "0%", scale: 1, rotate: 0, opacity: 1 }} transition={t(0, 0.5)}>
          <Bow />
        </motion.div>
        {overlay && <div className="gift-overlay">{overlay}</div>}
      </div>
    </div>
  );
}

/** A small round swatch-sized box, for pickers. */
export const MiniGift = ({ tone, size = 44 }: { tone: WrapTone; size?: number }) => <GiftBox tone={tone} size={size} className="gift-mini" />;

/**
 * Press-and-hold driver for objects (unwrap a gift). Returns a 0→1 motion value and the
 * pointer/keyboard handlers. Releasing early springs back.
 */
export function useHold(onDone: () => void, ms = 900) {
  const p = useMotionValue(0);
  const ctl = useRef<ReturnType<typeof animate> | null>(null);
  const done = useRef(false);
  const start = () => { if (done.current) return; haptic(); ctl.current = animate(p, 1, { duration: ms / 1000, ease: "linear", onComplete: () => { done.current = true; haptic(24); onDone(); } }); };
  const stop = () => { if (done.current) return; ctl.current?.stop(); animate(p, 0, { duration: 0.25 }); };
  const reset = () => { done.current = false; p.set(0); };
  return { p, reset, bind: { onPointerDown: start, onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop, onKeyDown: (e: React.KeyboardEvent) => { if ((e.key === "Enter" || e.key === " ") && !done.current) { e.preventDefault(); done.current = true; onDone(); } } } };
}

/** A ring that fills with a hold's progress. */
export function HoldRing({ p, size = 56 }: { p: MotionValue<number>; size?: number }) {
  const dash = useTransform(p, (v) => `${v * 100} 100`);
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className="-rotate-90" aria-hidden>
      <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="3" pathLength={100} />
      <motion.circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" pathLength={100} style={{ strokeDasharray: dash }} />
    </svg>
  );
}

/** One-shot confetti burst from the centre of its parent. CSS only; skipped under reduced motion. */
const confettiColors = ["oklch(0.78 0.15 285)", "oklch(0.82 0.14 60)", "oklch(0.86 0.17 125)", "oklch(0.75 0.13 250)", "oklch(0.78 0.16 350)", "oklch(0.9 0.12 95)"];
export function Confetti({ n = 28, spread = 220, className = "" }: { n?: number; spread?: number; className?: string }) {
  // Deterministic scatter (no Math.random) so server and client match and bursts look composed.
  const bits = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + (i % 3) * 0.35;
    const r = spread * (0.55 + ((i * 37) % 45) / 100);
    return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.7 - spread * 0.35, rot: ((i * 83) % 540) - 270, d: (i % 5) * 0.03, c: confettiColors[i % confettiColors.length]!, w: i % 4 === 0 ? 10 : 7, round: i % 3 === 0 };
  });
  return (
    <span aria-hidden className={`confetti-burst ${className}`}>
      {bits.map((b, i) => (
        <i key={i} className="confetti-bit" style={{ "--x": `${b.x}px`, "--y": `${b.y}px`, "--r": `${b.rot}deg`, animationDelay: `${b.d}s`, background: b.c, width: b.w, height: b.round ? b.w : b.w * 0.45, borderRadius: b.round ? 999 : 2 } as CSSProperties} />
      ))}
    </span>
  );
}

/** A wax seal that lands with a thud. */
export function WaxSeal({ size = 64, tone = "rose", children, delay = 0 }: { size?: number; tone?: "rose" | "green"; children?: ReactNode; delay?: number }) {
  const still = useReducedMotion();
  return (
    <motion.span aria-hidden className={`wax-seal wax-${tone}`} style={{ width: size, height: size }}
      initial={still ? false : { scale: 2.2, rotate: -40, opacity: 0 }} animate={{ scale: 1, rotate: -8, opacity: 1 }} transition={{ type: "spring", stiffness: 420, damping: 18, delay }}>
      <span className="wax-face">{children ?? <Check style={{ width: size * 0.38, height: size * 0.38 }} strokeWidth={3} />}</span>
    </motion.span>
  );
}

/** Big initial printed in halftone dots (the welcome letter's monogram). */
export const Halftone = ({ letter, className = "" }: { letter: string; className?: string }) => <span aria-hidden className={`halftone ${className}`}>{letter}</span>;

/** "Thanks" envelope: a pink pocket, an open flap and a card that rises out of it. */
export function Envelope({ tone = "rose", script = "Thanks", line, pill, seal }: { tone?: WrapTone; script?: string; line?: ReactNode; pill?: ReactNode; seal?: ReactNode }) {
  const still = useReducedMotion();
  return (
    <div className={`env gift-${tone}`}>
      <span className="env-back"><span className="gift-pat" /></span>
      <motion.div className="env-card" initial={still ? false : { y: "55%" }} animate={{ y: "0%" }} transition={{ type: "spring", stiffness: 230, damping: 20, delay: 0.2 }}>
        <p className="env-script">{script}</p>
        {line && <p className="env-line">{line}</p>}
      </motion.div>
      <span className="env-front"><span className="gift-pat" />{pill && <span className="env-pill">{pill}</span>}</span>
      {seal && <span className="env-seal">{seal}</span>}
    </div>
  );
}

export type Celebration = { kind: "approve" | "paid"; title: string; body: string; pill?: string };

/**
 * The end-of-action moment (approval, payment): an envelope with a "Thanks" card, a wax seal
 * and a small confetti burst, floating above the dock. Tap to dismiss; leaves on its own.
 */
export function Celebrate({ c, onDone, ms = 4200 }: { c: Celebration | null; onDone: () => void; ms?: number }) {
  const [mounted, setMounted] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => setMounted(true), []);
  useEffect(() => { if (!c) return; haptic(20); const t = setTimeout(() => done.current(), ms); return () => clearTimeout(t); }, [c, ms]);
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {c && (
        <motion.button key={c.title} type="button" onClick={() => done.current()} aria-label="Dismiss" role="status" aria-live="polite"
          initial={{ y: 80, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 40, opacity: 0, scale: 0.95, transition: { duration: 0.2 } }} transition={{ type: "spring", stiffness: 320, damping: 26 }}
          className="celebrate fixed bottom-24 left-1/2 z-[90] w-[min(340px,calc(100vw-24px))] -translate-x-1/2 text-left md:bottom-8">
          <Confetti n={22} spread={170} className="top-[38%]" />
          <Envelope tone={c.kind === "paid" ? "lime" : "rose"} script="Thanks" line={c.body} pill={c.pill ?? c.title}
            seal={<WaxSeal size={58} tone={c.kind === "paid" ? "green" : "rose"} delay={0.55} />} />
        </motion.button>
      )}
    </AnimatePresence>,
    document.body,
  );
}
