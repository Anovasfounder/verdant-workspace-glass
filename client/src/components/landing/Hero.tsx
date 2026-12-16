"use client";

import { motion, useMotionValueEvent, useScroll, useTransform } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Lee, type LeeMood } from "@/components/brand/Brand";
import { Brand, CtaButton, EASE } from "./kit";
import { toggleNight, useNight } from "./theme";

const LINKS = [["Product", "/landing#tabs"], ["Watch it work", "/landing#watch"], ["Lee", "/landing#lee"], ["Pricing", "/landing#pricing"]] as const;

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
 * Over the dark hero (`overHero`) the glass turns smoky so it doesn't read as a white bar on black.
 */
export function Nav({ overHero = false }: { overHero?: boolean }) {
  const { scrollY } = useScroll();
  const top = useTransform(scrollY, [0, 140], [32, 12]);
  const [dark, setDark] = useState(overHero);
  const check = (y: number) => setDark(overHero && y < window.innerHeight - 90);
  useEffect(() => { check(window.scrollY); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useMotionValueEvent(scrollY, "change", check);

  return (
    <motion.header initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE, delay: overHero ? 1.2 : 0.2 }}
      style={{ top }} className="fixed inset-x-0 z-50 px-3">
      {/* Two concentric rims, like the dashboard's side menu: the dock's glass outside, a hairline pill inside. */}
      <nav aria-label="Main" className={`ql-nav-shell mx-auto max-w-[1100px] ${dark ? "ql-nav-dark" : ""}`}>
       <div className="ql-nav-core flex h-[56px] items-center gap-1 px-1.5">
        <Link href="/landing" aria-label="Quicklee home" className="ql-brand mr-auto"><Brand size={28} tone={dark ? "dark" : "light"} /></Link>
        <ul className="hidden items-center md:flex">
          {LINKS.map(([label, href]) => (
            <li key={href}><a href={href} className="ql-nl flex h-10 items-center rounded-full px-3.5 text-[14px] font-medium text-[var(--l-mute)] transition-colors hover:bg-black/[0.04] hover:text-[var(--l-ink)] night:hover:bg-white/[0.06]">{label}</a></li>
          ))}
        </ul>
        <Link href="/login" className="ql-nl hidden h-10 items-center rounded-full px-3.5 text-[14px] font-medium transition-colors hover:bg-black/[0.04] night:hover:bg-white/[0.06] sm:flex">Sign in</Link>
        <ThemeButton />
        <CtaButton small>Start free</CtaButton>
       </div>
      </nav>
    </motion.header>
  );
}

/*
 * The beam: one tapering shape (drawn on a 1440 × 900 box) whose point is Lee. It is filled with
 * soft colour fields (cheap radial gradients, no blur filters), cut out by a feathered SVG mask,
 * edged with a thin light rim and covered in grain. On tall screens the whole box turns 90°, so
 * the beam pours down into Lee instead of across.
 */
const BEAM = "M-60 40C240 50 430 120 560 200C700 290 790 345 930 380C1030 395 1110 399 1172 400C1110 401 1030 410 930 430C790 465 700 520 600 600C470 670 250 705 -60 705Z";
const MASK = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1440 900' preserveAspectRatio='none'><filter id='f' x='-5%' y='-5%' width='110%' height='110%'><feGaussianBlur stdDeviation='2.5'/></filter><path d='${BEAM}' fill='#fff' filter='url(#f)'/></svg>`,
)}")`;

function Beam() {
  return (
    <>
      <div className="ql-beam" style={{ maskImage: MASK, WebkitMaskImage: MASK }}>
        <i className="ql-beam-a" />
        <i className="ql-beam-b" />
        <i className="ql-beam-n" />
        <i className="ql-beam-w" />
      </div>
      <svg className="ql-beam-rim" viewBox="0 0 1440 900" preserveAspectRatio="none">
        <defs>
          <linearGradient id="ql-rim" x1="0" x2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.55" stopColor="#fff" stopOpacity="0.22" />
            <stop offset="0.86" stopColor="#fff" stopOpacity="0.75" />
            <stop offset="1" stopColor="#fff" stopOpacity="1" />
          </linearGradient>
        </defs>
        <path d={BEAM} fill="none" stroke="#5ee8ff" strokeOpacity="0.35" strokeWidth="1" vectorEffect="non-scaling-stroke" transform="translate(0 -2.5)" />
        <path d={BEAM} fill="none" stroke="#ff6a3d" strokeOpacity="0.3" strokeWidth="1" vectorEffect="non-scaling-stroke" transform="translate(0 2.5)" />
        <path d={BEAM} fill="none" stroke="url(#ql-rim)" strokeWidth="1.25" vectorEffect="non-scaling-stroke" />
      </svg>
    </>
  );
}

/**
 * Black frame, the beam pouring out of Lee and waving gently in place (CSS only; nothing follows
 * the scroll, so the page stays light). The headline sits inside the beam's wide end; the buttons
 * sit below it on the black, on the same left edge. Sticky: the next sheet slides over it.
 */
export function Hero() {
  // Lee waves once the beam has reached full length, then settles.
  const [mood, setMood] = useState<LeeMood>("idle");
  useEffect(() => {
    const a = window.setTimeout(() => setMood("hello"), 1900);
    const b = window.setTimeout(() => setMood("idle"), 4600);
    return () => { window.clearTimeout(a); window.clearTimeout(b); };
  }, []);

  return (
    <section aria-labelledby="hero-title" className="sticky top-0 z-0 h-[100svh] min-h-[640px] p-2.5 sm:p-3">
      <div className="ql-hero relative h-full overflow-hidden rounded-[30px] sm:rounded-[40px]">
        <div aria-hidden className="ql-beam-frame">
          <div className="ql-beam-wave">
            <div className="ql-beam-in"><Beam /></div>
          </div>
        </div>
        <div aria-hidden className="ql-hero-grain absolute inset-0" />
        <div aria-hidden className="ql-hero-shade absolute inset-0" />
        <div className="ql-hero-lee"><Lee mood={mood} size={56} label="Lee, the Quicklee squirrel" /></div>

        <div className="ql-hero-copy">
          <motion.h1 id="hero-title" initial={{ opacity: 0, y: 14, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 1.1, ease: EASE, delay: 0.9 }}
            className="text-[clamp(34px,4.3vw,66px)] font-semibold leading-[1] tracking-[-0.045em] text-white [text-shadow:0_2px_30px_rgb(0_0_0/0.22)] [text-wrap:balance]">
            Run every client. <span className="text-white/70">Get paid in full.</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 1.1 }}
            className="mt-4 max-w-[34ch] text-[clamp(15px,1.15vw,18px)] leading-[1.5] text-white/85">
            Leads, projects, a client portal, GST documents and payments. One workspace.
          </motion.p>
        </div>

        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 1.3 }} className="ql-hero-cta">
          <div className="flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row">
            <CtaButton className="w-full max-w-[280px] justify-between sm:w-auto">Start free</CtaButton>
            <a href="#pricing" className="ql-ghost ql-ghost-dark ql-grain w-full max-w-[280px] sm:w-auto">See pricing</a>
          </div>
          <p className="mt-4 text-[13px] font-medium text-white/55">Free for your first 3 clients · No card needed</p>
        </motion.div>
      </div>
    </section>
  );
}
