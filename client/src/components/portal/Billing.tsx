import { setBusiness, useServices } from "@/lib/business";
import { ServicePicker } from "./ServicePicker";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Building2, Check, CircleCheck, Download, Loader2, Sparkles, Ticket, Users, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { becomeAgencyAction, billingAction, cancelRenewalAction, checkCouponAction, confirmWhopAction, startWhopAction } from "@/app/actions/billing";
import { cleanCoupon } from "@/data/coupons";
import { planUsageAction } from "@/app/actions/project-files";
import { audienceOf, choice, gbLabel, isAgencyPlan, planForTeam, planOf, recommend, type Advice, type BillingState, type CurrentPlan, type Usage } from "@/data/billing";
import { TEAM_SIZES } from "@/data/onboarding";
import { GST_NOTE, GST_REGISTERED, SITE_PLANS, YEAR_MONTHS, chargeOf, yearlyTotal, type Audience, type Cycle, type SitePlan } from "@/data/pricing";
import { demoPayments } from "@/data/settings";
import { passSeed, setPlanBadge } from "@/lib/plan-badge";
import { fileSize } from "@/lib/project-files";
import { usePurchase, type PurchaseResult } from "@/lib/use-purchase";
import { PlanResult } from "./PlanResult";
import { clientsStore, membersStore, projectsStore, subscriptionStore, useSession } from "@/lib/session";
import { usesServerData } from "@/lib/store";
import { Chips, GhostBtn, InkBtn, Label, Modal, Options, fieldCls, inr } from "./Forms";
import { PlanPass } from "./PlanPass";
import { Segmented, Widget, springy } from "./Widgets";

/**
 * Settings → Plan & billing: the workspace's own Quicklee plan. Real workspaces pay through
 * Razorpay (src/server/billing.ts); /demo switches a sample plan in the browser.
 * Freelancers see freelancer plans and a separate way into Agency; agencies see agency plans.
 */
