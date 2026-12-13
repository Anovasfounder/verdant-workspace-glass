"use client";

import { motion } from "framer-motion";
import { Check, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { plans, yearlySaving, type Cycle } from "@/data/settings";
import { CtaButton, EASE, Reveal, SectionHead } from "./kit";

/* ---------------- Private by default ---------------- */

const TRUST: { icon: GlossName; title: string; line: string }[] = [
  { icon: "chat", title: "Chats only you two can read.", line: "End-to-end encrypted. Keys live in your browsers, not on our servers." },
  { icon: "connections", title: "Links, not passwords.", line: "Each client device is approved by you, with a four-digit code." },
  { icon: "users", title: "Your workspace, sealed.", line: "Every query is locked to your studio. Teammates see only what their role allows." },
];

export function Trust() {
  return (
    <div id="security" className="ql-wrap ql-pad scroll-mt-10">
      <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:items-end">
        <SectionHead eyebrow="Security" title="Private" accent="by default." lead="Client work is confidential. Quicklee is built that way from the database up." />
        <div className="grid gap-4 sm:grid-cols-3">
          {TRUST.map((t, i) => (
            <Reveal key={t.title} delay={0.06 * i} className="flex min-h-[280px] flex-col rounded-[30px] bg-white p-7 shadow-[0_0_0_1px_var(--l-hair),0_20px_40px_-30px_rgb(13_18_16/0.3)]">
              <GlossIcon name={t.icon} className="!h-14 !w-14" />
              <h3 className="mt-auto text-[21px] font-semibold leading-tight tracking-[-0.03em]">{t.title}</h3>
              <p className="mt-2.5 text-[15px] leading-snug text-[var(--l-mute)]">{t.line}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Pricing ---------------- */

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function CycleSwitch({ cycle, setCycle }: { cycle: Cycle; setCycle: (c: Cycle) => void }) {
  const save = yearlySaving(plans[1]!);
  return (
    <div className="relative flex h-12 rounded-full bg-white p-1 shadow-[0_0_0_1px_var(--l-hair)]" role="group" aria-label="Billing cycle">
      <motion.span aria-hidden className="ql-ink absolute bottom-1 top-1 w-[calc(50%-4px)] rounded-full" animate={{ x: cycle === "monthly" ? 0 : "100%" }} transition={{ type: "spring", stiffness: 420, damping: 34 }} />
      {(["monthly", "yearly"] as const).map((c) => (
        <button key={c} type="button" aria-pressed={cycle === c} onClick={() => setCycle(c)}
          className={`relative z-[1] flex w-[150px] items-center justify-center gap-1.5 rounded-full text-[15px] font-semibold capitalize transition-colors duration-300 ${cycle === c ? "text-white" : "text-[var(--l-mute)]"}`}>
          {c}{c === "yearly" && <span className={`text-[12px] font-semibold ${cycle === c ? "text-[var(--l-spark)]" : "text-[var(--l-green)]"}`}>−{save}%</span>}
        </button>
      ))}
    </div>
  );
}

export function Pricing() {
  const [cycle, setCycle] = useState<Cycle>("monthly");
  return (
    <div id="pricing" className="ql-wrap ql-pad scroll-mt-10">
      <div className="flex flex-col items-center gap-10">
        <SectionHead center eyebrow="Pricing" title="Simple plans." accent="Fair prices." lead="Start free with your first clients. Upgrade when the work grows." className="mx-auto" />
        <Reveal delay={0.12}><CycleSwitch cycle={cycle} setCycle={setCycle} /></Reveal>
      </div>

      <div className="mt-14 grid gap-4 lg:grid-cols-3">
        {plans.map((p, i) => {
          const pro = p.id === "pro";
          const price = cycle === "monthly" ? p.monthly : p.yearly;
          return (
            <Reveal key={p.id} delay={0.06 * i}
              className={`ql-grain flex flex-col rounded-[34px] p-8 ${pro ? "ql-dk bg-[var(--l-forest)] text-white shadow-[0_40px_80px_-40px_rgb(11_26_18/0.8)]" : "bg-white shadow-[0_0_0_1px_var(--l-hair)]"}`}>
              <div className="flex items-center justify-between">
                <h3 className="text-[22px] font-semibold tracking-[-0.03em]">{p.name}</h3>
                {pro && <span className="ql-tag">Recommended</span>}
              </div>
              <p className={`mt-1 text-[15px] ${pro ? "text-white/55" : "text-[var(--l-mute)]"}`}>{p.tag}</p>
              <p className="mt-8 flex items-baseline gap-1.5">
                <motion.span key={`${p.id}-${cycle}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }}
                  className={`ql-num text-[56px] font-semibold leading-none tracking-[-0.05em] ${pro ? "text-[var(--l-spark)]" : ""}`}>{inr(price)}</motion.span>
                <span className={`text-[15px] ${pro ? "text-white/55" : "text-[var(--l-mute)]"}`}>{price ? (cycle === "monthly" ? "/ month" : "/ year") : "forever"}</span>
              </p>
              <ul className={`mt-8 flex flex-col gap-3 border-t pt-6 text-[15px] ${pro ? "border-white/10" : "border-[var(--l-hair)]"}`}>
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5">
                    <Check className={`mt-0.5 h-4 w-4 shrink-0 ${pro ? "text-[var(--l-mint)]" : "text-[var(--l-green)]"}`} />{f}
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-10">
                {pro ? <CtaButton className="w-full justify-between">Start with Pro</CtaButton>
                  : <Link href="/signup" className="ql-ghost ql-ghost-light w-full justify-center !bg-[var(--l-bg)]">{p.monthly ? `Start with ${p.name}` : "Start free"}</Link>}
              </div>
            </Reveal>
          );
        })}
      </div>
      <p className="mt-6 text-center text-[14px] text-[var(--l-mute)]">Prices in rupees, plus 18% GST.</p>
    </div>
  );
}

/* ---------------- FAQ ---------------- */

const FAQ = [
  ["Do my clients need an account?", "No. You send one private link. The first time they open it, you approve their device with a four-digit code."],
  ["Can I send GST invoices?", "Yes. Quotes, invoices, receipts and contracts, with GST worked out, in three clean layouts."],
  ["How do clients pay me?", "They see what's due in their portal, with your UPI and bank details. Online checkout with your own Razorpay account is on the way."],
  ["Who can read my client chats?", "Only the people in the conversation. Messages are encrypted in the browser before they're sent."],
  ["What does Lee do on its own?", "Nothing. Lee drafts messages, meetings and documents, and you confirm each one before it happens."],
  ["Can my team use it?", "Yes. The Agency plan has up to 10 teammates, each with a role and only the sections they need."],
] as const;

export function Faq() {
  return (
    <div id="faq" className="ql-wrap ql-pad scroll-mt-10">
      <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr]">
        <SectionHead eyebrow="FAQ" title="Good" accent="questions." />
        <Reveal delay={0.1} className="flex flex-col">
          {FAQ.map(([q, a]) => (
            <details key={q} className="ql-faq group border-b border-[var(--l-hair)] first:border-t">
              <summary className="flex items-center justify-between gap-6 py-6 text-[clamp(18px,1.5vw,22px)] font-semibold tracking-[-0.025em]">
                {q}
                <span className="ql-plus grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white shadow-[0_0_0_1px_var(--l-hair)]"><Plus className="h-4 w-4" /></span>
              </summary>
              <p className="-mt-1 max-w-[56ch] pb-6 text-[16px] leading-relaxed text-[var(--l-mute)]">{a}</p>
            </details>
          ))}
        </Reveal>
      </div>
    </div>
  );
}
