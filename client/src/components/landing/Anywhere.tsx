"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import { useReducedMotion } from "@/lib/motion-pref";
import { useRef } from "react";
import { EASE, SectionHead } from "./kit";

/*
 * "Less desk. More grass." (reference: the Touch Grass poster). Four rendered scenes (made in
 * Three.js for Quicklee, public/landing/meadow) with a cinematic caption each: where you can be
 * while Quicklee covers the desk work. The words are product facts, not promises.
 */
const CARDS = [
  { img: "card-keyboard", title: "Touch grass.", line: "Quicklee runs in your phone's browser. The desk is optional.", wide: true, pos: "50% 45%" },
  { img: "card-door", title: "A door of their own.", line: "Each client opens one private link to their files, documents and messages. No account to make.", wide: false, pos: "50% 30%" },
  { img: "card-glass", title: "Allow it from anywhere.", line: "A client's new device asks to join. Match the four digits and allow it, wherever you are.", wide: false, pos: "50% 40%" },
  { img: "card-plane", title: "Sent from the field.", line: "Proposals and invoices fill in from your clients and projects. Check them, then send.", wide: true, pos: "50% 46%" },
] as const;

function Card({ c, i }: { c: (typeof CARDS)[number]; i: number }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], reduce ? ["0%", "0%"] : ["-5%", "5%"]);
  const src = `/landing/meadow/${c.img}`;
  return (
    <motion.article ref={ref} className={`ql-grass-card ${c.wide ? "ql-grass-wide" : "ql-grass-narrow"}`}
      initial={reduce ? false : { clipPath: "inset(10% 7% 10% 7% round 36px)", opacity: 0.4 }}
      whileInView={{ clipPath: "inset(0% 0% 0% 0% round 36px)", opacity: 1 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }} transition={{ duration: 1.3, ease: EASE, delay: (i % 2) * 0.12 }}>
      <motion.img src={`${src}.webp`} srcSet={`${src}-800.webp 800w, ${src}.webp 1200w`} sizes="(max-width: 860px) 100vw, 60vw"
        alt="" loading="lazy" decoding="async" style={{ y, objectPosition: c.pos }} className="ql-grass-img" />
      <div aria-hidden className="ql-grass-scrim" />
      <div aria-hidden className="ql-grass-grain" />
      <span aria-hidden className="ql-grass-no">{String(i + 1).padStart(2, "0")}</span>
      <div className="ql-grass-cap">
        <h3 className="ql-grass-title"><span className="sky-type">{c.title}</span></h3>
        <p className="ql-grass-line">{c.line}</p>
      </div>
    </motion.article>
  );
}

export function Anywhere() {
  return (
    <div id="anywhere" className="ql-wrap ql-pad scroll-mt-16">
      <SectionHead eyebrow="Anywhere" title="Less desk." accent="More grass."
        lead="Clients find what they need in their own portal, and documents fill in from your records. What you get back is time away from the screen." />
      <div className="ql-grass-grid mt-10 sm:mt-14">
        {CARDS.map((c, i) => <Card key={c.img} c={c} i={i} />)}
      </div>
    </div>
  );
}