const DAY = 86_400_000;
/** The Whop purchase being paid, kept in this browser while the page is on Whop. */
const WHOP_KEY = "ql_whop_purchase";
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0 })}`;
const priceOf = (p: SitePlan, cycle: Cycle) => (cycle === "monthly" ? p.monthly : yearlyTotal(p));

/** Where a period bought now would end. Mirrors app.billing_apply: days left on the same plan are added on. */
function until(cur: CurrentPlan | null, plan: string, cycle: Cycle) {
  const d = new Date(cur?.plan === plan ? Math.max(Date.now(), new Date(cur.ends).getTime()) : Date.now());
  d.setMonth(d.getMonth() + (cycle === "monthly" ? 1 : 12));
  return d.toISOString();
}

/** Why the buy buttons are off, if they are. */
const blocked = (s: BillingState | null | undefined) => (!s ? "…" : !s.open ? "Paid plans open soon." : !s.owner ? "Only the workspace owner can change the plan." : null);

/**
 * The plan cards and the payment itself, for Plan & billing and for the "plan ended" screen
 * (`lapsed`: the plan that ran out; Starter is then left out). Shows one audience's plans only.
 */
export function PlanPicker({ s, live, lapsed, audience: forced, advice, onCheckout, onChange }: { s: BillingState | null | undefined; live: boolean; lapsed?: { plan: string; cycle: Cycle }; audience?: Audience; advice?: Advice | null; onCheckout?: (active: boolean) => void; onChange?: (() => Promise<unknown>) | undefined }) {
  const session = useSession();
  const cur = s?.current ?? null;
  const plan = planOf(cur?.plan ?? lapsed?.plan ?? "starter");
  const audience = forced ?? audienceOf(session?.kind, plan.id);
  const [cycle, setCycle] = useState<Cycle>(lapsed?.cycle ?? cur?.cycle ?? "monthly");
  const [pick, setPick] = useState<SitePlan | null>(null);
  const [coupon, setCoupon] = useState<Coupon | null>(null);
  // Whop (paying from outside India): the page goes to Whop and comes back to /?sheet=settings&whop=1.
  const [whopBusy, setWhopBusy] = useState(false);
  const [whopError, setWhopError] = useState("");
  const [back, setBack] = useState<PurchaseResult | null>(null);
  useEffect(() => {
    if (!live) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has("whop")) return;
    url.searchParams.delete("whop");
    window.history.replaceState(window.history.state, "", url);
    let saved: { id: string; plan: string; cycle: Cycle; amount: number; mode: "test" | "live" } | null = null;
    try { saved = JSON.parse(localStorage.getItem(WHOP_KEY) ?? "null"); } catch { /* nothing saved */ }
    if (!saved?.id) return;
    const base: PurchaseResult = { status: "pending", plan: planOf(saved.plan), cycle: saved.cycle, amount: saved.amount, purchase: saved.id, mode: saved.mode };
    setBack(base);
    let stop = false;
    void (async () => {
      for (let i = 0; i < 8 && !stop; i++) {
        if (await confirmWhopAction(saved.id).catch(() => false)) {
          localStorage.removeItem(WHOP_KEY);
          if (!stop) setBack({ ...base, status: "active" });
          return;
        }
        await new Promise((r) => setTimeout(r, 5000));
      }
    })();
    return () => { stop = true; };
  }, [live]);
  const payWithWhop = async (p: SitePlan) => {
    setWhopBusy(true); setWhopError("");
    const r = await startWhopAction({ plan: p.id, cycle, ...(coupon && { coupon: coupon.code }) }).catch(() => ({ error: "Couldn't open Whop's payment page. Try again." }));
    if ("error" in r) { setWhopBusy(false); setWhopError(r.error); return; }
    localStorage.setItem(WHOP_KEY, JSON.stringify({ id: r.id, plan: p.id, cycle, amount: coupon?.amount ?? chargeOf(p, cycle), mode: s?.test ? "test" : "live" }));
    window.location.assign(r.url);
  };
  const { busy, pay, result, clear } = usePurchase(live);
  // A code is checked for one plan and cycle; picking another drops it.
  useEffect(() => { setCoupon(null); }, [pick?.id, cycle]);
  // Agency workspaces don't get a free plan card: Starter is a one-person plan.
  const cards = SITE_PLANS[audience].filter((p) => p.id !== "starter" || (!lapsed && audience === "freelancer"));
  const highlight = advice?.plan ?? (cur ? null : cards.find((p) => p.pick)?.id);
  const why = blocked(s);

  return (
    <>
      <section className="rise-in" style={{ animationDelay: "0.1s" }}>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3 px-1">
          <div>
            <p className="type-headline">{audience === "agency" ? "Agency plans" : "Plans for freelancers"}</p>
            <p className="type-footnote text-muted-foreground">{GST_NOTE}.{s?.test ? " Test mode: no real money moves." : why && why !== "…" ? ` ${why}` : ""}</p>
          </div>
          <Segmented id="billing-cycle" size="sm" value={cycle} onChange={setCycle} items={[{ id: "monthly", label: "Monthly" }, { id: "yearly", label: `Yearly · ${12 - YEAR_MONTHS} months free` }]} />
        </div>
        <div className={`grid grid-cols-[minmax(0,1fr)] gap-4 ${cards.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
          {cards.map((p) => {
            const amt = priceOf(p, cycle);
            const what = s ? choice(cur, p.id, cycle) : "wait";
            const lit = p.id === highlight;
            return (
              <div key={p.id} className={`widget flex ${lit ? "ring-2 ring-ink" : ""}`}>
                <div className="widget-inner flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div><p className="type-headline">{p.name}</p><p className="type-footnote text-muted-foreground">{p.tag}</p></div>
                    {lit && <span className="shrink-0 rounded-full bg-ink px-2.5 py-1 text-[11px] font-semibold text-ink-foreground">{advice?.plan === p.id ? "Recommended" : "Popular"}</span>}
                  </div>
                  <p className="mt-4"><span className="display-num text-[34px] leading-none">{inr(amt)}</span><span className="type-footnote text-muted-foreground"> / {cycle === "monthly" ? "month" : "year"}</span></p>
                  <p className="type-footnote h-5 text-muted-foreground">{GST_REGISTERED && amt ? `${rupees(chargeOf(p, cycle))} with GST` : ""}</p>
                  {p.base && <p className="type-footnote mt-4 font-medium text-muted-foreground">{p.base}</p>}
                  <ul className="mt-3 flex-1 space-y-2">
                    {p.features.map((f) => <li key={f} className="type-subhead flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={2.6} />{f}</li>)}
                  </ul>
                  <div className="mt-5">
                    {what === "current" ? <span className="type-callout flex h-11 items-center justify-center gap-1.5 rounded-[10px] bg-foreground/[0.06] font-medium"><CircleCheck className="h-4 w-4 text-primary" />Your plan</span>
                      : what === "wait" ? <span className="type-footnote flex h-11 items-center justify-center rounded-[10px] bg-foreground/[0.06] px-3 text-center font-medium text-muted-foreground">{cur ? `Available from ${fmtDate(cur.ends)}` : "…"}</span>
                      : <InkBtn full disabled={busy || !!why} onClick={() => setPick(p)}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : what === "renew" || lapsed?.plan === p.id ? `Renew ${p.name}` : p.id === plan.id ? `Switch to ${cycle}` : lapsed ? `Choose ${p.name}` : `Upgrade to ${p.name}`}</InkBtn>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {back && !result ? (
        <PlanResult result={back} successLabel={lapsed ? "Open workspace" : "Back to billing"}
          onRetry={() => { setBack(null); localStorage.removeItem(WHOP_KEY); }}
          onClose={() => {
            setBack(null);
            if (back.status === "active" && lapsed) window.location.reload();
            else void onChange?.();
          }} />
      ) : result ? (
        <PlanResult result={result} successLabel={lapsed ? "Open workspace" : "Back to billing"}
          onRetry={() => { clear(); onCheckout?.(false); }}
          onClose={() => {
            setPick(null);
            clear();
            onCheckout?.(false);
            if (lapsed && result.status === "active") window.location.reload();
            else void onChange?.();
          }} />
      ) : <AnimatePresence>
        {pick && s && (
          <Modal label="Confirm plan" title={`Quicklee ${pick.name}`} sub={cycle === "monthly" ? "One month" : "Twelve months"} icon={<ArrowUpRight />} onClose={() => { if (!busy) setPick(null); }}
            footer={<><GhostBtn disabled={busy || whopBusy} onClick={() => setPick(null)}>Cancel</GhostBtn><span className="flex-1" />
              {live && s.whop && chargeOf(pick, cycle) > 0 && !(cycle === "monthly" && s.autopay) && (
                <GhostBtn disabled={busy || whopBusy} onClick={() => { onCheckout?.(true); void payWithWhop(pick); }}>{whopBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Card from outside India"}</GhostBtn>
              )}<InkBtn disabled={busy} onClick={() => { onCheckout?.(true); void pay(pick, cycle, coupon); }}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : chargeOf(pick, cycle) ? `Pay ${rupees(coupon?.amount ?? chargeOf(pick, cycle))}` : `Start ${pick.name} free`}</InkBtn></>}>
            <Summary s={s} plan={pick} cycle={cycle} live={live} coupon={coupon} onCoupon={setCoupon} />
            {whopError && <p role="alert" className="type-footnote mt-3 text-destructive">{whopError}</p>}
          </Modal>
        )}
      </AnimatePresence>}
    </>
  );
}

type Coupon = { code: string; label: string; list: number; amount: number };

/** "Have a code?": checks it on the server for this plan and cycle (the price never comes from here). */
function CouponField({ plan, cycle, live, value, onChange }: { plan: SitePlan; cycle: Cycle; live: boolean; value: Coupon | null; onChange: (c: Coupon | null) => void }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (value) return (
    <p className="type-callout flex items-center gap-2 rounded-[12px] bg-primary/10 px-4 py-3">
      <Ticket className="h-4 w-4 shrink-0 text-primary" /><span className="flex-1"><b>{value.code}</b> · {value.label}</span>
      <button type="button" className="grid h-8 w-8 place-items-center rounded-full hover:bg-foreground/[0.06]" aria-label="Remove code" onClick={() => onChange(null)}><X className="h-4 w-4" /></button>
    </p>
  );
  if (!open) return <button type="button" className="type-footnote font-semibold underline underline-offset-2" onClick={() => setOpen(true)}>Have a code?</button>;
  const apply = async () => {
    const c = cleanCoupon(code);
    if (c.length < 3) return setError("Type the code.");
    if (!live) return setError("Codes work on a real workspace.");
    setBusy(true); setError("");
    const r = await checkCouponAction({ plan: plan.id, cycle, coupon: c }).catch(() => ({ error: "Couldn't check that code. Try again." }));
    setBusy(false);
    if ("error" in r) setError(r.error); else onChange(r);
  };
  return (
    <div>
      <div className="flex gap-2">
        <input className={`${fieldCls} flex-1 uppercase`} aria-label="Coupon code" value={code} maxLength={24} autoFocus autoComplete="off" onChange={(e) => { setCode(e.target.value); setError(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void apply(); } }} placeholder="LAUNCH20" />
        <GhostBtn disabled={busy} onClick={() => void apply()}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Apply"}</GhostBtn>
      </div>
      {error && <p role="alert" className="type-footnote mt-2 text-destructive">{error}</p>}
    </div>
  );
}

/** What the person is about to pay, and what happens after. */
function Summary({ s, plan, cycle, live, coupon = null, onCoupon }: { s: BillingState; plan: SitePlan; cycle: Cycle; live: boolean; coupon?: Coupon | null; onCoupon?: (c: Coupon | null) => void }) {
  const cur = s.current;
  const rows = [
    ["Plan", `${plan.name} · ${cycle}`],
    ...(GST_REGISTERED ? [["GST (18%)", rupees(chargeOf(plan, cycle) - priceOf(plan, cycle) * 100)]] : []),
    ...(coupon ? [["Price", rupees(coupon.list)], [`Code ${coupon.code}`, `− ${rupees(coupon.list - coupon.amount)}`]] : []),
    ["Total today", rupees(coupon?.amount ?? chargeOf(plan, cycle))],
    ...(cycle === "monthly" && s.autopay ? [["After that", "Renews every month until you turn it off"]] : [["Works until", fmtDate(until(cur, plan.id, cycle))], ["After that", "Renew to keep going. Nothing is charged by itself."]]),
  ];
  return (
    <div className="space-y-4">
      <ul className="form-field divide-y divide-[var(--hairline)] px-4">
        {rows.map(([k, v]) => <li key={k} className="type-callout flex justify-between gap-3 py-3"><span className="text-muted-foreground">{k}</span><span className="text-right font-medium">{v}</span></li>)}
      </ul>
      {onCoupon && chargeOf(plan, cycle) > 0 && !(cycle === "monthly" && s.autopay) && <CouponField plan={plan} cycle={cycle} live={live} value={coupon} onChange={onCoupon} />}
      {cur && cur.plan !== plan.id && <p className="type-footnote text-muted-foreground">{plan.name} starts as soon as you pay, at its full price. Unused days on {planOf(cur.plan).name} aren’t credited{cur.renews ? ", and it stops renewing" : ""}.</p>}
      {live && !chargeOf(plan, cycle) && <p className="type-footnote text-muted-foreground">{plan.name} is free right now: nothing to pay, it starts as soon as you tap.</p>}
      {live && chargeOf(plan, cycle) > 0 && s.whop && !(cycle === "monthly" && s.autopay) && <p className="type-footnote text-muted-foreground">Paying with a card from outside India? Tap <b>Card from outside India</b>: you pay on Whop’s secure page and come back here.</p>}
      {live && chargeOf(plan, cycle) > 0 && <p className="type-footnote text-muted-foreground">You pay in Razorpay’s window. Quicklee never sees your card or UPI details. See our <a href="/refunds" target="_blank" className="underline underline-offset-2">refund policy</a>.</p>}
    </div>
  );
}

/** One usage line: used of limit, with a bar when there is a limit. */
function Meter({ label, used, limit, fmt = String }: { label: string; used: number | null; limit: number | null; fmt?: (n: number) => string }) {
  const pct = used === null || !limit ? 0 : Math.min(100, (used / limit) * 100);
  return (
    <div>
      <div className="type-footnote flex justify-between gap-2"><span className="text-muted-foreground">{label}</span><span className="font-semibold tabular-nums">{used === null ? "…" : fmt(used)}{limit ? ` / ${fmt(limit)}` : limit === 0 ? " · not in this plan" : " · no limit"}</span></div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-foreground/[0.08]">
        {limit ? <motion.div className={`h-full rounded-full ${pct >= 80 ? "bg-destructive" : "bg-ink"}`} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ ...springy, delay: 0.2 }} /> : null}
      </div>
    </div>
  );
}

export function Billing({ onToast }: { onToast: (m: string) => void }) {
  const live = usesServerData();
  const session = useSession();
  const demo = subscriptionStore.use();
  const clients = clientsStore.use();
  const projects = projectsStore.use();
  const members = membersStore.use();
  const [loaded, setLoaded] = useState<BillingState | null | undefined>(undefined);
  const [counted, setCounted] = useState<{ storage: number; lee: number } | null>(null);
  const [stopping, setStopping] = useState(false);
  const [busy, setBusy] = useState(false);
  const [agencyOpen, setAgencyOpen] = useState(false);

  const refresh = useCallback(() => billingAction().then((s) => {
    setLoaded(s);
    if (s) setPlanBadge({ plan: s.current?.plan ?? "starter", ended: false });
    return s;
  }, () => { setLoaded(null); return null; }), []);
  useEffect(() => { if (live) { void refresh(); void planUsageAction().then(setCounted, () => {}); } }, [live, refresh]);

  const sample: BillingState = {
    owner: true, open: true, autopay: false, test: false, payments: demoPayments,
    current: demo.plan !== "starter" ? { id: "order_demo", plan: demo.plan, cycle: demo.cycle, status: "active", ends: demo.renews, amount: chargeOf(planOf(demo.plan), demo.cycle), renews: false } : null,
  };
  const s = live ? loaded : sample;
  const cur = s?.current ?? null;
  const plan = planOf(cur?.plan ?? "starter");
  const agencyKind = session?.kind === "agency";
  const audience = audienceOf(session?.kind, plan.id);
  const usage: Usage = useMemo(() => ({
    clients: clients.filter((c) => c.status === "active").length,
    projects: projects.filter((p) => !p.archived && p.status !== "completed").length,
    seats: members.filter((m) => m.role !== "owner").length,
    storage: live ? counted?.storage ?? null : 3.2e9,
    lee: live ? counted?.lee ?? null : 164,
  }), [clients, projects, members, counted, live]);
  const advice = s ? recommend(plan.id, audience, usage) : null;
  // Paid for an agency plan but the workspace is still a freelancer one (the setup didn't finish).
  const unfinished = !!cur && isAgencyPlan(cur.plan) && !agencyKind && !!s?.owner;

  const daysLeft = cur ? Math.max(0, Math.ceil((new Date(cur.ends).getTime() - Date.now()) / DAY)) : 0;
  const periodDays = cur?.cycle === "yearly" ? 365 : 30;
  const state = !cur ? { label: "Free", cls: "capsule text-foreground" }
    : ["pending", "halted"].includes(cur.status) ? { label: "Payment failed", cls: "tag tag-rose" }
    : daysLeft <= 10 ? { label: `Ends in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`, cls: "tag tag-peach" }
    : { label: "Active", cls: "capsule-done" };

  const stop = async () => {
    setBusy(true);
    const ok = live ? await cancelRenewalAction().catch(() => false) : true;
    if (live) await refresh(); else subscriptionStore.set((v) => ({ ...v, plan: "starter" }));
    setBusy(false); setStopping(false);
    onToast(ok ? "Renewal turned off" : "Couldn't turn off renewal. Try again.");
  };

  const status = s === undefined ? "Loading your plan…"
    : s === null ? "Couldn't load your plan. Close Settings and open it again."
    : !cur ? (audience === "agency" ? "Free · pick an agency plan to add your team" : "Free · upgrade any time")
    : cur.gift ? `Gift from Quicklee · works until ${fmtDate(cur.ends)}`
    : `${rupees(cur.amount)} / ${cur.cycle === "monthly" ? "month" : "year"} · ${cur.renews ? "renews" : "works until"} ${fmtDate(cur.ends)}`;

  return (
    <div className="gap-s flex flex-col">
      {unfinished && (
        <Widget i={0} innerClassName="p-pad">
          <div className="flex flex-wrap items-center gap-4">
            <Building2 className="h-6 w-6 shrink-0" />
            <div className="min-w-0 flex-1"><p className="type-headline">Finish setting up your agency</p><p className="type-subhead text-muted-foreground">{plan.name} is paid. Add your agency details to turn on Team, roles and the shared inbox.</p></div>
            <InkBtn onClick={() => setAgencyOpen(true)}>Finish setup <ArrowRight className="h-4 w-4" /></InkBtn>
          </div>
        </Widget>
      )}

      <div className="gap-s grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12">
        <Widget i={0} className="lg:col-span-7" innerClassName="p-pad">
          <p className="type-footnote mb-3 font-medium uppercase tracking-[0.1em] text-muted-foreground">Your plan</p>
          {s ? <PlanPass plan={plan.id} cycle={cur?.cycle} until={cur?.ends} seed={passSeed(session?.accountId ?? "quicklee")} label={state.label} gift={!!cur?.gift} />
            : <div className="h-[190px] animate-pulse rounded-[22px] bg-foreground/[0.06]" />}
          <p className="type-subhead mt-4 text-muted-foreground">{status}</p>
          {cur && (
            <div className="mt-5">
              <div className="type-footnote flex justify-between"><span className="text-muted-foreground">This period</span><span className="font-semibold tabular-nums">{daysLeft} days left</span></div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-foreground/[0.08]">
                <motion.div className={`h-full rounded-full ${daysLeft <= 10 ? "bg-[oklch(0.75_0.14_70)]" : "bg-primary"}`} initial={{ width: 0 }} animate={{ width: `${Math.min(100, (daysLeft / periodDays) * 100)}%` }} transition={{ ...springy, delay: 0.15 }} />
              </div>
            </div>
          )}
          {cur && ["pending", "halted"].includes(cur.status) && (
            <div className="form-field type-callout mt-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <span>The last payment didn’t go through.</span>
              {cur.fix && <a href={cur.fix} target="_blank" rel="noopener noreferrer" className="capsule type-footnote flex h-8 items-center px-3 font-medium">Fix payment</a>}
            </div>
          )}

          {s && (
            <div className="mt-6 grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <Meter label="Active clients" used={usage.clients} limit={plan.limits.clients} />
              <Meter label="Running projects" used={usage.projects} limit={plan.limits.projects} />
              {audience === "agency" && <Meter label="Teammates" used={usage.seats} limit={plan.limits.seats} />}
              <Meter label="Storage" used={usage.storage} limit={plan.limits.storageGb * 1e9} fmt={fileSize} />
              <Meter label="Lee answers this month" used={usage.lee} limit={plan.limits.lee} fmt={(n) => n.toLocaleString("en-IN")} />
            </div>
          )}

          {s && (
            <div className="mt-6 border-t border-[var(--hairline)] pt-4">
              <p className="type-footnote font-medium text-muted-foreground">{plan.base ? plan.base.replace(/, plus$/, "") + ", and" : "Included"}</p>
              <ul className="mt-2 grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
                {plan.features.map((f) => <li key={f} className="type-subhead flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={2.6} />{f}</li>)}
              </ul>
            </div>
          )}
          {cur?.renews && s?.owner && <button type="button" onClick={() => setStopping(true)} className="type-footnote mt-5 font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground">Turn off renewal</button>}
        </Widget>

        <div className="gap-s flex flex-col lg:col-span-5">
          <Widget i={1} innerClassName="p-5">
            <p className="type-footnote flex items-center gap-1.5 font-medium uppercase tracking-[0.1em] text-muted-foreground"><Sparkles className="h-3.5 w-3.5" />For you</p>
            {s === undefined ? <p className="type-subhead mt-2 text-muted-foreground">Looking at your workspace…</p>
              : advice ? (<>
                <p className="type-headline mt-2">{planOf(advice.plan).name} fits you better</p>
                <p className="type-subhead mt-1 text-muted-foreground">{advice.why} {planOf(advice.plan).name} is {inr(planOf(advice.plan).monthly)} a month and adds {planOf(advice.plan).features.slice(0, 2).join(" and ").toLowerCase()}.</p>
                <a href="#billing-plans" className="type-subhead mt-3 inline-flex items-center gap-1 font-semibold underline-offset-4 hover:underline">See {planOf(advice.plan).name} <ArrowRight className="h-4 w-4" /></a>
              </>) : (<>
                <p className="type-headline mt-2">{plan.name} fits how you work</p>
                <p className="type-subhead mt-1 text-muted-foreground">
                  {usage.clients} active client{usage.clients === 1 ? "" : "s"}, {usage.projects} running project{usage.projects === 1 ? "" : "s"}{usage.storage !== null ? `, ${fileSize(usage.storage)} stored` : ""}. Nothing is close to a limit{cur ? "" : ", so there's no need to pay yet"}.
                </p>
              </>)}
          </Widget>
          <Widget i={2} innerClassName="p-5">
            <p className="type-headline">Payments</p>
            {s?.payments.length ? (
              <ul className="mt-2 max-h-56 overflow-y-auto">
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
      </div>

      <div id="billing-plans" className="scroll-mt-6">
        <PlanPicker s={s} live={live} audience={audience} advice={advice} onChange={live ? refresh : undefined} />
      </div>

      {audience === "freelancer" && !agencyKind && (
        <Widget i={3} innerClassName="p-pad">
          <div className="flex flex-col gap-5 md:flex-row md:items-center">
            <span className="metal grid h-14 w-14 shrink-0 place-items-center rounded-[18px]"><Users className="h-6 w-6" /></span>
            <div className="min-w-0 flex-1">
              <p className="type-headline">Working with a team?</p>
              <p className="type-subhead mt-1 text-muted-foreground">Move to Agency to add teammates with their own sign-in, give each a role and the sections they can open, and share one pipeline and inbox. From {inr(SITE_PLANS.agency[0]!.monthly)} a month.</p>
            </div>
            <InkBtn disabled={!!blocked(s)} onClick={() => setAgencyOpen(true)}>Set up your agency <ArrowRight className="h-4 w-4" /></InkBtn>
          </div>
        </Widget>
      )}

      <AnimatePresence>
        {agencyOpen && s && <AgencySetup s={s} live={live} finishOnly={unfinished} onChange={live ? refresh : undefined} onClose={() => setAgencyOpen(false)} />}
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

/**
 * Freelancer → Agency: the agency's details, then the agency plan and payment, then the switch.
 * The workspace only becomes an agency once the plan is paid (becomeAgencyAction checks it).
 * `finishOnly`: already paid, only the details are missing.
 */
function AgencySetup({ s, live, finishOnly, onChange, onClose }: { s: BillingState; live: boolean; finishOnly: boolean; onChange?: (() => Promise<unknown>) | undefined; onClose: () => void }) {
  const session = useSession();
  const [step, setStep] = useState<"details" | "plan" | "done">("details");
  const [f, setF] = useState({ workspace: session?.workspace ?? "", size: TEAM_SIZES[0] as string, services: useServices() });
  const [planId, setPlanId] = useState(planForTeam(TEAM_SIZES[0]));
  const [cycle, setCycle] = useState<Cycle>("monthly");
  const [saving, setSaving] = useState(false);
  const [paid, setPaid] = useState(finishOnly);
  const [error, setError] = useState("");
  const { busy, pay, result, clear } = usePurchase(live);
  const [coupon, setCoupon] = useState<Coupon | null>(null);
  useEffect(() => { setCoupon(null); }, [planId, cycle]);
  const okDetails = f.workspace.trim().length >= 2;
  const chosen = planOf(planId);
  const working = busy || saving;

  const save = async () => {
    setSaving(true); setError("");
    if (!live) { setSaving(false); setStep("done"); return; }
    const r = await becomeAgencyAction({ workspace: f.workspace.trim(), size: f.size as (typeof TEAM_SIZES)[number], services: f.services }).catch(() => ({ error: "Couldn't save your agency. Try again." }));
    setSaving(false);
    if ("error" in r) setError(r.error);
    else { setBusiness({ services: f.services }); setStep("done"); }
    if ("error" in r) void onChange?.();
  };
  const next = async () => {
    if (step === "details") {
      if (paid) return save();
      setPlanId(planForTeam(f.size));
      return setStep("plan");
    }
    // Paid once: a failed save only retries the save, never the payment.
    if (paid) return save();
    await pay(chosen, cycle, coupon);
  };

  if (result) return (
    <PlanResult result={result} successLabel="Continue agency setup"
      onRetry={clear} onClose={() => {
        clear();
        if (result.status === "active") {
          setPaid(true);
          void save();
        } else if (result.status === "pending") {
          onClose();
          void onChange?.();
        }
      }} />
  );

  const title = step === "done" ? `${f.workspace.trim()} is an agency` : step === "plan" ? "Pick your agency plan" : finishOnly ? "Finish your agency setup" : "Set up your agency";
  const sub = step === "done" ? "Team, roles and the shared inbox are on." : step === "plan" ? `Suggested for a team of ${f.size}` : "Clients see this name on proposals, invoices and their portal.";
  return (
    // Once done, the page reloads so the whole workspace switches to agency mode.
    <Modal label="Agency setup" title={title} sub={sub} icon={<Building2 />} onClose={() => { if (step === "done") window.location.reload(); else if (!working) onClose(); }}
      footer={step === "done"
        ? <><span className="flex-1" /><InkBtn onClick={() => window.location.assign("/?sheet=team")}>Invite your team <ArrowRight className="h-4 w-4" /></InkBtn></>
        : <>
            <GhostBtn disabled={working || (paid && step === "plan")} onClick={() => (step === "plan" ? setStep("details") : onClose())}>{step === "plan" ? "Back" : "Cancel"}</GhostBtn>
            <span className="flex-1" />
            <InkBtn disabled={working || !okDetails} onClick={() => void next()}>
              {working ? <Loader2 className="h-4 w-4 animate-spin" /> : paid ? "Turn on Agency" : step === "details" ? <>Continue <ArrowRight className="h-4 w-4" /></> : `Pay ${rupees(coupon?.amount ?? chargeOf(chosen, cycle))}`}
            </InkBtn>
          </>}>
      {step === "details" && (
        <div className="flex flex-col gap-5">
          <Label label="Agency name"><input className={fieldCls} value={f.workspace} maxLength={120} onChange={(e) => setF({ ...f, workspace: e.target.value })} placeholder="Pixel & Co." /></Label>
          <Label group label="Team size" hint="Including you"><Segmented id="agency-size" fill value={f.size} onChange={(v) => setF({ ...f, size: v })} items={TEAM_SIZES.map((x) => ({ id: x, label: x }))} /></Label>
          <Label group label="What does the agency offer?" hint="Shown on your public page">
            <ServicePicker value={f.services} onChange={(services) => setF({ ...f, services })} />
          </Label>
          {error && <p role="alert" className="type-footnote rounded-[10px] bg-destructive/10 px-4 py-3 text-destructive">{error}</p>}
        </div>
      )}
      {step === "plan" && (
        <div className="flex flex-col gap-4">
          <Segmented id="agency-cycle" size="sm" value={cycle} onChange={setCycle} items={[{ id: "monthly", label: "Monthly" }, { id: "yearly", label: `Yearly · ${12 - YEAR_MONTHS} months free` }]} />
          <Options cols={1} value={planId} onChange={setPlanId} items={SITE_PLANS.agency.map((p) => ({
            id: p.id,
            label: <span className="flex w-full justify-between gap-3"><span>{p.name}{p.id === planForTeam(f.size) ? " · suggested" : ""}</span><span className="tabular-nums">{inr(priceOf(p, cycle))}<span className="font-normal text-muted-foreground"> / {cycle === "monthly" ? "mo" : "yr"}</span></span></span>,
            hint: `Up to ${p.limits.seats} teammates · ${gbLabel(p.limits.storageGb)} storage · ${p.limits.lee.toLocaleString("en-IN")} Lee answers a month`,
          }))} />
          <Summary s={s} plan={chosen} cycle={cycle} live={live} coupon={coupon} onCoupon={setCoupon} />
          {error && <p role="alert" className="type-footnote rounded-[10px] bg-destructive/10 px-4 py-3 text-destructive">{error} <button type="button" className="font-semibold underline" onClick={() => void save()}>Try again</button></p>}
        </div>
      )}
      {step === "done" && (
        <div className="space-y-5">
        <PlanPass plan={planId} cycle={cycle} until={null} seed={passSeed(session?.accountId ?? "quicklee")} label="New" compact />
        <ul className="space-y-3">
          {["Invite teammates from Team. Each gets their own sign-in link.", "Give each one a role and the sections they can open.", "Assign people to projects so they only see their work."].map((t, i) => (
            <li key={t} className="type-callout flex items-start gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink text-[12px] font-semibold text-ink-foreground">{i + 1}</span>{t}</li>
          ))}
        </ul>
        </div>
      )}
    </Modal>
  );
}
