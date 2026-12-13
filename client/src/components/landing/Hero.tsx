"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, ArrowUp, FileText, FolderKanban, Inbox, Link2, Play, Wallet } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Lee, Lockup } from "@/components/brand/Brand";
import { CtaButton, EASE } from "./kit";

const LINKS = [["Product", "#product"], ["Watch it work", "#watch"], ["Lee", "#lee"], ["Pricing", "#pricing"]] as const;

/** Floating glass pill with grain. Links fold away on phones; the button stays. */
export function Nav() {
  return (
    <motion.header initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 0.9 }}
      className="fixed inset-x-0 top-3 z-50 px-3 sm:top-4">
      <nav aria-label="Main" className="ql-glass ql-grain mx-auto flex h-[60px] max-w-[1120px] items-center gap-2 rounded-full pl-5 pr-2">
        <Link href="/landing" aria-label="Quicklee home" className="mr-auto flex items-center"><Lockup height={30} still flat tone="light" /></Link>
        <ul className="hidden items-center gap-1 md:flex">
          {LINKS.map(([label, href]) => (
            <li key={href}><a href={href} className="flex h-10 items-center rounded-full px-4 text-[15px] font-medium text-[var(--l-mute)] transition-colors hover:bg-black/[0.04] hover:text-[var(--l-ink)]">{label}</a></li>
          ))}
        </ul>
        <Link href="/login" className="hidden h-10 items-center rounded-full px-4 text-[15px] font-medium sm:flex">Sign in</Link>
        <CtaButton small>Start free</CtaButton>
      </nav>
    </motion.header>
  );
}

const PROMPTS = [
  "Nudge Asha Foods about the unpaid invoice",
  "Book a call with Kavya Studio next Tuesday at 4",
  "Draft a quote for a five-page website",
  "Who still owes me money this month?",
];

/** Types each prompt, holds it, erases it, moves on. */
function useTyped(lines: string[], run: boolean) {
  const [text, setText] = useState(lines[0]!);
  useEffect(() => {
    if (!run) return;
    let line = 0, i = 0, dir = 1, wait = 0;
    const id = window.setInterval(() => {
      if (wait > 0) { wait--; return; }
      const full = lines[line]!;
      i += dir;
      if (i >= full.length) { dir = -1; wait = 40; }
      else if (i <= 0) { dir = 1; line = (line + 1) % lines.length; wait = 6; }
      setText(lines[line]!.slice(0, Math.max(0, i)));
    }, 42);
    setText("");
    return () => window.clearInterval(id);
  }, [lines, run]);
  return text;
}

const CHIPS = [["Leads", Inbox], ["Projects", FolderKanban], ["Documents", FileText], ["Money", Wallet], ["Portal", Link2]] as const;

/**
 * A cinematic sky in a rounded frame. Sticky: put it in a wrapper with the next sheet, which
 * slides over it while the hero eases back and dims.
 */
export function Hero() {
  const reduce = useReducedMotion();
  const [vh, setVh] = useState(900);
  useEffect(() => { const f = () => setVh(window.innerHeight); f(); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  const { scrollY } = useScroll();
  const scale = useTransform(scrollY, [0, vh], [1, 0.92]);
  const dim = useTransform(scrollY, [0, vh], [0, 0.55]);
  const lift = useTransform(scrollY, [0, vh], [0, -80]);
  const typed = useTyped(PROMPTS, !reduce);
  const words = ["Run", "every", "client."];

  return (
    <motion.section style={{ scale }} className="sticky top-0 z-0 h-[100svh] min-h-[700px] origin-top p-2.5 sm:p-3">
        <div className="relative h-full overflow-hidden rounded-[32px] bg-[#1d2433] sm:rounded-[44px]">
          <img src="/landing/hero.webp" alt="" fetchPriority="high" decoding="async" className="ql-hero-img absolute inset-0 h-full w-full object-cover" />
          <div className="ql-scrim absolute inset-0" />
          <motion.div aria-hidden style={{ opacity: dim }} className="absolute inset-0 bg-black" />

          <motion.div style={{ y: lift }} className="relative flex h-full flex-col items-center px-5 pb-6 pt-32 text-center text-white sm:pb-8 sm:pt-40">
            <motion.a href="#lee" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 1 }}
              className="ql-glass-clear ql-grain group flex h-9 max-w-full items-center gap-2.5 rounded-full pl-1.5 pr-4 text-[13px] font-medium sm:text-sm">
              <span className="ql-tag !h-6">New</span>
              <span className="truncate">Lee now does the busywork, after you say yes</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
            </motion.a>

            <h1 className="ql-display mt-7 max-w-[13ch] [text-shadow:0_2px_30px_rgb(0_0_0/0.18)]">
              <span className="block">
                {words.map((w, i) => (
                  <motion.span key={w} className="inline-block" initial={{ opacity: 0, y: "0.5em", filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    transition={{ duration: 1.1, ease: EASE, delay: 1.05 + i * 0.08 }}>{w}&nbsp;</motion.span>
                ))}
              </span>
              <motion.span className="block" initial={{ opacity: 0, y: "0.5em", filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ duration: 1.1, ease: EASE, delay: 1.35 }}>
                Get paid <span className="ql-serif">in full.</span>
              </motion.span>
            </h1>

            <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 1.55 }}
              className="mt-6 max-w-[40ch] text-[17px] font-medium leading-[1.45] text-white/95 [text-shadow:0_1px_18px_rgb(0_0_0/0.4)] sm:text-xl">
              Leads, projects, client portal, documents and payments. One calm workspace for freelancers and studios.
            </motion.p>

            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 1.7 }}
              className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <CtaButton>Start free</CtaButton>
              <a href="#watch" className="ql-glass-clear ql-grain ql-ghost">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-white/90 text-[var(--l-ink)]"><Play className="ml-0.5 h-3 w-3 fill-current" /></span>
                Watch it work
              </a>
            </motion.div>

            {/* Ask Lee: a glass prompt that types real things you can ask. */}
            <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.1, ease: EASE, delay: 1.9 }}
              className="ql-glass-dark ql-grain mt-auto w-full max-w-[720px] rounded-[30px] p-2 text-left">
              <div className="flex items-start gap-3 px-4 pb-6 pt-4">
                <Lee mood="idle" size={26} still flat className="mt-0.5" />
                <p className="min-h-[2.9em] flex-1 text-[17px] leading-[1.45] text-white/90 sm:text-lg" aria-label={`Ask Lee, for example: ${PROMPTS[0]}`}>
                  <span aria-hidden>{typed}<span className="ql-caret" /></span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex min-w-0 flex-1 gap-1.5 overflow-hidden [mask-image:linear-gradient(90deg,#000_85%,transparent)]">
                  {CHIPS.map(([label, Icon]) => (
                    <span key={label} className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-3 text-[13px] font-medium text-white/85 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)]">
                      <Icon className="h-3.5 w-3.5" />{label}
                    </span>
                  ))}
                </div>
                <a href="#lee" aria-label="Meet Lee" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-[var(--l-ink)] shadow-[0_6px_16px_-6px_rgb(0_0_0/0.5)] transition-transform active:scale-95">
                  <ArrowUp className="h-[18px] w-[18px]" />
                </a>
              </div>
            </motion.div>
          </motion.div>
        </div>
    </motion.section>
  );
}
