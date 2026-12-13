"use client";

import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { CalendarPlus, Check, FilePlus2, ListTodo, MessageCircle, UserPlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Lee, type LeeMood } from "@/components/brand/Brand";
import { EASE, Reveal } from "./kit";

const ACTIONS = [["Message a client", MessageCircle], ["Book a meeting", CalendarPlus], ["Draft a document", FilePlus2], ["Add a to-do", ListTodo], ["Add a lead", UserPlus]] as const;
const BEATS = [400, 1300, 2600, 5200, 10500]; // ask, typing, proposal, sent, restart
const rise = { initial: { opacity: 0, y: 14, scale: 0.97 }, animate: { opacity: 1, y: 0, scale: 1 }, transition: { duration: 0.6, ease: EASE } };

export function LeeSection() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-25% 0px" });
  const reduce = useReducedMotion();
  const [beat, setBeat] = useState(0);

  useEffect(() => {
    if (reduce) { setBeat(4); return; }
    if (!inView) return;
    let timers: number[] = [];
    const run = () => {
      setBeat(0);
      timers = BEATS.map((ms, i) => window.setTimeout(() => (i === BEATS.length - 1 ? run() : setBeat(i + 1)), ms));
    };
    run();
    return () => timers.forEach(clearTimeout);
  }, [inView, reduce]);

  const mood: LeeMood = beat === 2 ? "thinking" : beat >= 4 ? "done" : beat === 3 ? "idle" : "hello";

  return (
    <div id="lee" className="ql-wrap scroll-mt-10 py-[clamp(24px,4vw,48px)]">
      <div ref={ref} className="relative overflow-hidden rounded-[32px] bg-[#c9b8e8] px-5 py-[clamp(72px,9vw,128px)] sm:rounded-[48px]">
        <img src="/landing/lilac-sky.webp" alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full scale-110 object-cover blur-[2px]" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/25" />

        <div className="relative flex flex-col items-center text-center text-white">
          <Reveal><span className="ql-glass-clear ql-grain inline-flex h-8 items-center gap-2 rounded-full px-3.5 text-[13px] font-medium">Meet Lee, your studio assistant</span></Reveal>
          <Reveal delay={0.05}><h2 className="ql-h2 mt-6 max-w-[14ch] [text-shadow:0_2px_30px_rgb(0_0_0/0.15)]">Lee proposes. <span className="ql-serif">You decide.</span></h2></Reveal>
          <Reveal delay={0.1}><p className="ql-lead mt-5 max-w-[42ch] !text-white/85">Ask about clients, money or meetings. Lee drafts it, books it or adds it. Nothing goes out until you say yes.</p></Reveal>

          {/* The card: Lee's chat, as it looks in the app. */}
          <Reveal delay={0.15} y={40} className="mt-14 w-full max-w-[460px]">
            <div className="rounded-[44px] bg-white p-6 text-left text-[var(--l-ink)] shadow-[0_40px_80px_-30px_rgb(40_20_80/0.55),0_0_0_1px_rgb(255_255_255/0.6)] sm:p-7">
              <div className="flex items-center gap-3">
                <Lee mood={mood} size={48} />
                <div className="flex-1"><p className="text-[18px] font-semibold tracking-[-0.02em]">Lee</p><p className="text-[13px] text-black/45">Knows your clients, money and calendar</p></div>
              </div>

              <div className="mt-6 flex min-h-[318px] flex-col gap-3">
                <AnimatePresence>
                  {beat >= 1 && (
                    <motion.p key="ask" {...rise} className="ml-auto max-w-[80%] rounded-[22px] rounded-br-md bg-[#0d1210] px-4 py-3 text-[15px] leading-snug text-white">
                      Asha hasn't paid yet. Can you nudge her?
                    </motion.p>
                  )}
                  {beat === 2 && (
                    <motion.div key="dots" {...rise} exit={{ opacity: 0 }} className="flex w-fit gap-1 rounded-[22px] rounded-bl-md bg-black/[0.05] px-4 py-4">
                      {[0, 1, 2].map((i) => <motion.i key={i} className="h-1.5 w-1.5 rounded-full bg-black/40" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }} />)}
                    </motion.div>
                  )}
                  {beat >= 3 && (
                    <motion.div key="card" {...rise} className="rounded-[26px] bg-[#f4f5f1] p-4 shadow-[inset_0_0_0_1px_rgb(13_18_16/0.05)]">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-[12px] font-semibold text-black/50"><MessageCircle className="h-3.5 w-3.5" /> Message · Asha Foods</span>
                      </div>
                      <p className="mt-2.5 text-[15px] leading-snug">Hi Asha, a gentle reminder that invoice INV-0142 for ₹56,640 is due. Happy to help if anything's unclear.</p>
                      <div className="mt-4 flex gap-2">
                        <span className="grid h-10 flex-1 place-items-center rounded-full bg-white text-[14px] font-semibold shadow-[0_0_0_1px_rgb(13_18_16/0.08)]">Cancel</span>
                        <motion.span animate={beat >= 4 ? { scale: [1, 0.94, 1] } : {}} transition={{ duration: 0.35 }}
                          className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full text-[14px] font-semibold text-white transition-colors duration-300 ${beat >= 4 ? "bg-[var(--l-green)]" : "bg-[#0d1210]"}`}>
                          {beat >= 4 ? <><Check className="h-4 w-4" /> Sent</> : "Send"}
                        </motion.span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.2} className="mt-10 flex max-w-[640px] flex-wrap justify-center gap-2">
            {ACTIONS.map(([label, Icon]) => (
              <span key={label} className="ql-glass-clear ql-grain flex h-10 items-center gap-2 rounded-full px-4 text-[14px] font-medium"><Icon className="h-4 w-4" />{label}</span>
            ))}
          </Reveal>
        </div>
      </div>
    </div>
  );
}
