"use client";

import { motion, useInView, useReducedMotion } from "framer-motion";
import { CalendarClock, Check, FileSignature, KeyRound, Lock, MessageCircle, PenLine, Wallet } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { EASE, Reveal, SectionHead } from "./kit";

/*
 * "Your client's side": the client portal laid open, with each part labelled. Pick a point on the
 * left (or let it turn on its own while in view) and the matching part of the portal lights up.
 * Everything named here is what the portal really does; the studio and figures are an example.
 */
const POINTS = [
  { id: "link", Icon: KeyRound, title: "One link. No password.", line: "They open your private link; you approve their device with a four-digit code." },
  { id: "work", Icon: Check, title: "Work to review", line: "Progress and deliveries in one place. They approve a file or ask for changes." },
  { id: "docs", Icon: FileSignature, title: "Documents to sign", line: "Proposals and contracts, signed from the portal. GST worked out on every invoice." },
  { id: "pay", Icon: Wallet, title: "What's due, and how to pay", line: "Your UPI and bank details next to each invoice. You confirm when it lands." },
  { id: "talk", Icon: MessageCircle, title: "Chat and meetings", line: "End-to-end encrypted chat, and the next meeting with its Join link." },
] as const;
type Zone = (typeof POINTS)[number]["id"];

function Part({ zone, on, children, className = "" }: { zone: Zone; on: Zone; children: ReactNode; className?: string }) {
  const lit = zone === on;
  return (
    <motion.div animate={{ opacity: lit ? 1 : 0.42, scale: lit ? 1 : 0.985 }} transition={{ duration: 0.45, ease: EASE }}
      className={`ql-cs-part ${lit ? "ql-cs-lit" : ""} ${className}`}>
      {children}
    </motion.div>
  );
}

function Portal({ on }: { on: Zone }) {
  return (
    <div className="ql-cs-frame">
      {/* Header: the studio's brand, and the device that was let in. */}
      <Part zone="link" on={on} className="flex items-center justify-between gap-3 !p-3.5">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-[11px] bg-[#0b1a12] text-[15px] font-semibold text-[var(--l-spark)]">R</span>
          <div className="leading-tight">
            <p className="text-[14px] font-semibold">Riya Design</p>
            <p className="text-[12px] text-[var(--l-mute)]">Portal for Asha Foods</p>
          </div>
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-[var(--l-green)]/10 px-2.5 py-1 text-[11.5px] font-semibold text-[var(--l-green)]">
          <Check className="h-3 w-3" strokeWidth={3} />Device approved
        </span>
      </Part>

      <div className="grid gap-2.5 sm:grid-cols-[1.25fr_1fr]">
        <Part zone="work" on={on} className="flex flex-col">
          <p className="text-[12px] font-medium text-[var(--l-mute)]">Brand refresh</p>
          <div className="mt-2 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--l-ink)]/[0.07]"><div className="h-full w-[72%] rounded-full bg-[var(--l-green)]" /></div>
            <span className="ql-num text-[12px] font-semibold">72%</span>
          </div>
          <div className="mt-3 flex items-center gap-2.5 rounded-[12px] bg-[var(--l-bg)] p-2.5">
            <span className="h-9 w-9 shrink-0 rounded-[9px] bg-[linear-gradient(135deg,#e2ff7a,#7cf5b0)]" />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-[13px] font-semibold">Logo v3.pdf</p>
              <p className="text-[11.5px] text-[var(--l-mute)]">Ready for review</p>
            </div>
          </div>
          <div className="mt-auto flex gap-1.5 pt-2.5">
            <span className="flex h-8 flex-1 items-center justify-center rounded-full bg-[var(--l-ink)] text-[12px] font-semibold text-[var(--l-bg)]">Approve</span>
            <span className="flex h-8 flex-1 items-center justify-center rounded-full text-[12px] font-semibold shadow-[0_0_0_1px_var(--l-hair)]">Ask changes</span>
          </div>
        </Part>

        <div className="grid gap-2.5">
          <Part zone="docs" on={on}>
            <p className="text-[12px] font-medium text-[var(--l-mute)]">Documents</p>
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-[13px] font-semibold"><FileSignature className="h-3.5 w-3.5 text-[var(--l-mute)]" />Contract</p>
              <span className="flex items-center gap-1 rounded-full bg-[var(--l-ink)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--l-bg)]"><PenLine className="h-3 w-3" />Sign</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[12.5px]">
              <span className="text-[var(--l-mute)]">Proposal</span><span className="font-semibold text-[var(--l-green)]">Signed</span>
            </div>
          </Part>
          <Part zone="pay" on={on}>
            <p className="text-[12px] font-medium text-[var(--l-mute)]">Due 24 Dec</p>
            <p className="ql-num mt-1 text-[22px] font-semibold leading-none tracking-[-0.03em]">₹56,640</p>
            <p className="mt-1 text-[11.5px] text-[var(--l-mute)]">₹48,000 + 18% GST</p>
            <p className="mt-2 truncate rounded-[9px] bg-[var(--l-bg)] px-2 py-1.5 text-[11.5px] font-medium">UPI · riya@okhdfc</p>
          </Part>
        </div>
      </div>

      <Part zone="talk" on={on} className="grid gap-2 sm:grid-cols-2">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--l-bg)]"><MessageCircle className="h-4 w-4" /></span>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[13px] font-semibold">Riya: v3 is up for you</p>
            <p className="flex items-center gap-1 text-[11.5px] text-[var(--l-mute)]"><Lock className="h-3 w-3" />Encrypted</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--l-bg)]"><CalendarClock className="h-4 w-4" /></span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[13px] font-semibold">Review call</p>
              <p className="text-[11.5px] text-[var(--l-mute)]">Thu · 4:00 pm</p>
            </div>
          </div>
          <span className="rounded-full bg-[var(--l-green)] px-3 py-1 text-[11.5px] font-semibold text-white">Join</span>
        </div>
      </Part>
    </div>
  );
}

