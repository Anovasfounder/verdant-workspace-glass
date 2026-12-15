"use client";

import { motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { Check, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SectionHead } from "./kit";

/*
 * "Five tabs, or one" (reference: cascading weather cards with a sun on an arc). Each tab card
 * holds one broken piece of the client's journey; as the page scrolls they slide into each other
 * and become one Quicklee card, where the arc is whole and the sun travels from Lead to Paid.
 */
const TABS = [
  { name: "Chats", lose: "Files lost in threads", tone: "night", seg: 0 },
  { name: "Spreadsheet", lose: "Who paid? Checked by hand", tone: "dawn", seg: 1 },
  { name: "Invoice maker", lose: "GST typed in again", tone: "ember", seg: 2 },
  { name: "Drive folders", lose: "Which file is final?", tone: "sea", seg: 3 },
  { name: "Calendar", lose: "Call links pasted by hand", tone: "mint", seg: 4 },
] as const;
const STAGES = ["Lead", "Project", "Portal", "Invoice", "Paid"];
const LOSE = ["Approvals buried in chats", "Payments matched by hand", "GST worked out twice", "Five logins for one client"];
const GAIN = ["One portal per client", "Paid, due and late at a glance", "GST on every document", "One link. No client login."];

// A half-ellipse that dips below the card's bottom edge, like a sun's path over the horizon.
const ARC = "M 14 236 A 186 178 0 0 1 386 236";
const sunAt = (t: number) => ({ x: 200 - 186 * Math.cos(Math.PI * t), y: 236 - 178 * Math.sin(Math.PI * t) });

function Arc({ from, to, sun }: { from: number; to: number; sun: MotionValue<number> }) {
  const cx = useTransform(sun, (t) => sunAt(t).x);
  const cy = useTransform(sun, (t) => sunAt(t).y);
  return (
    <svg aria-hidden viewBox="0 0 400 220" className="absolute inset-0 h-full w-full overflow-visible">
      <path d={ARC} fill="none" stroke="#fff" strokeOpacity="0.2" strokeWidth="10" strokeLinecap="round" pathLength={1} />
      <path d={ARC} fill="none" stroke="url(#ql-arc)" strokeWidth="10" strokeLinecap="round" pathLength={1} strokeDasharray={`${to - from} 2`} strokeDashoffset={-from} />
      <defs><linearGradient id="ql-arc" x1="0" x2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.95" /><stop offset="1" stopColor="#ffe2b8" /></linearGradient></defs>
      <motion.circle cx={cx} cy={cy} r="15" className="ql-sun" />
    </svg>
  );
}

function useWide() {
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 768px)");
    const f = () => setWide(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return wide;
}

function TabCard({ t, i, merge, wide }: { t: (typeof TABS)[number]; i: number; merge: MotionValue<number>; wide: boolean }) {
  const dx = wide ? 64 : 12, dy = wide ? 52 : 40;
  const x = useTransform(merge, (m) => (i - 2) * dx * (1 - m));
  const y = useTransform(merge, (m) => (i - 2) * dy * (1 - m));
  const scale = useTransform(merge, [0, 1], [1, 0.9]);
  const opacity = useTransform(merge, [0.75, 1], [1, 0]);
  const sun = useMotionValue((t.seg + 0.5) / 5);
  return (
    <motion.div style={{ x, y, scale, opacity, zIndex: i + 1 }} className={`ql-tab ql-tab-${t.tone}`}>
      <div className="ql-tab-in">
        <Arc from={t.seg / 5} to={(t.seg + 1) / 5} sun={sun} />
        <div className="relative flex items-start justify-between p-4 sm:p-5">
          <div>
            <p className="text-[19px] font-semibold leading-none tracking-[-0.03em] sm:text-[22px]">{t.name}</p>
            <p className="mt-1.5 text-[12px] font-medium opacity-75 sm:text-[13px]">{t.lose}</p>
          </div>
          <p className="ql-num text-[13px] font-semibold opacity-80">Tab {i + 1}</p>
        </div>
      </div>
    </motion.div>
  );
}

export function Tabs() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const wide = useWide();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const done = useMotionValue(1);
  const q = reduce ? done : scrollYProgress;
  const merge = useTransform(q, [0.18, 0.5], [0, 1], { clamp: true });
  const oneIn = useTransform(q, [0.44, 0.56], [0, 1], { clamp: true });
  const oneScale = useTransform(q, [0.44, 0.6], [0.86, 1], { clamp: true });
  const sun = useTransform(q, [0.6, 0.92], [0.02, 0.98], { clamp: true });
  const [after, setAfter] = useState(!!reduce);
  const [stage, setStage] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (v) => { if (!reduce) setAfter(v > 0.47); });
  useMotionValueEvent(sun, "change", (t) => setStage(Math.min(4, Math.floor(t * 5))));

  return (
    <div id="tabs" ref={ref} className="ql-wrap scroll-mt-0" style={{ height: reduce ? "auto" : "260svh" }}>
      <div className={`${reduce ? "" : "sticky top-0 h-[100svh]"} flex min-h-[660px] flex-col justify-center py-[88px]`}>
        <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <SectionHead eyebrow="Without vs with" title="Five tabs for one client." accent="Or one Quicklee." />
            {/* What slips between the tabs, then what you get instead. */}
            <div className="relative mt-9 hidden min-h-[212px] lg:block" aria-live="polite">
              {[{ on: !after, items: LOSE, label: "What slips", Icon: X, mark: "bg-[#fde3e1] text-[#c4321f] night:bg-[#ff6b57]/15 night:text-[#ff9c8d]" },
                { on: after, items: GAIN, label: "With Quicklee", Icon: Check, mark: "bg-[#dff6ee] text-[#0d7d5a] night:bg-[#2fc48b]/20 night:text-[#7ee2b6]" }].map(({ on, items, label, Icon, mark }) => (
                <motion.div key={label} initial={false} animate={{ opacity: on ? 1 : 0, y: on ? 0 : 10 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-0" aria-hidden={!on}>
                  <p className="type-caption text-[12px] font-semibold uppercase tracking-[0.1em] text-[var(--l-soft)]">{label}</p>
                  <ul className="mt-4 flex flex-col gap-3">
                    {items.map((s) => (
                      <li key={s} className="flex items-center gap-3 text-[17px] font-medium tracking-[-0.015em]">
                        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${mark}`}><Icon className="h-4 w-4" /></span>{s}
                      </li>
                    ))}
                  </ul>
                </motion.div>
              ))}
            </div>
          </div>

          <div className="relative mx-auto grid h-[340px] w-full max-w-[600px] place-items-center sm:h-[440px]">
            {TABS.map((t, i) => <TabCard key={t.name} t={t} i={i} merge={merge} wide={wide} />)}
            <motion.div style={{ opacity: oneIn, scale: oneScale }} className="ql-tab ql-tab-one ql-tab-big" aria-label={`Quicklee: ${STAGES.join(", ")} in one place`}>
              <div className="ql-tab-in">
                <Arc from={0} to={1} sun={sun} />
                <div className="relative flex items-start justify-between p-5 sm:p-6">
                  <div>
                    <p className="text-[22px] font-semibold leading-none tracking-[-0.035em] sm:text-[26px]">Quicklee</p>
                    <p className="mt-1.5 text-[13px] font-medium opacity-80">Now: {STAGES[stage]}</p>
                  </div>
                  <p className="ql-num text-[13px] font-semibold opacity-85">1 tab</p>
                </div>
                <ol className="absolute inset-x-[17%] top-[62%] flex justify-between text-[11px] font-semibold sm:text-[12px]">
                  {STAGES.map((s, i) => <li key={s} className={`transition-opacity duration-300 ${i <= stage ? "opacity-100" : "opacity-45"}`}>{s}</li>)}
                </ol>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}
