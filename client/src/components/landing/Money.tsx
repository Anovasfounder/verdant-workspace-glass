"use client";

import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { AlarmClock, CircleCheck, Clock3 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { EASE, Reveal, SectionHead } from "./kit";

/*
 * Money (reference: glass discs with an eclipse glow inside a black card). One disc per state of
 * your money: collected, due, late. Swipe or tap a state; it turns on its own while in view.
 * Figures are an example studio's month.
 */
const ORBS = [
  { id: "collected", label: "Collected", amount: 124000, note: "4 invoices paid", last: "Asha Foods · UPI · today", tone: "ql-orb-mint", Icon: CircleCheck },
  { id: "due", label: "Due", amount: 56640, note: "2 invoices sent", last: "Kavya Studio · due 24 Dec", tone: "ql-orb-amber", Icon: Clock3 },
  { id: "late", label: "Late", amount: 18000, note: "1 invoice, 6 days over", last: "Remind from the invoice", tone: "ql-orb-plum", Icon: AlarmClock },
] as const;
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function Money() {
  const [active, setActive] = useState(0);
  const [hold, setHold] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-25% 0px" });
  const reduce = useReducedMotion();
  const o = ORBS[active]!;

  useEffect(() => {
    if (hold || !inView || reduce) return;
    const id = window.setInterval(() => setActive((a) => (a + 1) % ORBS.length), 4200);
    return () => window.clearInterval(id);
  }, [hold, inView, reduce, active]);

  return (
    <div id="money" className="ql-wrap ql-pad scroll-mt-10">
      <SectionHead center eyebrow="Money" title="Every rupee," accent="in plain sight." lead="Paid, due and late at a glance. Clients pay by UPI or bank transfer from their portal." className="mx-auto" />

      <Reveal delay={0.1} y={30}>
        <div ref={ref} className="ql-vault ql-grain mx-auto mt-12 max-w-[1100px] text-white" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
          <div className="relative z-[3] flex items-start justify-between gap-4 px-6 pt-6 sm:px-10 sm:pt-9">
            <div>
              <p className="text-[clamp(20px,2vw,28px)] font-semibold tracking-[-0.03em]">Riya Design</p>
              <p className="mt-1 text-[14px] text-white/55 sm:text-[16px]">Money · this month</p>
            </div>
            <div className="text-right" aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                <motion.p key={o.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.35, ease: EASE }}
                  className="ql-num text-[clamp(20px,2vw,28px)] font-semibold tracking-[-0.03em]">{inr(o.amount)}</motion.p>
              </AnimatePresence>
              <p className="mt-1 text-[14px] text-white/55 sm:text-[16px]">{o.label}</p>
            </div>
          </div>

          {/* The discs: the chosen one in the middle, its neighbours cut off by the card's edges. */}
          <motion.div className="relative h-[clamp(290px,37vw,450px)] touch-pan-y" drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.18}
            onDragEnd={(_, i) => { if (i.offset.x < -50) setActive((a) => Math.min(ORBS.length - 1, a + 1)); else if (i.offset.x > 50) setActive((a) => Math.max(0, a - 1)); }}>
            {ORBS.map((orb, i) => {
              const d = i - active;
              return (
                <motion.div key={orb.id} aria-hidden={d !== 0} initial={false} animate={{ x: `calc(-50% + ${d * 118}%)`, scale: d === 0 ? 1 : 0.92, opacity: Math.abs(d) > 1 ? 0 : 1 }}
                  transition={{ type: "spring", stiffness: 220, damping: 30 }}
                  className={`ql-orb ${orb.tone} absolute left-1/2 top-1/2 -mt-[calc(var(--orb)/2)]`}>
                  <div className="relative z-[2] flex h-full flex-col items-center justify-center pb-[18%] text-center">
                    <span className="flex h-7 items-center gap-1.5 rounded-full bg-white/[0.12] px-3 text-[12px] font-semibold shadow-[inset_0_0_0_1px_rgb(255_255_255/0.2)] backdrop-blur-md">
                      <orb.Icon className="h-3.5 w-3.5" />{orb.label}
                    </span>
                    <p className="ql-num mt-3 text-[clamp(30px,4vw,52px)] font-semibold leading-none tracking-[-0.045em]">{inr(orb.amount)}</p>
                    <p className="mt-2 text-[13px] text-white/70 sm:text-[15px]">{orb.note}</p>
                    <p className="mt-1 text-[12px] text-white/45 sm:text-[13px]">{orb.last}</p>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>

          <div className="relative z-[3] grid grid-cols-3 gap-1 px-3 pb-4 sm:px-8 sm:pb-7" role="group" aria-label="Choose what to see">
            {ORBS.map((orb, i) => (
              <button key={orb.id} type="button" aria-pressed={i === active} onClick={() => setActive(i)}
                className={`flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-medium transition-colors sm:text-[17px] ${i === active ? "bg-white/[0.1] text-white" : "text-white/55 hover:text-white"}`}>
                <orb.Icon className="h-[18px] w-[18px]" />{orb.label}
              </button>
            ))}
          </div>
        </div>
      </Reveal>
      <p className="mt-5 text-center text-[13px] text-[var(--l-soft)]">Example figures.</p>
    </div>
  );
}
