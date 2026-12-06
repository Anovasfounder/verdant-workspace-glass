"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, CircleCheck, CircleDashed, CircleX, CreditCard, LifeBuoy, Receipt, RotateCcw, TrendingUp, UserPlus, UserMinus } from "lucide-react";
import { Toast, Widget } from "@/components/portal/Widgets";
import { reveal } from "@/components/portal/reveal";
import { Spark } from "./Charts";
import { inrFull, inrShort, liveFeed, plans, type Charge, type ChargeStatus, type LiveKind, type PlanId } from "@/data/admin";

/* ---------- Card ---------- */

export function Card({ title, sub, right, children, i = 0, className = "", inner = "p-5" }: { title?: ReactNode; sub?: ReactNode; right?: ReactNode; children: ReactNode; i?: number; className?: string; inner?: string }) {
  return (
    <Widget i={i} className={`min-w-0 ${className}`} innerClassName={`${inner} h-full flex flex-col`}>
      {(title || right) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="type-headline truncate">{title}</h2>}
            {sub && <p className="type-footnote mt-0.5 text-muted-foreground">{sub}</p>}
          </div>
          {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
        </div>
      )}
      {children}
    </Widget>
  );
}

/* ---------- KPI tile: label · value · delta vs last month · sparkline ---------- */

export function Kpi({ label, value, delta, goodWhenUp = true, trend, note, i = 0 }: { label: string; value: string; delta?: number; goodWhenUp?: boolean; trend?: number[]; note?: ReactNode; i?: number }) {
  const up = (delta ?? 0) >= 0;
  const good = up === goodWhenUp;
  const Arrow = up ? ArrowUpRight : ArrowDownRight;
  return (
    <Widget i={i} innerClassName="p-pad-sm flex h-full flex-col gap-2">
      <p className="type-footnote font-medium text-muted-foreground">{label}</p>
      <p className="t-num font-semibold tracking-[-0.03em]">{value}</p>
      <div className="type-footnote flex min-h-[18px] flex-wrap items-center gap-x-2 text-muted-foreground">
        {delta !== undefined && (
          <span className={`inline-flex items-center gap-0.5 font-semibold ${good ? "text-[oklch(0.5_0.13_150)] dark:text-[oklch(0.78_0.16_150)]" : "text-destructive"}`}>
            <Arrow className="h-3.5 w-3.5" strokeWidth={2.6} />{Math.abs(delta * 100).toFixed(1)}%
          </span>
        )}
        {note}
      </div>
      {trend && <Spark data={trend} up={good} className="mt-auto" />}
    </Widget>
  );
}

/* ---------- Status chip and plan tag ---------- */

const statusLook: Record<string, { label: string; color: string; Icon: typeof CircleCheck }> = {
  paid: { label: "Paid", color: "var(--good)", Icon: CircleCheck },
  failed: { label: "Failed", color: "var(--crit)", Icon: CircleX },
  refunded: { label: "Refunded", color: "var(--muted-foreground)", Icon: RotateCcw },
  pending: { label: "Pending", color: "var(--warn)", Icon: CircleDashed },
  healthy: { label: "Healthy", color: "var(--good)", Icon: CircleCheck },
  watch: { label: "Watch", color: "var(--warn)", Icon: AlertTriangle },
  risk: { label: "At risk", color: "var(--crit)", Icon: CircleX },
  ok: { label: "Operational", color: "var(--good)", Icon: CircleCheck },
  degraded: { label: "Degraded", color: "var(--serious)", Icon: AlertTriangle },
  monitoring: { label: "Monitoring", color: "var(--warn)", Icon: AlertTriangle },
  resolved: { label: "Resolved", color: "var(--good)", Icon: CircleCheck },
  scheduled: { label: "Scheduled", color: "var(--muted-foreground)", Icon: CircleDashed },
  processing: { label: "Processing", color: "var(--warn)", Icon: CircleDashed },
  settled: { label: "Settled", color: "var(--good)", Icon: CircleCheck },
};
export function StatusChip({ status, label }: { status: keyof typeof statusLook | ChargeStatus; label?: string }) {
  const s = statusLook[status] ?? statusLook["pending"]!;
  return <span className="status-chip admin-viz type-footnote"><i style={{ background: s.color }} />{label ?? s.label}</span>;
}