export function ClientSide() {
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-25% 0px" });
  const reduce = useReducedMotion();

  useEffect(() => {
    if (hold || !inView || reduce) return;
    const id = window.setTimeout(() => setI((n) => (n + 1) % POINTS.length), 3800);
    return () => window.clearTimeout(id);
  }, [hold, inView, reduce, i]);

  return (
    <div id="portal" ref={ref} className="ql-wrap ql-pad scroll-mt-10">
      <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.15fr] lg:gap-16 [&>*]:min-w-0">
        <div onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
          <SectionHead eyebrow="Client portal" title="Your client's side," accent="one private link." lead="No account and no app to install. Everything they need from you is in one place." />
          <ol className="mt-9 flex flex-col">
            {POINTS.map((p, n) => {
              const on = n === i;
              return (
                <li key={p.id} className="border-t border-[var(--l-hair)] last:border-b">
                  <button type="button" aria-pressed={on} onClick={() => setI(n)} className="flex w-full items-start gap-4 py-4 text-left">
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition-colors duration-300 ${on ? "bg-[var(--l-green)] text-white" : "bg-[var(--l-paper)] text-[var(--l-mute)] shadow-[0_0_0_1px_var(--l-hair)]"}`}>
                      <p.Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-[17px] font-semibold leading-tight tracking-[-0.02em] transition-colors sm:text-[18px] ${on ? "" : "text-[var(--l-mute)]"}`}>{p.title}</span>
                      <motion.span initial={false} animate={{ height: on ? "auto" : 0, opacity: on ? 1 : 0 }} transition={{ duration: 0.4, ease: EASE }} className="block overflow-hidden">
                        <span className="block pt-1.5 text-[15px] leading-snug text-[var(--l-mute)]">{p.line}</span>
                      </motion.span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
        <Reveal delay={0.1} y={30}>
          <Portal on={POINTS[i]!.id} />
          <p className="mt-4 text-center text-[13px] text-[var(--l-soft)]">Example studio and figures.</p>
        </Reveal>
      </div>
    </div>
  );
}
