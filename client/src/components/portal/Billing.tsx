import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Check, CircleCheck, Download, Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { billingAction, cancelRenewalAction, confirmPlanAction, startPlanAction } from "@/app/actions/billing";
import { storageUsedAction } from "@/app/actions/project-files";
import { GlossIcon } from "@/components/brand/GlossIcon";
import { choice, planOf, type BillingState, type CurrentPlan } from "@/data/billing";
import { GST_NOTE, GST_REGISTERED, SITE_PLANS, YEAR_MONTHS, chargeOf, yearlyTotal, type Audience, type Cycle, type SitePlan } from "@/data/pricing";
import { demoPayments } from "@/data/settings";
import { fileSize } from "@/lib/project-files";
import { payWithRazorpay } from "@/lib/razorpay-checkout";
import { subscriptionStore } from "@/lib/session";
import { usesServerData } from "@/lib/store";
import { GhostBtn, InkBtn, Modal, inr } from "./Forms";
import { Segmented, Widget, springy } from "./Widgets";

/**
 * Settings → Plan & billing: the workspace's own Quicklee plan. Real workspaces pay through
 * Razorpay (src/server/billing.ts); /demo switches a sample plan in the browser.
 */
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0 })}`;
const storageBytes = (p: SitePlan) => {
  const m = p.features.map((f) => /^(\d+) (GB|TB) storage$/.exec(f)).find(Boolean);
  return m ? Number(m[1]) * (m[2] === "TB" ? 1e12 : 1e9) : 0;
};

/** Where a period bought now would end. Mirrors app.billing_apply: days left on the same plan are added on. */
function until(cur: CurrentPlan | null, plan: string, cycle: Cycle) {
  const d = new Date(cur?.plan === plan ? Math.max(Date.now(), new Date(cur.ends).getTime()) : Date.now());
  d.setMonth(d.getMonth() + (cycle === "monthly" ? 1 : 12));
  return d.toISOString();
}

/**
 * The plan cards and the payment itself, for Plan & billing and for the "plan ended" screen
 * (`lapsed`: the plan that ran out; Starter is then left out).
 */
export function PlanPicker({ s, live, lapsed, onToast, onChange }: { s: BillingState | null | undefined; live: boolean; lapsed?: { plan: string; cycle: Cycle }; onToast: (m: string) => void; onChange?: (() => Promise<unknown>) | undefined }) {
  const cur = s?.current ?? null;
  const plan = planOf(cur?.plan ?? lapsed?.plan ?? "starter");
  const [who, setWho] = useState<Audience | null>(null);
  const [cycle, setCycle] = useState<Cycle>(lapsed?.cycle ?? "monthly");
  const [pick, setPick] = useState<SitePlan | null>(null);
  const [busy, setBusy] = useState(false);
  const audience = who ?? (SITE_PLANS.agency.some((p) => p.id === plan.id) ? "agency" : "freelancer");
  const cards = SITE_PLANS[audience].filter((p) => !lapsed || p.monthly);

  const buy = async (p: SitePlan) => {
    setBusy(true);
    try {
      if (!live) {
        const renews = new Date(); renews.setMonth(renews.getMonth() + (cycle === "monthly" ? 1 : 12));
        subscriptionStore.set(() => ({ plan: p.id, cycle, renews: renews.toISOString().slice(0, 10) }));
        onToast(`You're on ${p.name} · ${cycle}`);
        return setPick(null);
      }
      const started = await startPlanAction({ plan: p.id, cycle });
      if ("error" in started) return onToast(started.error);
      setPick(null);
      const paid = await payWithRazorpay(started.checkout, `${p.name} · ${cycle}`);
      if (!paid) return onToast("Payment window closed");
      const ok = await confirmPlanAction(paid);
      await onChange?.();
      onToast(ok ? `You're on ${p.name}` : "Payment received. Your plan will switch on in a few minutes.");
    } catch {
      onToast("Something went wrong. Check your payments here before trying again.");
      void onChange?.();
    } finally { setBusy(false); }
  };
  return (
    <>
      <section className="rise-in" style={{ animationDelay: "0.1s" }}>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3 px-1">
          <div>
            <p className="type-headline">Plans</p>
            <p className="type-footnote text-muted-foreground">{GST_NOTE}.{s?.test ? " Test mode: no real money moves." : s && !s.open ? " Paid plans open soon." : s && !s.owner ? " Only the workspace owner can change the plan." : ""}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Segmented id="billing-who" size="sm" value={audience} onChange={setWho} items={[{ id: "freelancer", label: "Freelancer" }, { id: "agency", label: "Agency" }]} />
            <Segmented id="billing-cycle" size="sm" value={cycle} onChange={setCycle} items={[{ id: "monthly", label: "Monthly" }, { id: "yearly", label: `Yearly · ${12 - YEAR_MONTHS} months free` }]} />
          </div>
        </div>
        <div className={`grid grid-cols-[minmax(0,1fr)] gap-4 ${cards.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
          {cards.map((p) => {
            const amt = cycle === "monthly" ? p.monthly : yearlyTotal(p);
            const what = s ? choice(cur, p.id, cycle) : "wait";
            return (
              <div key={p.id} className={`widget flex ${p.pick ? "ring-2 ring-ink" : ""}`}>
                <div className="widget-inner flex flex-1 flex-col p-5">
                  <p className="type-headline">{p.name}</p>
                  <p className="type-footnote text-muted-foreground">{p.tag}</p>
                  <p className="mt-4"><span className="display-num text-[34px] leading-none">{inr(amt)}</span><span className="type-footnote text-muted-foreground"> / {cycle === "monthly" ? "month" : "year"}</span></p>
                  <p className="type-footnote h-5 text-muted-foreground">{GST_REGISTERED && amt ? `${rupees(chargeOf(p, cycle))} with GST` : ""}</p>
                  {p.base && <p className="type-footnote mt-4 font-medium text-muted-foreground">{p.base}</p>}
                  <ul className="mt-3 flex-1 space-y-2">
                    {p.features.map((f) => <li key={f} className="type-subhead flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={2.6} />{f}</li>)}
                  </ul>
                  <div className="mt-5">
                    {what === "current" ? <span className="type-callout flex h-11 items-center justify-center gap-1.5 rounded-[10px] bg-foreground/[0.06] font-medium text-muted-foreground"><CircleCheck className="h-4 w-4" />Current plan</span>
                      : what === "wait" ? <span className="type-footnote flex h-11 items-center justify-center rounded-[10px] bg-foreground/[0.06] px-3 text-center font-medium text-muted-foreground">{cur ? `From ${fmtDate(cur.ends)}` : "…"}</span>
                      : <InkBtn full disabled={busy || !s?.open || !s.owner} onClick={() => setPick(p)}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : what === "renew" || lapsed?.plan === p.id ? `Renew ${p.name}` : p.id === plan.id ? `Switch to ${cycle}` : lapsed ? `Choose ${p.name}` : `Upgrade to ${p.name}`}</InkBtn>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <AnimatePresence>
        {pick && s && (
          <Modal label="Confirm plan" title={`Quicklee ${pick.name}`} sub={cycle === "monthly" ? "One month" : "Twelve months"} icon={<ArrowUpRight />} onClose={() => { if (!busy) setPick(null); }}
            footer={<><GhostBtn disabled={busy} onClick={() => setPick(null)}>Cancel</GhostBtn><span className="flex-1" /><InkBtn disabled={busy} onClick={() => void buy(pick)}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : `Pay ${rupees(chargeOf(pick, cycle))}`}</InkBtn></>}>
            <div className="space-y-4">
              <ul className="form-field divide-y divide-[var(--hairline)] px-4">
                {[["Plan", `${pick.name} · ${cycle}`], ...(GST_REGISTERED ? [["GST (18%)", rupees(chargeOf(pick, cycle) - (cycle === "monthly" ? pick.monthly : yearlyTotal(pick)) * 100)]] : []), ["Total today", rupees(chargeOf(pick, cycle))], ...(cycle === "monthly" && s.autopay ? [["After that", "Renews every month until you turn it off"]] : [["Works until", fmtDate(until(cur, pick.id, cycle))], ["After that", "Renew to keep going. Nothing is charged by itself."]])]
                  .map(([k, v]) => <li key={k} className="type-callout flex justify-between gap-3 py-3"><span className="text-muted-foreground">{k}</span><span className="text-right font-medium">{v}</span></li>)}
              </ul>
              {cur && cur.plan !== pick.id && <p className="type-footnote text-muted-foreground">{pick.name} starts as soon as you pay, at its full price. Unused days on {plan.name} aren’t credited{cur.renews ? ", and it stops renewing" : ""}.</p>}
              {live && <p className="type-footnote text-muted-foreground">You pay in Razorpay’s window. Quicklee never sees your card or UPI details. See our <a href="/refunds" target="_blank" className="underline underline-offset-2">refund policy</a>.</p>}
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </>
  );
}

export function Billing({ onToast }: { onToast: (m: string) => void }) {
  const live = usesServerData();
  const demo = subscriptionStore.use();
  const [loaded, setLoaded] = useState<BillingState | null | undefined>(undefined);
  const [stored, setStored] = useState<number | null>(null);
  const [stopping, setStopping] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => billingAction().then((s) => { setLoaded(s); return s; }, () => { setLoaded(null); return null; }), []);
  useEffect(() => { if (live) { void refresh(); void storageUsedAction().then(setStored, () => {}); } }, [live, refresh]);

  const sample: BillingState = {
    owner: true, open: true, autopay: false, test: false, payments: demoPayments,
    current: planOf(demo.plan).monthly ? { id: "order_demo", plan: demo.plan, cycle: demo.cycle, status: "active", ends: demo.renews, amount: chargeOf(planOf(demo.plan), demo.cycle), renews: false } : null,
  };
  const s = live ? loaded : sample;
  const cur = s?.current ?? null;
  const plan = planOf(cur?.plan ?? "starter");
  const limit = storageBytes(plan), used = live ? stored : 3.2e9;
  const pct = used === null ? 0 : Math.min(100, (used / limit) * 100);

  const stop = async () => {
    setBusy(true);
    const ok = live ? await cancelRenewalAction().catch(() => false) : true;
    if (live) await refresh(); else subscriptionStore.set((v) => ({ ...v, plan: "starter" }));
    setBusy(false); setStopping(false);
    onToast(ok ? "Renewal turned off" : "Couldn't turn off renewal. Try again.");
  };

  const status = s === undefined ? "Loading your plan…"
    : s === null ? "Couldn't load your plan. Close Settings and open it again."
    : !cur ? "Free · upgrade any time"
    : `${rupees(cur.amount)} / ${cur.cycle === "monthly" ? "month" : "year"} · ${cur.renews ? "renews" : "works until"} ${fmtDate(cur.ends)}`;

  return (
    <div className="gap-s flex flex-col">
      <div className="gap-s grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12">
        <Widget i={0} className="lg:col-span-7" innerClassName="p-pad">
          <div className="flex items-start gap-4">
            <GlossIcon name="wallet" className="!h-14 !w-14" />
            <div className="min-w-0 flex-1">
              <p className="type-footnote font-medium uppercase tracking-[0.1em] text-muted-foreground">Current plan</p>
              <p className="mt-1 text-[clamp(26px,1.2vw+10px,40px)] font-semibold leading-none tracking-[-0.03em]">{s ? `Quicklee ${plan.name}` : "Quicklee"}</p>
              <p className="type-subhead mt-2 text-muted-foreground">{status}</p>
            </div>
          </div>
          {cur && ["pending", "halted"].includes(cur.status) && (
            <div className="form-field type-callout mt-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <span>The last payment didn’t go through.</span>
              {cur.fix && <a href={cur.fix} target="_blank" rel="noopener noreferrer" className="capsule type-footnote flex h-8 items-center px-3 font-medium">Fix payment</a>}
            </div>
          )}
          {s && (
            <div className="mt-6">
              <div className="type-footnote flex justify-between"><span className="text-muted-foreground">Storage</span><span className="font-semibold tabular-nums">{used === null ? "…" : fileSize(used)} / {fileSize(limit)}</span></div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-foreground/[0.08]">
                <motion.div className={`h-full rounded-full ${pct > 85 ? "bg-destructive" : "bg-ink"}`} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ ...springy, delay: 0.2 }} />
              </div>
            </div>
          )}
          {cur?.renews && s?.owner && <button type="button" onClick={() => setStopping(true)} className="type-footnote mt-5 font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground">Turn off renewal</button>}
        </Widget>
        <Widget i={1} className="lg:col-span-5" innerClassName="p-5">
          <p className="type-headline">Payments</p>
          {s?.payments.length ? (
            <ul className="mt-2 max-h-64 overflow-y-auto">
              {s.payments.map((b) => (
                <li key={b.id} className="flex items-center gap-3 border-b border-[var(--hairline)] py-2.5 last:border-0">
                  <div className="min-w-0 flex-1"><p className="type-callout truncate font-medium">{planOf(b.plan).name} · {b.cycle}</p><p className="type-footnote truncate text-muted-foreground">{fmtDate(b.at)} · {b.id}</p></div>
                  <span className="type-callout font-semibold tabular-nums">{rupees(b.amount)}</span>
                  {b.receipt && <a href={b.receipt} target="_blank" rel="noopener noreferrer" aria-label={`Receipt for ${b.id}`} className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted"><Download className="h-4 w-4" /></a>}
                </li>
              ))}
            </ul>
          ) : <p className="type-subhead mt-2 text-muted-foreground">{s === undefined ? "Loading…" : s === null ? "Couldn't load payments." : "Nothing paid yet."}</p>}
        </Widget>
      </div>

      <PlanPicker s={s} live={live} onToast={onToast} onChange={live ? refresh : undefined} />

      <AnimatePresence>
        {stopping && cur && (
          <Modal label="Turn off renewal" title="Turn off renewal?" sub={`${plan.name} stays until ${fmtDate(cur.ends)}`} icon={<CircleCheck />} onClose={() => { if (!busy) setStopping(false); }}
            footer={<><GhostBtn disabled={busy} onClick={() => setStopping(false)}>Keep renewing</GhostBtn><span className="flex-1" /><InkBtn disabled={busy} onClick={() => void stop()}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Turn off"}</InkBtn></>}>
            <p className="type-callout text-muted-foreground">You won’t be charged again. When the paid time ends, the workspace pauses until you renew. Nothing is deleted.</p>
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
}