const planTag: Record<PlanId | "trial" | "free", string> = { solo: "tag-sky", studio: "tag-mint", agency: "tag-lilac", trial: "tag-peach", free: "tag-lime" };
export function PlanTag({ plan }: { plan: PlanId | "trial" | "free" }) {
  const label = plan === "trial" ? "Trial" : plan === "free" ? "Free" : plans[plan].label;
  return <span className={`tag ${planTag[plan]} type-footnote inline-flex h-6 items-center px-2.5 font-semibold`}>{label}</span>;
}

/* ---------- ARR odometer: rolling drums, Indian grouping ---------- */

export function Odometer({ value, className = "" }: { value: number; className?: string }) {
  const text = Math.round(value).toLocaleString("en-IN");
  // Start at zero and roll to the value after mount.
  const [shown, setShown] = useState(false);
  useEffect(() => { const t = requestAnimationFrame(() => setShown(true)); return () => cancelAnimationFrame(t); }, []);
  return (
    <span className={`odo ink-fixed ${className}`} role="img" aria-label={inrFull(value)}>
      <span className="odo-unit text-[1.3em]">₹</span>
      {text.split("").map((ch, i) => ch === "," ? <span key={i} className="odo-sep">,</span> : (
        <span key={i} className="odo-cell">
          <span className="odo-drum" style={{ transform: `translateY(-${(shown ? Number(ch) : 0) * 1.18}em)`, transitionDelay: `${(text.length - i) * 0.06}s` }}>
            {Array.from({ length: 10 }, (_, d) => <span key={d}>{d}</span>)}
          </span>
        </span>
      ))}
    </span>
  );
}

/* ---------- Road to the ARR goal ---------- */

export function Road({ arr, goal, projectedArr, eta }: { arr: number; goal: number; projectedArr: number; eta: string }) {
  const at = Math.min(1, arr / goal), ghost = Math.min(1, projectedArr / goal);
  const flags = [0.25, 0.5, 0.75, 1];
  return (
    <div className="admin-viz">
      <div className="road-track">
        <span className="road-ghost" style={{ width: `${ghost * 100}%` }} />
        <span className="road-fill" style={{ width: `${at * 100}%` }} />
        <span aria-hidden className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] bg-primary" style={{ left: `${at * 100}%`, borderColor: "var(--surface)" }} />
      </div>
      <div className="relative mt-2 h-9">
        {flags.map((f) => (
          <span key={f} className={`type-footnote absolute top-0 flex -translate-x-1/2 flex-col whitespace-nowrap items-center ${f === 1 ? "-translate-x-full items-end" : ""} ${at >= f ? "text-foreground" : "text-muted-foreground"}`} style={{ left: `${f * 100}%` }}>
            <span aria-hidden className={`mb-1 h-1.5 w-px ${at >= f ? "bg-foreground/60" : "bg-foreground/20"}`} />
            <span className="font-medium [font-feature-settings:'tnum']">{inrShort(goal * f, 2)}</span>
          </span>
        ))}
      </div>
      <p className="type-footnote mt-1 text-muted-foreground">
        <span className="font-semibold text-foreground">{Math.round(at * 100)}% there.</span> Hatched: where you&apos;ll be in 3 months at this pace. Goal reached around <span className="font-semibold text-foreground">{eta}</span>.
      </p>
    </div>
  );
}

/* ---------- Live feed: new events drop in at the top ---------- */

const liveIcon: Record<LiveKind, typeof UserPlus> = { signup: UserPlus, payment: CreditCard, upgrade: TrendingUp, churn: UserMinus, ticket: LifeBuoy, invoice: Receipt };

