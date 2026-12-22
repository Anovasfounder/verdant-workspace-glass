"use client";

import { motion, useInView } from "framer-motion";
import { useReducedMotion } from "@/lib/motion-pref";
import { ArrowRight, Check, Maximize2, SquarePen } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Lee, type LeeMood } from "@/components/brand/Brand";
import { GlossIcon } from "@/components/brand/GlossIcon";
import { leeVerbs } from "@/data/assistant";
import { Reveal, SectionHead } from "./kit";

/*
 * Lee, as he is in the app. The panel below is drawn with the dashboard's own classes
 * (pop-glass, capsule, ink-ball, gloss-btn, capsule-done, form-field, type roles) inside a
 * .dark wrapper, so it matches AssistantPanel in dark mode: Lee in the header,
 * your message as an ink pill, Lee's answer on a timeline down to the action card, Send /
 * Cancel, and the capsule composer. It plays one request on a loop while in view.
 */

/*
 * The scan (reference: a scan line that resolves blurred rows into checked pills). What Lee reads is
 * what you can already see: clients, money, meetings and leads. Rows drift right; left of Lee's line
 * they are raw, right of it they come out resolved. Two copies share one animation, each clipped to
 * its half, so only transforms move.
 */
const ROWS = [
  ["Asha Foods · ₹56,640 due", "Website v2 · approved", "Kavya Studio · call Thu"],
  ["Mehta Interiors · new lead", "INV-0142 · sent", "Brand refresh · 2 revisions left"],
  ["Nudge Asha Foods", "Book Kavya for Thursday", "Draft a quote for Mehta"],
  ["3 unread from clients", "₹18,000 late · 6 days", "Logo files · shared"],
];

