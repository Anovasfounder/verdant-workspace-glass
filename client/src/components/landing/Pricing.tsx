"use client";

import { motion } from "framer-motion";
import { Check } from "lucide-react";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { GST, plans, withGst, yearlySaving, type Cycle } from "@/data/settings";
import { Reveal } from "./kit";

const inr = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;

function CycleSwitch({ cycle, setCycle }: { cycle: Cycle; setCycle: (c: Cycle) => void }) {
  const save = yearlySaving(plans[1]!);
  return (
    <div className="relative flex h-12 rounded-full bg-[var(--l-paper)] p-1 shadow-[0_0_0_1px_var(--l-hair)]" role="group" aria-label="Billing cycle">
      <motion.span aria-hidden className="ql-ink absolute bottom-1 top-1 w-[calc(50%-4px)] rounded-full" animate={{ x: cycle === "monthly" ? 0 : "100%" }} transition={{ type: "spring", stiffness: 420, damping: 34 }} />
      {(["monthly", "yearly"] as const).map((c) => (
        <button key={c} type="button" aria-pressed={cycle === c} onClick={() => setCycle(c)}
          className={`relative z-[1] flex w-[min(150px,41vw)] items-center justify-center gap-1.5 rounded-full text-[15px] font-semibold capitalize transition-colors duration-300 ${cycle === c ? "text-white night:text-[#0d1210]" : "text-[var(--l-mute)]"}`}>
          {c}{c === "yearly" && <span className={`text-[12px] font-semibold ${cycle === c ? "text-[var(--l-spark)] night:text-[#0a7a54]" : "text-[var(--l-green)]"}`}>−{save}%</span>}
        </button>
      ))}
    </div>
  );
}

export function Pricing() {
  const [cycle, setCycle] = useState<Cycle>("monthly");
  const annual = cycle === "yearly";

  return (
    <>
      <div className="mt-8 flex justify-center">
        <CycleSwitch cycle={cycle} setCycle={setCycle} />
      </div>
      <div className="mx-auto mt-10 grid max-w-[480px] gap-5 lg:max-w-[1120px] lg:grid-cols-3">
        {plans.map((plan, i) => {
          const pro = plan.id === "pro";
          const total = plan[cycle];
          const monthly = annual ? total / 12 : total;
          const muted = pro ? "text-[#f4ddcb]" : "text-[var(--l-mute)]";
          return (
            <Reveal key={plan.id} delay={0.06 * i} className={`ql-shell flex min-w-0 ${pro ? "ql-shell-pro" : ""}`}
              style={{ "--sh-r": "32px", "--sh-p": pro ? "2px" : "7px" } as CSSProperties}>
              <div className={`ql-grain flex w-full flex-col ${pro ? "ql-inner-pro rounded-[30px] p-[29px] sm:p-[33px]" : "ql-inner p-6 sm:p-7"}`}>
                <div className="flex items-center justify-between">
                  <h2 className="text-[21px] font-semibold tracking-[-0.03em]">{plan.name}</h2>
                  {pro && <span className="ql-tag">Recommended</span>}
                </div>
                <p aria-live="polite" className="mt-6 flex flex-wrap items-baseline gap-2">
                  <span className="ql-num text-[clamp(36px,3.6vw,48px)] font-semibold leading-none tracking-[-0.05em]">{inr(monthly)}</span>
                  <span className={`text-sm ${muted}`}>{total ? "/ month" : "forever"}</span>
                </p>
                <p className={`mt-4 text-[15px] ${muted}`}>{plan.tag}</p>
                <Link href="/signup" className={`ql-ghost mt-6 w-full ${pro ? "" : "ql-ghost-light !bg-[var(--l-bg)]"}`}>
                  {total ? `Start with ${plan.name}` : "Start free"}
                </Link>
                <div className={`mt-3 min-h-10 text-center text-[13px] leading-5 ${muted}`}>
                  {total ? (
                    <>
                      <p>Billed {inr(total)} {annual ? "yearly" : "monthly"} + GST</p>
                      <p>{inr(withGst(total))} including GST</p>
                    </>
                  ) : <p>No subscription charges</p>}
                </div>
                <h3 className={`mt-6 border-t pt-6 text-[15px] font-semibold ${pro ? "border-white/20" : "border-[var(--l-hair)]"}`}>
                  {plan.name} includes
                </h3>
                <ul className="mt-4 flex flex-col gap-3 text-[14px]">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <Check aria-hidden className={`mt-0.5 h-4 w-4 shrink-0 ${pro ? "text-[#ffdab2]" : "text-[var(--l-green)]"}`} />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          );
        })}
      </div>
      <p className="mt-7 text-center text-sm text-[var(--l-mute)]">
        Paid plans include {GST * 100}% GST in the billing total. Yearly billing saves you {plans.filter(p => p.monthly).map(p => `${inr(p.monthly * 12 - p.yearly)} on ${p.name}`).join(" and ")} before GST.
      </p>
    </>
  );
}
