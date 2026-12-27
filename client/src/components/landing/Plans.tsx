"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, X } from "lucide-react";
import Link from "next/link";
import { useState, type CSSProperties, type ReactNode } from "react";
import {
  COMPARE, GST_NOTE, SITE_PLANS, inr, yearlyPerMonth, yearlySavingPct, yearlyTotal,
  type Audience, type Cell, type Cycle, type SitePlan,
} from "@/data/pricing";
import { CtaButton, EASE, Reveal, SectionHead } from "./kit";

/*
 * The /pricing page: who you are (freelancer or agency) and how you pay (monthly or yearly) pick
 * three cards. Yearly shows the lower monthly figure it works out to, with the old one struck out.
 * Below, the same choice drives a full comparison with ticks and crosses.
 */

function Segmented<T extends string>({ value, set, options, label, wide = 150 }:
  { value: T; set: (v: T) => void; options: { id: T; label: ReactNode }[]; label: string; wide?: number }) {
  const i = options.findIndex((o) => o.id === value);
  return (
    <div className="relative flex h-12 rounded-full bg-[var(--l-paper)] p-1 shadow-[0_0_0_1px_var(--l-hair)]" role="group" aria-label={label}>
      <motion.span aria-hidden className="ql-ink absolute bottom-1 top-1 rounded-full" style={{ width: wide }}
        animate={{ x: i * wide }} transition={{ type: "spring", stiffness: 420, damping: 34 }} />
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => set(o.id)} style={{ width: wide }}
          className={`relative z-[1] flex items-center justify-center gap-1.5 rounded-full text-[15px] font-semibold transition-colors duration-300 ${value === o.id ? "text-white night:text-[#0d1210]" : "text-[var(--l-mute)] hover:text-[var(--l-ink)]"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Price({ p, cycle }: { p: SitePlan; cycle: Cycle }) {
  const pick = !!p.pick;
  const sub = pick ? "text-white/65" : "text-[var(--l-mute)]";
  if (p.id === "starter") {
    return (
      <div className="mt-7">
        <p className="flex items-baseline gap-1.5"><span className="ql-num text-[46px] font-semibold leading-none tracking-[-0.05em]">₹0</span><span className={`text-[14px] ${sub}`}>forever</span></p>
        <p className={`mt-2 h-5 text-[13px] ${sub}`}>No card needed</p>
      </div>
    );
  }
  const yearly = cycle === "yearly";
  const shown = yearly ? yearlyPerMonth(p) : p.monthly;
  return (
    <div className="mt-7">
      <p className="flex items-baseline gap-2">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={`${p.id}-${cycle}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.4, ease: EASE }}
            className="ql-num text-[46px] font-semibold leading-none tracking-[-0.05em]">{inr(shown)}</motion.span>
        </AnimatePresence>
        {yearly && <s className={`ql-num text-[17px] font-medium ${pick ? "text-white/45" : "text-[var(--l-soft)]"}`}>{inr(p.monthly)}</s>}
        <span className={`text-[14px] ${sub}`}>/ month</span>
      </p>
      <p className={`mt-2 flex h-5 items-center gap-2 text-[13px] ${sub}`}>
        {yearly ? <>
          <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${pick ? "bg-[var(--l-spark)] text-[#0b1a12]" : "bg-[var(--l-green)]/12 text-[var(--l-green)]"}`}>Save {inr(p.monthly * 12 - yearlyTotal(p))}</span>
          {inr(yearlyTotal(p))} paid once for the year
        </> : "Pay month by month, no auto-charge"}
      </p>
    </div>
  );
}

function PlanCard({ p, cycle, i }: { p: SitePlan; cycle: Cycle; i: number }) {
  const pick = !!p.pick;
  return (
    <Reveal delay={0.06 * i} className={`ql-shell flex ${pick ? "ql-shell-pick lg:-my-3" : ""}`} style={{ "--sh-r": "32px", "--sh-p": pick ? "5px" : "7px" } as CSSProperties}>
      <div className={`ql-grain flex w-full flex-col p-6 sm:p-7 ${pick ? "ql-inner-pick ql-dk rounded-[27px]" : "ql-inner"}`}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-[20px] font-semibold tracking-[-0.03em]">{p.name}</h3>
          {pick && <span className="ql-tag ql-tag-glass">Most picked</span>}
        </div>
        <p className={`mt-1 text-[14px] ${pick ? "text-white/70" : "text-[var(--l-mute)]"}`}>{p.tag}</p>
        <Price p={p} cycle={cycle} />
        <div className={`mt-6 border-t pt-5 ${pick ? "border-white/15" : "border-[var(--l-hair)]"}`}>
          {p.base && <p className={`mb-3 text-[13px] font-semibold ${pick ? "text-white/60" : "text-[var(--l-mute)]"}`}>{p.base}</p>}
          <ul className={`flex flex-col gap-2.5 text-[15px] ${pick ? "text-white/92" : ""}`}>
            {p.features.map((f) => (
              <li key={f} className="flex items-start gap-2.5">
                <span className={`mt-[3px] grid h-4 w-4 shrink-0 place-items-center rounded-full ${pick ? "bg-[var(--l-spark)] text-[#0b1a12]" : "bg-[var(--l-green)] text-white"}`}><Check className="h-2.5 w-2.5" strokeWidth={3.5} /></span>
                {f}
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-auto pt-8">
          {pick ? <CtaButton className="w-full justify-between">Start with {p.name}</CtaButton>
            : <Link href="/signup" className="ql-ghost ql-ghost-light w-full justify-center !bg-[var(--l-bg)]">{p.id !== "starter" ? `Start with ${p.name}` : "Start free"}</Link>}
        </div>
      </div>
    </Reveal>
  );
}

const AUDIENCES: { id: Audience; label: string }[] = [{ id: "freelancer", label: "Freelancer" }, { id: "agency", label: "Agency" }];

function Mark({ v, pick }: { v: Cell; pick: boolean }) {
  if (v === true) return <span role="img" aria-label="Included" className={`mx-auto grid h-6 w-6 place-items-center rounded-full ${pick ? "bg-[var(--l-green)] text-white" : "bg-[var(--l-green)]/12 text-[var(--l-green)]"}`}><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>;
  if (v === false) return <span role="img" aria-label="Not included" className="mx-auto grid h-6 w-6 place-items-center rounded-full bg-[var(--l-ink)]/[0.05] text-[var(--l-soft)]"><X className="h-3.5 w-3.5" strokeWidth={2.5} /></span>;
  return <span className="ql-num text-[15px] font-semibold">{v}</span>;
}

function CompareTable({ who, cycle }: { who: Audience; cycle: Cycle }) {
  const plans = SITE_PLANS[who];
  const pickCol = plans.findIndex((p) => p.pick);
  const shade = (i: number) => (i === pickCol ? "bg-[var(--l-green)]/[0.06] night:bg-[var(--l-mint)]/[0.06]" : "");
  return (
    <div className="ql-shell mx-auto mt-12 max-w-[1040px]" style={{ "--sh-r": "30px", "--sh-p": "6px" } as CSSProperties}>
      <div className="ql-inner overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left text-[15px]">
          <caption className="sr-only">What each {who} plan includes</caption>
          <thead>
            <tr>
              <th scope="col" className="w-[38%] px-6 pb-5 pt-6 align-bottom text-[13px] font-medium text-[var(--l-mute)]">{who === "freelancer" ? "Freelancer plans" : "Agency plans"}</th>
              {plans.map((p, i) => (
                <th key={p.id} scope="col" className={`px-4 pb-5 pt-6 text-center align-bottom ${shade(i)} ${i === pickCol ? "rounded-t-[18px]" : ""}`}>
                  <span className="block text-[17px] font-semibold tracking-[-0.02em]">{p.name}</span>
                  <span className="ql-num mt-0.5 block text-[13px] font-medium text-[var(--l-mute)]">
                    {p.id !== "starter" ? `${inr(cycle === "yearly" ? yearlyPerMonth(p) : p.monthly)} / month` : "Free"}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          {COMPARE[who].map((g) => (
            <tbody key={g.title}>
              <tr>
                <th scope="colgroup" colSpan={1} className="px-6 pb-2 pt-7 text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--l-soft)]">{g.title}</th>
                {plans.map((p, i) => <td key={p.id} className={shade(i)} />)}
              </tr>
              {g.rows.map(([label, ...cells]) => (
                <tr key={label} className="border-t border-[var(--l-hair)]">
                  <th scope="row" className="px-6 py-3.5 font-medium">{label}</th>
                  {cells.map((v, i) => <td key={i} className={`px-4 py-3.5 text-center ${shade(i)}`}><Mark v={v} pick={i === pickCol} /></td>)}
                </tr>
              ))}
            </tbody>
          ))}
          <tfoot>
            <tr className="border-t border-[var(--l-hair)]">
              <td className="px-6 py-5" />
              {plans.map((p, i) => (
                <td key={p.id} className={`px-3 py-5 text-center ${shade(i)} ${i === pickCol ? "rounded-b-[18px]" : ""}`}>
                  <Link href="/signup" className={`inline-flex h-10 items-center rounded-full px-4 text-[14px] font-semibold ${i === pickCol ? "ql-ink" : "shadow-[0_0_0_1px_var(--l-hair)] hover:bg-[var(--l-bg)]"}`}>
                    {p.id !== "starter" ? `Choose ${p.name}` : "Start free"}
                  </Link>
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

const FACTS = ["Your clients never pay to use it", GST_NOTE, "Nothing is charged by itself"];

export function PricingPage() {
  const [who, setWho] = useState<Audience>("freelancer");
  const [cycle, setCycle] = useState<Cycle>("monthly");
  return (
    <>
      <section className="ql-sheet relative z-[6] bg-[var(--l-bg)] pt-12">
      <div id="pricing" className="ql-wrap ql-pad scroll-mt-10">
        <div className="flex flex-col items-center gap-8">
          <SectionHead center eyebrow="Pricing" title="Simple plans." accent="Fixed prices." lead="Pick who you are and how you'd like to pay. Start free, upgrade when the work grows." className="mx-auto" />
          <Reveal delay={0.12} className="flex flex-col items-center gap-3 sm:flex-row">
            <Segmented label="Who it's for" value={who} set={setWho} options={AUDIENCES} wide={140} />
            <Segmented label="Billing cycle" value={cycle} set={setCycle} wide={140} options={[
              { id: "monthly", label: "Monthly" },
              { id: "yearly", label: <>Yearly <span className={`text-[12px] font-semibold ${cycle === "yearly" ? "text-[var(--l-spark)] night:text-[#0a7a54]" : "text-[var(--l-green)]"}`}>−{yearlySavingPct}%</span></> },
            ]} />
          </Reveal>
          <p className="-mt-3 text-[13px] text-[var(--l-mute)]">Pay for a year up front and get two months free.</p>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={who} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35, ease: EASE }}
            className="mx-auto mt-12 grid max-w-[1120px] gap-4 lg:grid-cols-3 lg:items-stretch">
            {SITE_PLANS[who].map((p, i) => <PlanCard key={p.id} p={p} cycle={cycle} i={i} />)}
          </motion.div>
        </AnimatePresence>

        <ul className="mx-auto mt-9 flex max-w-[1120px] flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[14px] text-[var(--l-mute)]">
          {FACTS.map((f) => <li key={f} className="flex items-center gap-2"><Check className="h-4 w-4 text-[var(--l-green)]" />{f}</li>)}
        </ul>
      </div>
      </section>

      <section id="compare" className="ql-sheet ql-under z-[5] bg-[var(--l-sheet)]">
        <div className="ql-wrap ql-pad scroll-mt-10">
          <SectionHead center eyebrow="Compare" title="Every plan," accent="line by line." className="mx-auto" />
          <div className="mt-8 flex justify-center">
            <Segmented label="Compare plans for" value={who} set={setWho} options={AUDIENCES} wide={140} />
          </div>
          <CompareTable who={who} cycle={cycle} />
          <p className="mt-6 text-center text-[14px] text-[var(--l-mute)]">{GST_NOTE}. Yearly plans cost ten months.</p>
        </div>
      </section>
    </>
  );
}