function ScanRows({ raw }: { raw?: boolean }) {
  return (
    <div className={`absolute inset-0 flex flex-col justify-center gap-3 ${raw ? "ql-scan-raw" : "ql-scan-clear"}`} aria-hidden={raw}>
      {ROWS.map((row, r) => (
        <div key={r} className="ql-scan-row" style={{ animationDuration: `${30 + r * 6}s`, animationDelay: `${-r * 7}s` }}>
          {[...row, ...row, ...row, ...row].map((item, i) => (
            <span key={i} className="ql-scan-pill">
              <span className="ql-scan-txt">{item}</span>
              <Check className="ql-scan-ok h-3.5 w-3.5" strokeWidth={2.6} />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

function Scan() {
  return (
    <div className="ql-scan">
      <ScanRows raw />
      <ScanRows />
      <div aria-hidden className="ql-scan-haze absolute inset-0" />
      <span aria-hidden className="absolute bottom-[54px] left-1/2 top-[52px] w-px -translate-x-1/2 bg-[#6d5dfc]" />
      <span className="absolute left-1/2 top-4 z-[3] flex h-8 -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-[10px] bg-[#111312] px-3 text-[13px] font-medium text-white shadow-[0_8px_18px_-8px_rgb(0_0_0/0.5)]">
        <span className="ql-spin" aria-hidden />Lee is reading
      </span>
      <span className="absolute bottom-3 left-1/2 z-[3] -translate-x-1/2"><Lee mood="searching" size={34} flat still /></span>
    </div>
  );
}

const PROMPTS = ["Who owes me money?", "Nudge Asha Foods", "Plan my day"];
const DRAFT = "Hi Asha, a gentle reminder that invoice INV-0142 for ₹56,640 is due. Happy to help if anything's unclear. Thanks!";
// empty → tap a prompt → working → answer with the card → Send → done → loop
const BEATS = [1600, 2200, 3900, 7000, 12000];
const spring = { type: "spring", stiffness: 420, damping: 34 } as const;
const rise = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: spring };

function Panel({ beat, workMs }: { beat: number; workMs: number }) {
  const working = beat === 2;
  const headMood: LeeMood = working ? "dash" : "idle";
  const answerMood: LeeMood = beat >= 4 ? "celebrate" : working ? "dash" : "done";
  const verb = leeVerbs[Math.floor(workMs / 900) % leeVerbs.length];
  return (
    <div className="pop-glass flex h-[600px] flex-col overflow-hidden rounded-[30px] text-left text-foreground">
      <div className="flex items-center gap-2 border-b border-[var(--hairline)] px-3 py-3">
        {beat >= 1 && <span className="grid h-10 w-10 shrink-0 place-items-center"><Lee mood={headMood} size={30} still={!working} /></span>}
        <span className="type-callout px-2 font-semibold">Lee</span>
        <span className="flex-1" />
        <span className="grid h-10 w-10 place-items-center rounded-full text-muted-foreground"><SquarePen className="h-[18px] w-[18px]" /></span>
        <span className="grid h-10 w-10 place-items-center rounded-full text-muted-foreground"><Maximize2 className="h-[18px] w-[18px]" /></span>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden px-4 py-4">
        {beat === 0 ? (
          <motion.div key="empty" {...rise} className="flex h-full flex-col items-center justify-center gap-4 px-2 text-center">
            <Lee mood="hello" size={76} label="Lee waves hello" />
            <div><p className="type-headline">Good morning, Riya</p><p className="type-footnote mt-1 text-muted-foreground">I dig through your invoices, clients and projects so you don't have to.</p></div>
            <div className="flex flex-wrap justify-center gap-2">
              {PROMPTS.map((p) => <span key={p} className={`gloss-btn type-footnote rounded-full px-3 py-1.5 font-medium transition-transform ${p === "Nudge Asha Foods" ? "scale-[0.97]" : ""}`}>{p}</span>)}
            </div>
          </motion.div>
        ) : (
          <div className="flex flex-col gap-5">
            <motion.div {...rise} className="type-subhead ml-auto max-w-[85%] rounded-[20px] bg-ink px-4 py-2.5 text-ink-foreground">
              Nudge <span className="underline decoration-[oklch(0.78_0.16_140)] decoration-2 underline-offset-[5px]">Asha Foods</span> about the unpaid invoice
            </motion.div>
            <motion.div {...rise} className="grid grid-cols-[28px_1fr] gap-x-3">
              <div className="flex flex-col items-center">
                <span className="grid h-7 w-7 shrink-0 place-items-center"><Lee mood={answerMood} size={28} /></span>
                {beat >= 3 && <span className="mt-2 w-px flex-1 bg-foreground/10" />}
                {beat >= 3 && <span className="mb-9 mt-1 h-2 w-2 shrink-0 rounded-full bg-[#7FD65C] shadow-[0_0_8px_#E2FF7A]" />}
              </div>
              <div className="min-w-0">
                <p className="type-footnote flex h-7 items-center gap-2 text-muted-foreground">
                  {working ? <><span className="font-medium text-foreground/80">{verb}…</span><span className="tabular-nums">{(workMs / 1000).toFixed(1)}s</span></>
                    : <><span className="font-medium text-foreground/80">Draft</span><span className="tabular-nums">1.7s</span></>}
                </p>
                {beat >= 3 && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
                    <p className="type-subhead mt-1">Here's a friendly nudge for Asha Foods. Change anything, then send.</p>
                    <div className="mt-4">
                      <div className="flex items-center gap-3.5">
                        <GlossIcon name="chat" className="h-14 w-14" />
                        <div className="min-w-0 flex-1"><p className="type-callout font-medium">Message Asha Foods</p><p className="type-footnote truncate text-muted-foreground">Chat · to Asha Foods</p></div>
                      </div>
                      <p className="form-field type-footnote mt-3 w-full px-3.5 py-3 opacity-90">{DRAFT}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {beat >= 4 ? (
                          <>
                            <span className="capsule-done type-footnote flex h-8 items-center gap-1.5 rounded-full px-3 font-medium"><Check className="h-3.5 w-3.5" strokeWidth={2.6} /> Done</span>
                            <span className="gloss-btn type-footnote flex h-8 items-center gap-1.5 rounded-full px-3 font-medium">Open chat<ArrowRight className="h-3.5 w-3.5" /></span>
                          </>
                        ) : (
                          <>
                            <span className="ink-ball type-footnote flex h-8 items-center gap-1.5 rounded-full px-3.5 font-medium">Send</span>
                            <span className="type-footnote flex h-8 items-center rounded-full px-3 font-medium text-muted-foreground">Cancel</span>
                          </>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </div>

      <div className="p-3 pt-1">
        <div className="capsule flex h-14 items-center gap-2 pl-4 pr-1.5">
          <span className="type-callout shrink-0 text-muted-foreground" aria-hidden>⌥</span>
          <span className="type-subhead min-w-0 flex-1 truncate text-muted-foreground">{beat === 0 ? "Ask Lee anything…" : "Reply to Lee…"}</span>
          <span className="ink-ball grid h-11 w-11 shrink-0 place-items-center rounded-full opacity-40"><ArrowRight className="h-5 w-5" strokeWidth={2.2} /></span>
        </div>
      </div>
    </div>
  );
}

export function LeeSection() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-20% 0px" });
  const reduce = useReducedMotion();
  const [beat, setBeat] = useState(0);
  const [workMs, setWorkMs] = useState(0);

  useEffect(() => {
    if (reduce) { setBeat(3); return; }
    if (!inView) return;
    let timers: number[] = [];
    const run = () => {
      setBeat(0);
      timers = BEATS.map((ms, i) => window.setTimeout(() => (i === BEATS.length - 1 ? run() : setBeat(i + 1)), ms));
    };
    run();
    return () => timers.forEach(clearTimeout);
  }, [inView, reduce]);

  useEffect(() => {
    if (beat !== 2) return;
    const start = performance.now();
    const id = window.setInterval(() => setWorkMs(performance.now() - start), 100);
    return () => window.clearInterval(id);
  }, [beat]);

  return (
    <div id="lee" className="ql-wrap ql-pad scroll-mt-10">
      <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.02fr] lg:gap-16">
        <div>
          <SectionHead eyebrow="Meet Lee" title="Lee proposes." accent="You decide." lead="Ask about clients, money or meetings. Lee drafts the next step. Nothing goes out until you say yes." />
          <Reveal delay={0.12} className="mt-10">
            <div className="ql-shell ql-shell-dark" style={{ ["--sh-r" as string]: "30px", ["--sh-p" as string]: "6px" }}>
              <Scan />
            </div>
            <p className="mt-4 text-[14px] leading-snug text-white/55">Lee reads only what you can already see. Chat messages stay sealed.</p>
          </Reveal>
        </div>

        <Reveal delay={0.1} y={32}>
          <div ref={ref} className="ql-shell ql-shell-dark mx-auto w-full max-w-[460px]" style={{ ["--sh-r" as string]: "38px", ["--sh-p" as string]: "8px" }}>
            <div className="dark rounded-[30px] bg-[radial-gradient(120%_80%_at_50%_0%,#1d2421,#101312_70%)]">
              <Panel beat={beat} workMs={workMs} />
            </div>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
