"use client";

import { motion } from "framer-motion";
import { ArrowRight, Check, Lock, Minus, Plus } from "lucide-react";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { plans, yearlySaving, type Cycle } from "@/data/settings";
import { FAQ } from "./faq";
import { CtaButton, EASE, Reveal, SectionHead } from "./kit";

/* ---------------- Private by default ---------------- */

const TRUST: { icon: GlossName; title: string; line: string }[] = [
  { icon: "chat", title: "Chats only you two can read.", line: "Sealed in the browser. Keys never reach our servers." },
  { icon: "connections", title: "Links, not passwords.", line: "You approve each client device with a four-digit code." },
  { icon: "users", title: "Your workspace, sealed.", line: "Teammates see only what their role allows." },
];

/*
 * The lens (reference: a chromatic glass pill over a card of text). The message underneath is what
 * the server holds: sealed text. Only under the lens, your browser's key, do the words read plainly.
 * The lens and the plain copy inside it move with one pair of matching keyframes.
 */
const PLAIN = ["Hi Riya, the logo files look", "great. Approving v3, send the", "invoice when ready and we'll", "pay the same day. Thanks!"];
const SEALED = PLAIN.map((line, i) => {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz0123456789+/";
  let s = 11 + i * 7;
  return Array.from(line, (ch) => (ch === " " ? " " : abc[(s = (s * 31 + 7) % 997) % abc.length])).join("");
});

function Lens() {
  return (
    <div className="ql-lens-stage">
      <div className="ql-lens-card">
        <p className="flex items-center gap-2 text-[13px] font-medium text-white/50"><span className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-[11px] font-semibold text-white">A</span>Asha Foods · to Riya</p>
        <div className="ql-lens-text relative mt-5" aria-label={PLAIN.join(" ")} role="img">
          <div aria-hidden className="text-white/30">{SEALED.map((l, i) => <p key={i} className="ql-lens-line">{l}</p>)}</div>
          <div aria-hidden className="ql-lens">
            <div className="ql-lens-read">{PLAIN.map((l) => <p key={l} className="ql-lens-line">{l}</p>)}</div>
          </div>
        </div>
        <p className="mt-6 flex items-center gap-1.5 text-[13px] font-medium text-white/50"><Lock className="h-3.5 w-3.5" />End-to-end encrypted</p>
      </div>
    </div>
  );
}

