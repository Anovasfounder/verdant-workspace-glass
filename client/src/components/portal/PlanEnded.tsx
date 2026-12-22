"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { billingAction } from "@/app/actions/billing";
import { signOut } from "@/app/auth/actions";
import { GlossIcon } from "@/components/brand/GlossIcon";
import { RENEW_DAYS, planOf, type BillingState, type PlanStatus } from "@/data/billing";
import { navigateSheet } from "@/lib/navigate-sheet";
import { PlanPicker } from "./Billing";
import { GhostBtn, InkBtn, intent } from "./Forms";
import { PlanPass } from "./PlanPass";
import { Toast } from "./Widgets";

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/**
 * What opens instead of the workspace once the paid time has run out (the server sends no workspace
 * data with it). The owner pays here; a teammate is told to ask them. Opens by itself once paid.
 */
export function PlanEnded({ plan, seed }: { plan: PlanStatus; seed: string }) {
  const [s, setS] = useState<BillingState | null | undefined>(undefined);
  const [msg, setMsg] = useState<string | null>(null);
  const name = planOf(plan.plan).name;
  const check = useCallback(async () => {
    const next = await billingAction().catch(() => null);
    if (next?.current) window.location.reload();
    else setS((old) => next ?? old ?? null);
  }, []);
  // Also catches a payment confirmed late by Razorpay, or the owner renewing on another screen.
  useEffect(() => { void check(); const t = setInterval(() => void check(), 20_000); return () => clearInterval(t); }, [check]);
  return (
    <main className="grid min-h-dvh place-items-center px-4 pb-10 pt-[72px] sm:px-6 sm:pt-10">
      <div role="dialog" aria-labelledby="plan-ended" className={`pop-glass w-full rounded-[28px] p-5 text-foreground sm:p-8 ${plan.owner ? "max-w-[1040px]" : "max-w-[520px]"}`}>
        <div className="flex flex-col items-center text-center">
          <div className="w-full max-w-[420px]"><PlanPass plan={plan.plan} cycle={plan.cycle} until={plan.ends} seed={seed} ended compact /></div>
          <h1 id="plan-ended" className="mt-4 text-[clamp(26px,3vw,38px)] font-semibold leading-tight tracking-[-0.03em]">{plan.owner ? `Renew ${name} to keep going` : "This workspace is paused"}</h1>
          <p className="type-callout mt-2 max-w-[52ch] text-muted-foreground">
            {plan.owner ? `Your plan ended on ${fmtDate(plan.ends)}. Your work is safe and opens again as soon as you renew. Your clients can still open their portals.`
              : `Its ${name} plan ended on ${fmtDate(plan.ends)}. Ask the workspace owner to renew; this page opens by itself when they do.`}
          </p>
        </div>
        {plan.owner && (
          <div className="mt-8">
            {s === null ? <p className="type-callout text-center text-muted-foreground">Couldn’t load the plans. Trying again…</p>
              : <PlanPicker s={s} live lapsed={plan} onToast={setMsg} onChange={check} />}
          </div>
        )}
        <div className="type-footnote mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-muted-foreground">
          <a href="/contact" className="underline underline-offset-4 hover:text-foreground">Need help?</a>
          <button type="button" onClick={() => void signOut()} className="underline underline-offset-4 hover:text-foreground">Sign out</button>
        </div>
      </div>
      <Toast msg={msg} onDone={() => setMsg(null)} />
    </main>
  );
}

/** While the workspace is open: reminds the owner once a day near the end, and switches to PlanEnded when time runs out. */
export function PlanWatch({ plan }: { plan: PlanStatus }) {
  useEffect(() => {
    if (plan.renews) return;
    const ends = new Date(plan.ends).getTime();
    // Once per end date: a computer whose clock runs ahead must not keep reloading.
    const tick = () => {
      if (Date.now() < ends || sessionStorage.getItem("quicklee-plan-end") === plan.ends) return;
      sessionStorage.setItem("quicklee-plan-end", plan.ends);
      window.location.reload();
    };
    const t = setInterval(tick, 30_000);
    const days = Math.ceil((ends - Date.now()) / 86_400_000);
    const key = "quicklee-renew-reminder", today = new Date().toDateString();
    if (plan.owner && days > 0 && days <= RENEW_DAYS && localStorage.getItem(key) !== today) {
      const name = planOf(plan.plan).name;
      toast.custom((id) => {
        const close = () => { localStorage.setItem(key, today); toast.dismiss(id); };
        return (
          <div role="alertdialog" aria-label={`${name} is ending`} className="pop-glass w-full rounded-[28px] p-4 text-foreground">
            <div className="flex items-start gap-3">
              <GlossIcon name="wallet" className="!h-10 !w-10" />
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="type-callout font-semibold leading-snug">{days === 1 ? `${name} ends within a day` : `${name} ends in ${days} days`}</p>
                <p className="type-footnote mt-0.5 text-muted-foreground">Renew by {fmtDate(plan.ends)}. The days you have left are added on.</p>
              </div>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <GhostBtn onClick={close}>Later</GhostBtn>
              <InkBtn onClick={() => { close(); intent.set("settings:plan"); navigateSheet("settings", { replace: false }); }}>Renew</InkBtn>
            </div>
          </div>
        );
      }, { id: "plan-ending", duration: Infinity });
    }
    return () => clearInterval(t);
  }, [plan]);
  return null;
}
