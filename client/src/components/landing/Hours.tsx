"use client";

import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import { SectionHead } from "./kit";

/*
 * "Time back" (reference: a coverflow packed inside one dark rounded frame). Each card is a weekly
 * chore: a big, faint figure laid into a photo, what the job is now, and what it used to take.
 * Vertical scroll drives the reel: the section pins while the cards turn past the centre.
 */
const CARDS = [
  { big: "1 link", title: "A portal for every client", was: "Was: folders, email threads, passwords.", img: "/landing/cloud-sea.webp" },
  { big: "1 tap", title: "Invoice on WhatsApp", was: "Was: make the PDF, add GST, attach, send.", img: "/landing/golden-wing.webp" },
  { big: "4 digits", title: "Approve a client's device", was: "Was: shared logins and reset links.", img: "/landing/cumulus.webp" },
  { big: "1 view", title: "Who paid, who's late", was: "Was: bank alerts matched to a sheet.", img: "/landing/dusk-sea.webp" },
  { big: "1 list", title: "Every lead in one pipeline", was: "Was: enquiries across DMs and email.", img: "/landing/pink-clouds.webp" },
  { big: "GST", title: "Totals worked out for you", was: "Was: a calculator and a second check.", img: "/landing/lilac-sky.webp" },
  { big: "1 yes", title: "Lee drafts. You confirm.", was: "Was: every follow-up typed by hand.", img: "/landing/meadow-clouds.webp" },
];
const N = CARDS.length;
const START = 0.04, END = 0.94; // the part of the pinned scroll that turns the reel

function Card({ c, i, p }: { c: (typeof CARDS)[number]; i: number; p: MotionValue<number> }) {
  const d = useTransform(p, (v) => i - v);
  const x = useTransform(d, (v) => {
    const a = Math.min(Math.abs(v), 4);
    return `${Math.sign(v) * (a <= 1 ? a * 64 : 64 + (a - 1) * 24)}%`;
  });
  const rotateY = useTransform(d, (v) => Math.max(-1, Math.min(1, v)) * -46);
  const scale = useTransform(d, (v) => 1 - Math.min(Math.abs(v), 3) * 0.07);
  const shade = useTransform(d, (v) => Math.min(Math.abs(v), 3) * 0.24);
  const words = useTransform(d, (v) => Math.max(0, 1 - Math.abs(v) * 2.2));
  const zIndex = useTransform(d, (v) => 50 - Math.round(Math.abs(v) * 10));
  return (
    <motion.article style={{ x, rotateY, scale, zIndex }} className="ql-reel-card">
      <img src={c.img} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      <div aria-hidden className="ql-reel-scrim absolute inset-0" />
      {/* The figure is laid into the photo: a faint base, an overlay layer and a soft-light gloss. */}
      <p aria-hidden className="ql-cine absolute inset-x-0 top-[34%] -translate-y-1/2 text-center text-[clamp(62px,8.4vw,124px)] font-semibold leading-none tracking-[-0.06em] text-white">
        <span className="ql-cine-base">{c.big}</span><span className="ql-cine-blend">{c.big}</span><span className="ql-cine-gloss">{c.big}</span>
      </p>
      <motion.div style={{ opacity: words }} className="absolute inset-x-0 bottom-0 p-5 text-center text-white sm:p-6">
        <h3 className="text-[clamp(19px,1.7vw,23px)] font-semibold leading-tight tracking-[-0.025em]"><span className="sr-only">{c.big}: </span>{c.title}</h3>
        <p className="mt-1.5 text-[14px] leading-snug text-white/70">{c.was}</p>
      </motion.div>
      <motion.div aria-hidden style={{ opacity: shade }} className="absolute inset-0 bg-black" />
    </motion.article>
  );
}

export function Hours() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const raw = useTransform(scrollYProgress, [START, END], [0, N - 1], { clamp: true });
  const smooth = useSpring(raw, { stiffness: 180, damping: 30, mass: 0.6 });
  const p = reduce ? raw : smooth;
  const [active, setActive] = useState(0);
  useMotionValueEvent(raw, "change", (v) => setActive(Math.round(v)));

  const go = (i: number) => {
    const el = ref.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const travel = el.offsetHeight - window.innerHeight;
    const k = Math.max(0, Math.min(N - 1, i)) / (N - 1);
    window.scrollTo({ top: top + travel * (START + (END - START) * k), behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <div id="hours" ref={ref} className="ql-wrap scroll-mt-0" style={{ height: `${100 + (N - 1) * 34}svh` }}>
      <div className="sticky top-0 flex h-[100svh] min-h-[660px] flex-col justify-center pb-6 pt-[88px]">
        <SectionHead center eyebrow="Time back" title="The busywork," accent="down to a tap." className="mx-auto" />

        <div className="ql-reel mx-auto mt-8 h-[clamp(380px,44vw,500px)] w-full max-w-[1100px] sm:mt-10" role="group" aria-roledescription="carousel" aria-label="Jobs Quicklee shortens">
          {CARDS.map((c, i) => <Card key={c.title} c={c} i={i} p={p} />)}
        </div>

        <div className="mt-6 flex items-center justify-center gap-3">
          <button type="button" onClick={() => go(active - 1)} disabled={active === 0} aria-label="Previous"
            className="grid h-11 w-11 place-items-center rounded-full bg-[var(--l-paper)] shadow-[0_0_0_1px_var(--l-hair)] transition-opacity disabled:opacity-35"><ChevronLeft className="h-5 w-5" /></button>
          <div className="flex h-11 items-center gap-2 rounded-full bg-[#0d1210] px-4 night:bg-white/[0.08]" role="group" aria-label="Choose a card">
            {CARDS.map((c, i) => (
              <button key={c.title} type="button" aria-label={c.title} aria-current={i === active} onClick={() => go(i)}
                className={`h-2 rounded-full transition-all duration-500 ${i === active ? "w-6 bg-white" : "w-2 bg-white/35 hover:bg-white/60"}`} />
            ))}
          </div>
          <button type="button" onClick={() => go(active + 1)} disabled={active === N - 1} aria-label="Next"
            className="grid h-11 w-11 place-items-center rounded-full bg-[var(--l-paper)] shadow-[0_0_0_1px_var(--l-hair)] transition-opacity disabled:opacity-35"><ChevronRight className="h-5 w-5" /></button>
        </div>
      </div>
    </div>
  );
}
