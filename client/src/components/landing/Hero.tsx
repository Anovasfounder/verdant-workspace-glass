"use client";

import { motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue } from "framer-motion";
import { useReducedMotion } from "@/lib/motion-pref";
import { Moon, Sun } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Lee, type LeeMood } from "@/components/brand/Brand";
import { PeelFilm } from "../portal/PeelFilm";
import { Brand, CtaButton, EASE } from "./kit";
import { toggleNight, useNight } from "./theme";

const LINKS = [["Product", "/#anywhere"], ["Watch it work", "/#watch"], ["Lee", "/#lee"], ["Pricing", "/pricing"]] as const;

/** Moon in the light, sun in the dark; the new theme grows out of the button. */
function ThemeButton() {
  const night = useNight();
  const icon = "col-start-1 row-start-1 h-[18px] w-[18px] transition-[rotate,scale,opacity] duration-500";
  return (
    <button type="button" aria-pressed={night} aria-label="Dark theme" title={night ? "Switch to light" : "Switch to dark"}
      onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); toggleNight({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); }}
      className="ql-nl mr-1 grid h-10 w-10 shrink-0 place-items-center rounded-full text-[var(--l-ink)] transition-colors hover:bg-black/[0.05] night:hover:bg-white/[0.08]">
      <Moon aria-hidden className={`${icon} night:-rotate-90 night:scale-0 night:opacity-0`} />
      <Sun aria-hidden className={`${icon} rotate-90 scale-0 opacity-0 night:rotate-0 night:scale-100 night:opacity-100`} />
    </button>
  );
}

/**
 * Floating glass pill with grain. Links fold away on phones; the button stays.
 * It has its own strip at the top of the page: the hero starts below it (Hero's top padding), so it never
 * sits on the art. One look everywhere (smoked at night); nothing changes while scrolling.
 * Nothing inside it loops either (Lee is still here): a repaint under backdrop-filter is what makes glass flicker.
 */
export function Nav() {
  return (
    <motion.header initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.1 }}
      className="fixed inset-x-0 top-2.5 z-50 px-3 sm:top-3.5">
      {/* Two concentric rims, like the dashboard's side menu: the dock's glass outside, a hairline pill inside. */}
      <nav aria-label="Main" className="ql-nav-shell mx-auto max-w-[980px]">
       <div className="ql-nav-core flex h-[46px] items-center gap-0.5 px-1">
        <Link href="/" aria-label="Quicklee home" className="ql-brand mr-auto"><Brand size={23} tone="light" still /></Link>
        <ul className="hidden items-center md:flex">
          {LINKS.map(([label, href]) => (
            <li key={href}><a href={href} className="ql-nl flex h-9 items-center rounded-full px-3 text-[13.5px] font-medium text-[var(--l-mute)] transition-colors hover:bg-black/[0.04] hover:text-[var(--l-ink)] night:hover:bg-white/[0.06]">{label}</a></li>
          ))}
        </ul>
        <Link href="/login" className="ql-nl hidden h-9 items-center rounded-full px-3 text-[13.5px] font-medium transition-colors hover:bg-black/[0.04] night:hover:bg-white/[0.06] sm:flex">Sign in</Link>
        <ThemeButton />
        <CtaButton small>Start free</CtaButton>
       </div>
      </nav>
    </motion.header>
  );
}

/*
 * The meadow: a rendered hill (public/landing/meadow, made in Three.js for Quicklee) split into
 * two layers, sky and grass. The headline stands between them, so its last line sinks behind the
 * crest. Pointer and scroll move the layers by different amounts (sky least, grass most), and as
 * the page scrolls the words set behind the hill like a sun. Grain and a soft vignette sit on top.
 * Crest heights below were measured from the grass layer's alpha (percent of the stage height).
 */
const ART = {
  sky: { src: "/landing/meadow/hero-back.webp", set: "/landing/meadow/hero-back-1600.webp 1600w, /landing/meadow/hero-back.webp 2560w", tall: "/landing/meadow/heroP-back.webp" },
  grass: { src: "/landing/meadow/hero-front.webp", set: "/landing/meadow/hero-front-1600.webp 1600w, /landing/meadow/hero-front.webp 2560w", tall: "/landing/meadow/heroP-front.webp" },
};
const TALL = "(max-aspect-ratio: 4/5)";