export function Trust() {
  return (
    <div id="security" className="ql-wrap ql-pad scroll-mt-10">
      <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-16 [&>*]:min-w-0">
        <div>
          <SectionHead eyebrow="Security" title="Private" accent="by default." lead="Client work is confidential. Quicklee is built that way from the database up." />
          <ul className="mt-9 flex flex-col">
            {TRUST.map((t, i) => (
              <Reveal as="li" key={t.title} delay={0.05 * i} className="flex items-start gap-4 border-t border-[var(--l-hair)] py-5 last:border-b">
                <GlossIcon name={t.icon} className="!h-11 !w-11 shrink-0" />
                <div>
                  <h3 className="text-[17px] font-semibold leading-tight tracking-[-0.02em] sm:text-[19px]">{t.title}</h3>
                  <p className="mt-1 text-[15px] leading-snug text-[var(--l-mute)]">{t.line}</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </div>
        <Reveal delay={0.1} y={30}><Lens /></Reveal>
      </div>
    </div>
  );
}

/* ---------------- Pricing ---------------- */

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function CycleSwitch({ cycle, setCycle }: { cycle: Cycle; setCycle: (c: Cycle) => void }) {
  const save = yearlySaving(plans[1]!);
  return (
    <div className="relative flex h-12 rounded-full bg-[var(--l-paper)] p-1 shadow-[0_0_0_1px_var(--l-hair)]" role="group" aria-label="Billing cycle">
      <motion.span aria-hidden className="ql-ink absolute bottom-1 top-1 w-[calc(50%-4px)] rounded-full" animate={{ x: cycle === "monthly" ? 0 : "100%" }} transition={{ type: "spring", stiffness: 420, damping: 34 }} />
      {(["monthly", "yearly"] as const).map((c) => (
        <button key={c} type="button" aria-pressed={cycle === c} onClick={() => setCycle(c)}
          className={`relative z-[1] flex w-[150px] items-center justify-center gap-1.5 rounded-full text-[15px] font-semibold capitalize transition-colors duration-300 ${cycle === c ? "text-white night:text-[#0d1210]" : "text-[var(--l-mute)]"}`}>
          {c}{c === "yearly" && <span className={`text-[12px] font-semibold ${cycle === c ? "text-[var(--l-spark)] night:text-[#0a7a54]" : "text-[var(--l-green)]"}`}>−{save}%</span>}
        </button>
      ))}
    </div>
  );
}

const FACTS = ["One flat price a month", "Your clients never pay to use it", "In rupees, plus 18% GST"];

export function Pricing({ compareLink = true }: { compareLink?: boolean }) {
  const [cycle, setCycle] = useState<Cycle>("monthly");
  return (
    <div id="pricing" className="ql-wrap ql-pad scroll-mt-10">
      <div className="flex flex-col items-center gap-10">
        <SectionHead center eyebrow="Pricing" title="Simple plans." accent="Fixed prices." lead="Start free with your first three clients. Upgrade when the work grows." className="mx-auto" />
        <Reveal delay={0.12}><CycleSwitch cycle={cycle} setCycle={setCycle} /></Reveal>
      </div>

      <div className="mx-auto mt-12 grid max-w-[1120px] gap-4 lg:grid-cols-3 lg:items-stretch">
        {plans.map((p, i) => {
          const pro = p.id === "pro";
          const price = cycle === "monthly" ? p.monthly : p.yearly;
          return (
            /* Double border, like the app's .widget. Pro is a grainy deep-blue card with a lit rim. */
            <Reveal key={p.id} delay={0.06 * i} className={`ql-shell flex ${pro ? "ql-shell-blue lg:-my-3" : ""}`} style={{ "--sh-r": "32px", "--sh-p": pro ? "5px" : "7px" } as CSSProperties}>
              <div className={`ql-grain flex w-full flex-col p-6 sm:p-7 ${pro ? "ql-inner-blue ql-dk rounded-[27px]" : "ql-inner"}`}>
                <div className="flex items-center justify-between">
                  <h3 className="text-[20px] font-semibold tracking-[-0.03em]">{p.name}</h3>
                  {pro && <span className="ql-tag ql-tag-glass">Recommended</span>}
                </div>
                <p className={`mt-1 text-[14px] ${pro ? "text-white/70" : "text-[var(--l-mute)]"}`}>{p.tag}</p>
                <p className="mt-7 flex items-baseline gap-1.5">
                  <motion.span key={`${p.id}-${cycle}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }}
                    className="ql-num text-[46px] font-semibold leading-none tracking-[-0.05em]">{inr(price)}</motion.span>
                  <span className={`text-[14px] ${pro ? "text-white/70" : "text-[var(--l-mute)]"}`}>{price ? (cycle === "monthly" ? "/ month" : "/ year") : "forever"}</span>
                </p>
                <ul className={`mt-7 flex flex-col gap-2.5 border-t pt-5 text-[15px] ${pro ? "border-white/15 text-white/90" : "border-[var(--l-hair)]"}`}>
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <Check className={`mt-0.5 h-4 w-4 shrink-0 ${pro ? "text-[#a8e6ff]" : "text-[var(--l-green)]"}`} />{f}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-8">
                  {pro ? <CtaButton className="w-full justify-between">Start with Pro</CtaButton>
                    : <Link href="/signup" className="ql-ghost ql-ghost-light w-full justify-center !bg-[var(--l-bg)]">{p.monthly ? `Start with ${p.name}` : "Start free"}</Link>}
                </div>
              </div>
            </Reveal>
          );
        })}
      </div>

      <ul className="mx-auto mt-8 flex max-w-[1120px] flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[14px] text-[var(--l-mute)]">
        {FACTS.map((f) => <li key={f} className="flex items-center gap-2"><Check className="h-4 w-4 text-[var(--l-green)]" />{f}</li>)}
      </ul>
      {compareLink && (
        <p className="mt-6 text-center">
          <Link href="/pricing" className="inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold text-[var(--l-ink)] underline-offset-4 hover:underline">Compare every plan <ArrowRight className="h-4 w-4" /></Link>
        </p>
      )}
    </div>
  );
}

/* ---------------- Compare (the /pricing page) ---------------- */

type Cell = string | boolean;
const COMPARE: [string, Cell, Cell, Cell][] = [
  ["Active clients", "3", "Unlimited", "Unlimited"],
  ["Projects", "2 at a time", "Unlimited", "Unlimited"],
  ["Documents & invoices with GST", true, true, true],
  ["Client portal & welcome kit", false, true, true],
  ["Connections & automations", false, true, true],
  ["Meeting scheduler", false, true, true],
  ["Lee answers a month", "20", "500", "2,000"],
  ["Teammates", false, false, "Up to 10"],
  ["Roles, access & view-as", false, false, true],
  ["Shared pipeline and inbox", false, false, true],
];

function Mark({ v, pro }: { v: Cell; pro?: boolean }) {
  if (v === true) return <Check aria-label="Included" className={`mx-auto h-[18px] w-[18px] ${pro ? "text-[#2563eb] night:text-[#8fc4ff]" : "text-[var(--l-green)]"}`} />;
  if (v === false) return <Minus aria-label="Not included" className="mx-auto h-[18px] w-[18px] text-[var(--l-soft)]" />;
  return <span className="ql-num font-medium">{v}</span>;
}

export function Compare() {
  return (
    <div id="compare" className="ql-wrap ql-pad scroll-mt-10">
      <SectionHead center eyebrow="Compare" title="Every plan," accent="side by side." className="mx-auto" />
      <Reveal delay={0.1} className="ql-shell mx-auto mt-12 max-w-[960px]" style={{ "--sh-r": "30px", "--sh-p": "6px" } as CSSProperties}>
        <div className="ql-inner overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-[15px]">
            <caption className="sr-only">What each Quicklee plan includes</caption>
            <thead>
              <tr className="border-b border-[var(--l-hair)]">
                <th scope="col" className="px-5 py-4 text-[13px] font-medium text-[var(--l-mute)]">Feature</th>
                {plans.map((p) => (
                  <th key={p.id} scope="col" className="px-4 py-4 text-center">
                    <span className="block text-[17px] font-semibold tracking-[-0.02em]">{p.name}</span>
                    <span className="ql-num block text-[13px] font-medium text-[var(--l-mute)]">{p.monthly ? `${inr(p.monthly)} / month` : "Free"}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARE.map(([label, ...cells]) => (
                <tr key={label} className="border-b border-[var(--l-hair)] last:border-0">
                  <th scope="row" className="px-5 py-3.5 font-medium">{label}</th>
                  {cells.map((v, i) => <td key={i} className={`px-4 py-3.5 text-center ${i === 1 ? "bg-[#2563eb]/[0.04] night:bg-[#8fc4ff]/[0.06]" : ""}`}><Mark v={v} pro={i === 1} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Reveal>
      <p className="mt-6 text-center text-[14px] text-[var(--l-mute)]">Prices in rupees, plus 18% GST. Yearly billing saves {yearlySaving(plans[1]!)}%.</p>
    </div>
  );
}

/* ---------------- FAQ ---------------- */

export function Faq() {
  return (
    <div id="faq" className="ql-wrap ql-pad scroll-mt-10">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
        <SectionHead eyebrow="FAQ" title="Good" accent="questions." />
        <Reveal delay={0.1} className="flex flex-col">
          {FAQ.map(([q, a]) => (
            <details key={q} className="ql-faq group border-b border-[var(--l-hair)] first:border-t">
              <summary className="flex min-h-[64px] items-center justify-between gap-6 py-4 text-[clamp(17px,1.4vw,20px)] font-semibold tracking-[-0.025em]">
                {q}
                <span className="ql-plus grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--l-paper)] shadow-[0_0_0_1px_var(--l-hair)]"><Plus className="h-4 w-4" /></span>
              </summary>
              <p className="-mt-1 max-w-[56ch] pb-5 text-[16px] leading-relaxed text-[var(--l-mute)]">{a}</p>
            </details>
          ))}
        </Reveal>
      </div>
    </div>
  );
}
