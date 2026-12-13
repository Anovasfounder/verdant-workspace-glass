"use client";

import { motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, ChevronDown, Maximize2, SquarePen } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Lee, type LeeMood } from "@/components/brand/Brand";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { leeVerbs } from "@/data/assistant";
import { Reveal, SectionHead } from "./kit";

/*
 * Lee, as he is in the app. The panel below is drawn with the dashboard's own classes
 * (pop-glass, capsule, ink-ball, gloss-btn, capsule-done, form-field, type roles) inside a
 * .dark wrapper, so it matches AssistantPanel in dark mode: header with the model picker,
 * your message as an ink pill, Lee's answer on a timeline down to the action card, Send /
 * Cancel, and the capsule composer. It plays one request on a loop while in view.
 */

const ACTIONS: { icon: GlossName; label: string; hint: string }[] = [
  { icon: "chat", label: "Message a client", hint: "Drafted, then sent sealed from your browser" },
  { icon: "calendar", label: "Book a meeting", hint: "Google Meet or Zoom, invite included" },
  { icon: "documents", label: "Draft a document", hint: "Quotes and invoices start as drafts" },
  { icon: "todo", label: "Add a to-do", hint: "Straight into your list" },
  { icon: "briefcase", label: "Add a lead", hint: "Name, need and value filled in" },
];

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
  const verb = leeVerbs.quick[Math.floor(workMs / 900) % leeVerbs.quick.length];
  return (
    <div className="pop-glass flex h-[600px] flex-col overflow-hidden rounded-[30px] text-left text-foreground">
      <div className="flex items-center gap-2 border-b border-[var(--hairline)] px-3 py-3">
        {beat >= 1 && <span className="grid h-10 w-10 shrink-0 place-items-center"><Lee mood={headMood} size={30} still={!working} /></span>}
        <span className="capsule type-callout flex h-10 items-center gap-1.5 pl-4 pr-3 font-medium">Quick<ChevronDown className="h-4 w-4 text-muted-foreground" /></span>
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
          <SectionHead eyebrow="Meet Lee" title="Lee proposes." accent="You decide." lead="Ask about clients, money or meetings. Nothing goes out until you say yes." />
          <Reveal delay={0.12} className="mt-10">
            <div className="ql-shell ql-shell-dark" style={{ ["--sh-r" as string]: "28px", ["--sh-p" as string]: "6px" }}>
              <ul className="ql-dk max-h-[340px] overflow-y-auto rounded-[22px] bg-[#121614] p-2 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)] [scrollbar-width:none] sm:max-h-none">
                {ACTIONS.map((a, i) => (
                  <li key={a.label} className={`flex items-center gap-3.5 rounded-[16px] px-3 py-3 ${i ? "border-t border-white/[0.06]" : ""}`}>
                    <GlossIcon name={a.icon} className="!h-9 !w-9" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-medium text-white">{a.label}</span>
                      <span className="block truncate text-[13px] text-white/50">{a.hint}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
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