export function LiveFeed({ max = 6 }: { max?: number }) {
  const reduce = useReducedMotion();
  const [items, setItems] = useState(() => liveFeed.slice(0, max).map((e, i) => ({ ...e, key: i, ago: `${(i + 1) * 3}m` })));
  useEffect(() => {
    if (reduce) return;
    let n = max;
    const t = setInterval(() => {
      if (document.hidden) return;
      const e = liveFeed[n % liveFeed.length]!;
      n += 1;
      setItems((list) => [{ ...e, key: n, ago: "now" }, ...list].slice(0, max));
    }, 5200);
    return () => clearInterval(t);
  }, [reduce, max]);
  return (
    <ul className="flex flex-col" aria-live="polite">
      <AnimatePresence initial={false}>
        {items.map((e) => {
          const Icon = liveIcon[e.kind];
          return (
            <motion.li key={e.key} layout="position" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="flex items-center gap-3 border-b border-[var(--hairline)] py-2.5 last:border-0">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-pane"><Icon className="h-4 w-4 text-muted-foreground" /></span>
              <span className="type-subhead min-w-0 flex-1 truncate">{e.text}</span>
              {e.amount !== undefined && <span className={`type-subhead shrink-0 font-semibold [font-feature-settings:'tnum'] ${e.amount < 0 ? "text-destructive" : ""}`}>{e.amount > 0 ? "+" : ""}{inrShort(e.amount)}</span>}
              <span className="type-footnote w-9 shrink-0 text-right text-muted-foreground">{e.ago}</span>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
  );
}

/* ---------- Till roll: today's charges printed as a receipt ---------- */

export function TillRoll({ items }: { items: Charge[] }) {
  const paid = items.filter((c) => c.status === "paid");
  const total = paid.reduce((a, c) => a + c.amount, 0);
  const gst = Math.round(total - total / 1.18);
  return (
    <div className="mx-auto w-full max-w-[380px]">
      <div className="till-slot mx-2" aria-hidden />
      <motion.div initial={{ y: -18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="till receipt-edge relative -mt-2 mx-4 px-5 pb-8 pt-6 text-[12.5px]">
        <p className="text-center font-semibold tracking-[0.2em]">QUICKLEE</p>
        <p className="text-center text-muted-foreground">Subscriptions · today</p>
        <div className="till-dash my-3" />
        <ul className="flex flex-col gap-1.5">
          {items.map((c) => (
            <li key={c.id} className="grid grid-cols-[38px_minmax(0,1fr)_auto] gap-2">
              <span className="text-muted-foreground">{c.at}</span>
              <span className={`truncate ${c.status !== "paid" ? "text-muted-foreground line-through" : ""}`}>{c.workspace}</span>
              <span className="[font-feature-settings:'tnum']">{c.status === "paid" ? inrFull(c.amount) : c.status.toUpperCase()}</span>
            </li>
          ))}
        </ul>
        <div className="till-dash my-3" />
        <p className="flex justify-between text-muted-foreground"><span>GST included (18%)</span><span>{inrFull(gst)}</span></p>
        <p className="mt-1 flex justify-between text-[15px] font-semibold"><span>TOTAL</span><span>{inrFull(total)}</span></p>
        <p className="mt-3 text-center text-muted-foreground">{paid.length} paid · {items.length - paid.length} not · thank you</p>
      </motion.div>
    </div>
  );
}

/* ---------- Needs you: one-line items that open the right page ---------- */

export function NeedRow({ icon, tone, title, meta, cta, onClick, i = 0 }: { icon: ReactNode; tone: "crit" | "warn" | "info"; title: ReactNode; meta: ReactNode; cta: string; onClick: () => void; i?: number }) {
  const ring = tone === "crit" ? "var(--crit)" : tone === "warn" ? "var(--warn)" : "var(--s1)";
  return (
    <motion.li {...reveal(i)} className="admin-viz flex items-center gap-3 rounded-[20px] bg-pane px-3 py-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-surface" style={{ boxShadow: `inset 0 0 0 2px ${ring}` }}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="type-callout block truncate font-medium">{title}</span>
        <span className="type-footnote block truncate text-muted-foreground">{meta}</span>
      </span>
      <button type="button" onClick={onClick} className="gloss-btn type-footnote h-8 shrink-0 rounded-full px-3 font-medium">{cta}</button>
    </motion.li>
  );
}


/* ---------- Toast helper (stable onDone, so re-renders don't restart the timer) ---------- */

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const done = useCallback(() => setMsg(null), []);
  return [<Toast key="toast" msg={msg} onDone={done} />, setMsg] as const;
}