function Layer({ art, priority = false }: { art: (typeof ART)["sky"]; priority?: boolean }) {
  return (
    <picture>
      <source media={TALL} srcSet={art.tall} />
      <img src={art.src} srcSet={art.set} sizes="100vw" alt="" decoding="async" fetchPriority={priority ? "high" : "auto"} draggable={false} />
    </picture>
  );
}

/** One layer's drift: `kx`/`ky` px per unit of pointer travel, `ks` px per px scrolled. */
function useDepth(sx: MotionValue<number>, sy: MotionValue<number>, scrollY: MotionValue<number>, kx: number, ky: number, ks: number) {
  const x = useTransform(sx, (v) => v * kx);
  const y = useTransform([sy, scrollY], ([v = 0, s = 0]: number[]) => v * ky + s * ks);
  return { x, y };
}

export function Hero() {
  const reduce = useReducedMotion();
  // Lee waves once the scene has settled, then rests on the hill.
  const [mood, setMood] = useState<LeeMood>("idle");
  useEffect(() => {
    const a = window.setTimeout(() => setMood("hello"), 2100);
    const b = window.setTimeout(() => setMood("idle"), 4800);
    return () => { window.clearTimeout(a); window.clearTimeout(b); };
  }, []);

  // Pointer parallax (-0.5…0.5 across the frame), eased.
  const px = useMotionValue(0), py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 50, damping: 18, mass: 0.8 }), sy = useSpring(py, { stiffness: 50, damping: 18, mass: 0.8 });
  const { scrollY: pageY } = useScroll();
  // Scroll only moves the hero while it can be seen: past that the value stops changing, so nothing is restyled per frame.
  const scrollY = useTransform(pageY, (v) => Math.min(v, typeof window === "undefined" ? v : window.innerHeight * 1.4));
  const sky = useDepth(sx, sy, scrollY, -8, -5, 0.1), words = useDepth(sx, sy, scrollY, -16, -9, 0.42), grass = useDepth(sx, sy, scrollY, -30, -12, 0);
  const fade = useTransform(scrollY, [0, 320], [1, 0]);
  // Once the page has slid over the pinned hero, stop drawing it (its layers, grain and blur cost frames).
  const [covered, setCovered] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => setCovered(y > window.innerHeight * 1.35));
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduce || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5); py.set((e.clientY - r.top) / r.height - 0.5);
  };
  const still = reduce ? { x: 0, y: 0 } : null;

  return (
    <section aria-labelledby="hero-title" className={`sticky top-0 z-0 h-[100svh] min-h-[600px] p-2.5 pt-[72px] sm:p-3 sm:pt-[80px] ${covered ? "invisible ql-off" : ""}`}>
      <div className="ql-hero ql-meadow relative h-full overflow-hidden rounded-[30px] sm:rounded-[40px]" onPointerMove={move} onPointerLeave={() => { px.set(0); py.set(0); }}>
        <div className="ql-meadow-stage">
          <motion.div aria-hidden style={still ?? sky} className="ql-layer ql-layer-sky"><Layer art={ART.sky} priority /></motion.div>
          <motion.h1 id="hero-title" style={still ?? words} className="ql-meadow-title">
            <span className="ql-meadow-l1">Run every client.</span>
            <span className="ql-meadow-l2"><span className="sky-type">Get paid <br className="ql-meadow-br" />in full.</span></span>
          </motion.h1>
          <motion.div aria-hidden style={still ?? grass} className="ql-layer ql-layer-grass">
            <Layer art={ART.grass} priority />
            <div className="ql-meadow-lee"><Lee mood={mood} size="100%" /></div>
          </motion.div>
        </div>
        <div aria-hidden className="ql-meadow-light" />
        <div aria-hidden className="ql-meadow-grain" />
        <div aria-hidden className="ql-meadow-shade" />

        <motion.div style={{ opacity: reduce ? 1 : fade }} className="ql-meadow-cta">
          <div className="ql-meadow-bar">
            <p className="ql-meadow-lead">Leads, projects, a client portal, GST documents and payments. One workspace.</p>
            <div className="grid w-full shrink-0 grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
              <div className="relative mr-4 rounded-full">
                <CtaButton className="w-full justify-between">Start free</CtaButton>
                <PeelFilm />
              </div>
              <a href="/pricing" className="ql-ghost ql-ghost-dark ql-grain">See pricing</a>
            </div>
          </div>
          <p className="mt-3 text-center text-[13px] font-medium text-white/80 [text-shadow:0_1px_10px_rgb(0_40_20/0.35)]">Free for your first 3 clients · No card needed</p>
        </motion.div>
      </div>
    </section>
  );
}
