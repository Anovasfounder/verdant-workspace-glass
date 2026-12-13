"use client";

import { motion, useInView, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { EASE, SectionHead } from "./kit";

const CARDS = [
  { who: "Freelancers", title: "Solo, but looks like a studio.", line: "Quotes, a client portal and payments that make you look ten people big.", img: "/landing/golden-wing.webp" },
  { who: "Studios", title: "One team. One inbox.", line: "Roles, access and a shared pipeline. See the workspace as any teammate.", img: "/landing/meadow-clouds.webp" },
  { who: "Your clients", title: "Clients love it too.", line: "One link to follow progress, approve files and pay. Nothing to install.", img: "/landing/cumulus.webp" },
];

/** Three cards on a turntable: the front one is sharp and readable, the side ones turn away. */
export function Audience() {
  const [active, setActive] = useState(0);
  const [hold, setHold] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-20% 0px" });
  const reduce = useReducedMotion();

  useEffect(() => {
    if (hold || !inView || reduce) return;
    const id = window.setInterval(() => setActive((a) => (a + 1) % CARDS.length), 4200);
    return () => window.clearInterval(id);
  }, [hold, inView, reduce]);

  return (
    <div id="who" className="ql-wrap ql-pad scroll-mt-10">
      <SectionHead center eyebrow="Who it's for" title="Built for" accent="how you work." className="mx-auto" />

      <div ref={ref} className="ql-flow relative mx-auto mt-12 h-[clamp(420px,46vw,540px)] max-w-[1040px]" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
        {CARDS.map((c, i) => {
          const pos = ((i - active + CARDS.length + 1) % CARDS.length) - 1; // -1 left, 0 front, 1 right
          const front = pos === 0;
          return (
            <motion.button key={c.who} type="button" onClick={() => setActive(i)} aria-label={`${c.who}: ${c.title}`} aria-pressed={front}
              animate={{ x: `${pos * 72}%`, rotateY: pos * -24, scale: front ? 1 : 0.8, opacity: front ? 1 : 0.85, zIndex: front ? 3 : 1 }}
              transition={{ duration: 0.9, ease: EASE }}
              className="absolute left-1/2 top-0 -ml-[min(41vw,190px)] h-full w-[min(82vw,380px)] overflow-hidden rounded-[36px] text-left shadow-[0_40px_80px_-40px_rgb(13_18_16/0.55)] sm:rounded-[48px]">
              <img src={c.img} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
              <div aria-hidden className="absolute inset-0 bg-[radial-gradient(120%_70%_at_50%_100%,rgb(0_0_0/0.32),transparent_70%)]" />
              <div aria-hidden className="ql-sheen absolute inset-0" />
              <motion.div animate={{ opacity: front ? 1 : 0 }} transition={{ duration: 0.7, ease: EASE, delay: front ? 0.25 : 0 }}
                className="relative flex h-full flex-col justify-between p-7 text-white sm:p-8">
                <span className="text-[13px] font-semibold uppercase tracking-[0.14em] text-white/70">{c.who}</span>
                <div>
                  {/* Laid into the photo: a faint base, an overlay layer and a soft-light gloss (the parent only fades, so the blends reach the image). */}
                  <h3 className="ql-cine text-[clamp(38px,4.4vw,54px)] font-semibold leading-[0.95] tracking-[-0.05em]">
                    <span aria-hidden className="ql-cine-base">{c.title}</span>
                    <span aria-hidden className="ql-cine-blend">{c.title}</span>
                    <span className="ql-cine-gloss">{c.title}</span>
                  </h3>
                  <p className="mt-4 max-w-[30ch] text-[14px] leading-snug text-white/70">{c.line}</p>
                </div>
              </motion.div>
            </motion.button>
          );
        })}
      </div>

      <div className="mt-10 flex justify-center">
        <div className="flex h-9 items-center gap-2 rounded-full bg-[#0d1210] px-3.5" role="group" aria-label="Choose a card">
          {CARDS.map((c, i) => (
            <button key={c.who} type="button" aria-label={c.who} aria-current={i === active} onClick={() => setActive(i)}
              className={`h-2 rounded-full transition-all duration-500 ${i === active ? "w-6 bg-white" : "w-2 bg-white/35 hover:bg-white/60"}`} />
          ))}
        </div>
      </div>
    </div>
  );
}
