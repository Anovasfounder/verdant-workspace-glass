"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import { Moon, Play, Sun } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CloudShader } from "@/components/ui/cloud-shader";
import { Brand, CtaButton, EASE } from "./kit";
import { toggleNight, useNight } from "./theme";

const LINKS = [["Product", "/landing#product"], ["Watch it work", "/landing#watch"], ["Lee", "/landing#lee"], ["Pricing", "/landing#pricing"]] as const;

/** Moon in the light, sun in the dark; the new theme grows out of the button. */
function ThemeButton() {
  const night = useNight();
  const icon = "col-start-1 row-start-1 h-[18px] w-[18px] transition-[rotate,scale,opacity] duration-500";
  return (
    <button type="button" aria-pressed={night} aria-label="Dark theme" title={night ? "Switch to light" : "Switch to dark"}
      onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); toggleNight({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); }}
      className="mr-1 grid h-10 w-10 shrink-0 place-items-center rounded-full text-[var(--l-ink)] transition-colors hover:bg-black/[0.05] night:hover:bg-white/[0.08]">
      <Moon aria-hidden className={`${icon} night:-rotate-90 night:scale-0 night:opacity-0`} />
      <Sun aria-hidden className={`${icon} rotate-90 scale-0 opacity-0 night:rotate-0 night:scale-100 night:opacity-100`} />
    </button>
  );
}

/**
 * Floating glass pill with grain. Links fold away on phones; the button stays.
 * On load it sits well inside the hero frame, clear of its rounded top edge; once
 * the page scrolls it eases up closer to the top of the window.
 */
export function Nav() {
  const { scrollY } = useScroll();
  const top = useTransform(scrollY, [0, 140], [32, 12]);
  return (
    <motion.header initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE, delay: 0.85 }}
      style={{ top }} className="fixed inset-x-0 z-50 px-3">
      <nav aria-label="Main" className="ql-glass ql-grain mx-auto flex h-[60px] max-w-[1100px] items-center gap-1 rounded-full px-2">
        <Link href="/landing" aria-label="Quicklee home" className="ql-brand mr-auto"><Brand size={28} /></Link>
        <ul className="hidden items-center md:flex">
          {LINKS.map(([label, href]) => (
            <li key={href}><a href={href} className="flex h-10 items-center rounded-full px-3.5 text-[14px] font-medium text-[var(--l-mute)] transition-colors hover:bg-black/[0.04] hover:text-[var(--l-ink)] night:hover:bg-white/[0.06]">{label}</a></li>
          ))}
        </ul>
        <Link href="/login" className="hidden h-10 items-center rounded-full px-3.5 text-[14px] font-medium transition-colors hover:bg-black/[0.04] night:hover:bg-white/[0.06] sm:flex">Sign in</Link>
        <ThemeButton />
        <CtaButton small>Start free</CtaButton>
      </nav>
    </motion.header>
  );
}

/**
 * Soft white clouds (a live WebGL shader) in a rounded frame, one line of headline, one line under it, two buttons.
 * Sticky: put it in a wrapper with the next sheet, which slides over it while it eases back.
 */
export function Hero() {
  const night = useNight();
  const [vh, setVh] = useState(900);
  useEffect(() => { const f = () => setVh(window.innerHeight); f(); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  const { scrollY } = useScroll();
  const scale = useTransform(scrollY, [0, vh], [1, 0.94]);
  const lift = useTransform(scrollY, [0, vh], [0, -60]);
  const fade = useTransform(scrollY, [0, vh * 0.6], [1, 0]);

  return (
    <motion.section style={{ scale }} className="sticky top-0 z-0 h-[100svh] min-h-[620px] origin-top p-2.5 sm:p-3">
      <div className="relative h-full overflow-hidden rounded-[30px] bg-[#dfe8f1] night:bg-[#0f1722] sm:rounded-[40px]">
        <CloudShader className="!absolute inset-0 !min-h-0" speed={0.8} cloudColor={night ? "#33425a" : "#fdfcfa"} skyTopColor={night ? "#05080f" : "#a7c0d8"} skyBottomColor={night ? "#162231" : "#e6edf4"} />
        <div className="ql-haze absolute inset-0" />

        <motion.div style={{ y: lift, opacity: fade }} className="relative flex h-full flex-col items-center justify-center px-6 pb-[8vh] text-center">
          <motion.h1 initial={{ opacity: 0, y: 18, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 1.1, ease: EASE, delay: 1 }}
            className="ql-display max-w-[14ch]">
            Run every client. <span className="ql-accent !text-[#7d8b97] night:!text-[#8395a6]">Get paid in full.</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 1.25 }}
            className="ql-lead mt-6 max-w-[34ch] !text-[#4d5a64] night:!text-[#b4c0ca]">
            From the first hello to the final payment, in one calm workspace.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 1.4 }}
            className="mt-9 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
            <CtaButton className="w-full max-w-[280px] sm:w-auto">Start free</CtaButton>
            <a href="#watch" className="ql-ghost ql-ghost-light ql-grain w-full max-w-[280px] sm:w-auto">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-[var(--l-ink)] text-white night:text-[#0a0d0c]"><Play className="ml-[1px] h-2.5 w-2.5 fill-current" /></span>
              Watch it work
            </a>
          </motion.div>
        </motion.div>
      </div>
    </motion.section>
  );
}
