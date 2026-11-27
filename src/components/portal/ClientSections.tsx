import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { Check, Download, Eye, FileText, Paperclip, PenLine, Sparkles, Wallet, X } from "lucide-react";
import { rise } from "./HomeSections";
import { inr, useCountUp } from "./useCountUp";
import type { files as FilesT, milestones as MilestonesT } from "@/data/client";

const ease = [0.22, 1, 0.36, 1] as const;

export function Hello({ name, company }: { name: string; company: string }) {
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return (
    <motion.section {...rise(0)} className="glass w-full rounded-[32px] p-5 sm:rounded-[44px] sm:p-7 lg:w-[440px]">
      <span className="gloss-btn inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium"><span className="h-1.5 w-1.5 rounded-full bg-primary" /> {company} · Client portal</span>
      <h1 className="mt-4 text-[20px] font-semibold leading-[1.1] tracking-[-0.02em] sm:text-[26px]">{greet}, {name}.</h1>
      <p className="mt-2 text-[13px] text-muted-foreground">Everything about your project, in one place. You have <span className="font-semibold text-primary">3 things</span> to look at.</p>
    </motion.section>
  );
}

export function CurrentProject({ p, steps }: { p: { name: string; progress: number; start: string; due: string; revisionsUsed: number; revisionsIncluded: number }; steps: typeof MilestonesT }) {
  const [sheet, setSheet] = useState(false);
  const [approved, setApproved] = useState(false);
  const [sent, setSent] = useState(false);
  const left = p.revisionsIncluded - p.revisionsUsed - (sent ? 1 : 0);
  const v = useCountUp(p.progress);
  return (
    <motion.section {...rise(4)} className="glass relative overflow-hidden rounded-[32px] bg-glass-strong p-5 sm:rounded-[40px] sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13px] font-medium uppercase tracking-[0.06em] text-muted-foreground">Current project</p>
          <h2 className="mt-1 truncate text-[20px] font-semibold tracking-[-0.02em] sm:text-[22px]">{p.name}</h2>
          <p className="text-[13px] text-muted-foreground">Started {p.start} · Due {p.due}</p>
        </div>
        <Donut value={p.progress} label={v} />
      </div>

      <div className="relative mt-7">
        <div className="absolute left-5 right-5 top-5 h-1 rounded-full bg-muted" />
        <motion.div className="bg-progress absolute left-5 top-5 h-1 rounded-full" initial={{ width: 0 }} animate={{ width: `calc((100% - 40px) * ${steps.findIndex((s) => s.current) / (steps.length - 1)})` }} transition={{ duration: 1.1, ease, delay: 0.3 }} />
        <ol className="relative grid grid-cols-4">
          {steps.map((s, i) => (
            <motion.li key={s.id} {...rise(5 + i)} className="flex flex-col items-center gap-2 text-center">
              <span className={`grid h-11 w-11 place-items-center rounded-full ${s.done ? "bg-success text-primary-foreground" : s.current ? "gloss-btn ring-4 ring-accent" : "gloss-btn text-muted-foreground"}`}>
                {s.done ? <Check className="h-4 w-4" strokeWidth={3} /> : s.current ? <motion.span className="h-2.5 w-2.5 rounded-full bg-primary" animate={{ scale: [1, 1.5, 1] }} transition={{ duration: 1.4, repeat: Infinity }} /> : <span className="text-[13px] font-semibold">{i + 1}</span>}
              </span>
              <span className={`text-[12px] sm:text-[13px] ${s.current ? "font-semibold" : "text-muted-foreground"}`}>{s.name}</span>
            </motion.li>
          ))}
        </ol>
      </div>

      <div className="mt-7 flex flex-col gap-4 rounded-[24px] bg-muted/60 p-4 2xl:flex-row 2xl:items-center 2xl:justify-between">
        <div className="min-w-0">
          <p className="text-[13px] text-muted-foreground">Latest delivery</p>
          <p className="truncate font-semibold">Homepage & product pages</p>
          <p className="text-[13px] text-muted-foreground">Revisions: {p.revisionsIncluded - left} of {p.revisionsIncluded} used</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="gloss-btn flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium"><Eye className="h-4 w-4" /> Preview</button>
          <button onClick={() => setSheet(true)} disabled={left <= 0} className="gloss-btn flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium disabled:opacity-50"><PenLine className="h-4 w-4" /> Request revision</button>
          <motion.button whileTap={{ scale: 0.95 }} onClick={() => setApproved(true)} className="bg-success flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium text-primary-foreground">
            <Check className="h-4 w-4" strokeWidth={3} /> {approved ? "Approved" : "Approve"}
          </motion.button>
        </div>
      </div>
      {sent && <p className="mt-3 text-[13px] text-muted-foreground">Revision status: <span className="font-medium text-primary">Requested</span> → Accepted → In progress → Delivered → Approved</p>}

      <AnimatePresence>
        {sheet && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-10 flex items-end bg-background/40 p-3 backdrop-blur-sm sm:p-4">
            <motion.form initial={{ y: 40 }} animate={{ y: 0 }} exit={{ y: 40 }} transition={{ type: "spring", stiffness: 380, damping: 32 }}
              onSubmit={(e) => { e.preventDefault(); setSent(true); setSheet(false); }} className="glass w-full rounded-[28px] bg-glass-strong p-5">
              <div className="flex items-center justify-between"><p className="font-semibold">Request revision</p><span className="text-[13px] text-muted-foreground">{left} included left</span></div>
              <textarea required rows={3} placeholder="What should change?" className="gloss-btn mt-3 w-full resize-none rounded-[18px] p-3 text-[13px] outline-none" />
              <div className="mt-3 flex items-center justify-between gap-2">
                <button type="button" className="gloss-btn flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px]"><Paperclip className="h-4 w-4" /> Attach</button>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setSheet(false)} className="gloss-btn grid h-10 w-10 place-items-center rounded-full"><X className="h-4 w-4" /></button>
                  <button className="bg-success h-10 rounded-full px-5 text-[13px] font-medium text-primary-foreground">Send request</button>
                </div>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}

export function AmountDue({ amount, invoice, due, paid }: { amount: number; invoice: string; due: string; paid: number }) {
  const [state, setState] = useState<"due" | "paying" | "paid">("due");
  const v = useCountUp(amount);
  const total = amount + paid;
  return (
    <motion.section {...rise(5)} className="glass glass-thin tint-lime flex flex-col justify-between gap-5 rounded-[32px] p-5 sm:rounded-[40px] sm:p-7">
      <div className="flex items-start justify-between">
        <div><p className="text-[13px] font-medium uppercase tracking-[0.06em] text-muted-foreground">Amount due</p><p className="text-[13px] text-muted-foreground">{invoice} · Due {due}</p></div>
        <span className="gloss-btn grid h-10 w-10 place-items-center rounded-2xl"><Wallet className="h-5 w-5" /></span>
      </div>
      <p className="display-num text-[32px] leading-none sm:text-[38px]"><span className="align-top text-lg text-foreground/50">₹</span>{state === "paid" ? "0" : inr(v)}</p>
      <div>
        <div className="h-2 overflow-hidden rounded-full bg-glass-strong"><motion.div className="bg-progress h-full rounded-full" initial={{ width: 0 }} animate={{ width: `${((state === "paid" ? total : paid) / total) * 100}%` }} transition={{ duration: 1, ease }} /></div>
        <p className="mt-2 text-[13px] text-muted-foreground">₹{inr(state === "paid" ? total : paid)} of ₹{inr(total)} paid</p>
      </div>
      <motion.button whileTap={{ scale: 0.97 }} disabled={state !== "due"} onClick={() => { setState("paying"); setTimeout(() => setState("paid"), 1100); }}
        className="bg-success flex h-12 items-center justify-center gap-2 rounded-full text-[13px] font-semibold text-primary-foreground">
        {state === "due" && <>Pay ₹{inr(amount)}</>}
        {state === "paying" && <motion.span className="h-4 w-4 rounded-full border-2 border-primary-foreground border-t-transparent" animate={{ rotate: 360 }} transition={{ duration: 0.7, repeat: Infinity, ease: "linear" }} />}
        {state === "paid" && <><Check className="h-4 w-4" strokeWidth={3} /> Paid · Receipt sent</>}
      </motion.button>
    </motion.section>
  );
}

export function SharedFiles({ items }: { items: typeof FilesT }) {
  return (
    <motion.section {...rise(8)} className="flex flex-col gap-4">
      <div className="flex items-center justify-between px-1"><h2 className="text-[14px] font-semibold tracking-[-0.02em] sm:text-[15px]">Shared with you</h2><button className="gloss-btn rounded-full px-3.5 py-1.5 text-[13px] font-medium">All documents</button></div>
      <div className="grid gap-3 sm:grid-cols-3">
        {items.map((f, i) => (
          <motion.div key={f.id} {...rise(9 + i)} whileHover={{ y: -3 }} className="glass glass-thin flex items-center gap-3 rounded-[24px] bg-glass-strong p-3.5">
            <span className="metal grid h-9 w-9 shrink-0 place-items-center rounded-[11px]"><FileText className="h-5 w-5 text-primary" /></span>
            <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-semibold">{f.name}</p><p className="text-[12px] text-muted-foreground">{f.meta}</p></div>
            {f.tag && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground">{f.tag}</span>}
            <button aria-label="Download" className="gloss-btn grid h-9 w-9 shrink-0 place-items-center rounded-full"><Download className="h-4 w-4" /></button>
          </motion.div>
        ))}
      </div>
    </motion.section>
  );
}

export function AIInsight() {
  return (
    <motion.section {...rise(3)} className="glass glass-thin tint-mint flex items-start gap-4 rounded-[28px] p-5">
      <span className="gloss-btn grid h-11 w-11 shrink-0 place-items-center rounded-2xl"><Sparkles className="h-5 w-5 text-primary" /></span>
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-muted-foreground">AI summary</p>
        <p className="mt-0.5 text-[13px] leading-snug">Your store is on track for <b className="font-semibold text-primary">20 Dec</b>. Paying the advance and approving the homepage today keeps the backend work moving without delay.</p>
      </div>
    </motion.section>
  );
}

function Donut({ value, label }: { value: number; label: number }) {
  const r = 44, c = 2 * Math.PI * r;
  return (
    <div className="relative h-[124px] w-[124px] shrink-0 sm:h-[140px] sm:w-[140px]">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90 drop-shadow-[0_8px_14px_oklch(0.4_0.01_260/0.12)]">
        <defs>
          <linearGradient id="dn-track" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="oklch(0.99 0 0)" /><stop offset="1" stopColor="oklch(0.9 0.003 260)" /></linearGradient>
          <linearGradient id="dn-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="oklch(0.86 0.2 145)" /><stop offset="1" stopColor="oklch(0.72 0.2 145)" /></linearGradient>
          <filter id="dn-glow"><feGaussianBlur stdDeviation="1.6" /></filter>
        </defs>
        <circle cx="60" cy="60" r={r} fill="none" stroke="url(#dn-track)" strokeWidth="22" />
        {Array.from({ length: 10 }).map((_, i) => { const a = (i / 10) * Math.PI * 2; return <circle key={i} cx={60 + Math.cos(a) * r} cy={60 + Math.sin(a) * r} r="0.9" fill="oklch(0.7 0.005 260)" />; })}
        <motion.circle cx="60" cy="60" r={r} fill="none" stroke="url(#dn-fill)" strokeWidth="22" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - value / 100) }} transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: 0.2 }} filter="url(#dn-glow)" opacity="0.55" />
        <motion.circle cx="60" cy="60" r={r} fill="none" stroke="url(#dn-fill)" strokeWidth="20" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - value / 100) }} transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: 0.2 }} />
        <circle cx="60" cy="60" r="33" fill="oklch(1 0 0)" />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div><span className="display-num text-[28px] font-bold leading-none sm:text-[32px]">{label}<span className="text-[13px] font-semibold">%</span></span><p className="text-[10px] text-muted-foreground">In progress</p></div>
      </div>
    </div>
  );
}
