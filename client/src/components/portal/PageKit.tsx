"use client";

// The shared page layout (DESIGN_SYSTEM.md §12): the work in a wide main column, the numbers
// in a narrow column beside it, and a "what next" card whose rows each do one thing.
import { motion } from "framer-motion";
import { ArrowRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { reveal } from "./reveal";
import { haptic } from "./Sheet";

/** Main column and side column. Below xl the side column comes first, so numbers stay up top. */
export function Split({ side, children, className = "" }: { side: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px] ${className}`}>
      <aside className="min-w-0 xl:order-2">{side}</aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** The side column's numbers: two across on small screens, stacked beside the page on wide ones. */
export function SideStack({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 xl:grid-cols-1">{children}</div>;
}

export function SideStat({ i, tint, label, value, note, Icon, onClick, pressed }: {
  i: number; tint: "mint" | "lime" | "peach" | "rose"; label: string; value: ReactNode; note: ReactNode;
  Icon?: LucideIcon; onClick?: () => void; pressed?: boolean;
}) {
  const body = (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className="type-subhead font-medium text-foreground/85">{label}</span>
        {Icon && <span className="metal grid h-8 w-8 shrink-0 place-items-center rounded-[10px]"><Icon className="h-4 w-4" /></span>}
      </span>
      <span className="display-num @container mt-1 block text-[28px] leading-none"><span className="block whitespace-nowrap text-[length:min(1em,20cqi)]">{value}</span></span>
      <span className="type-footnote mt-1.5 block text-muted-foreground">{note}</span>
    </>
  );
  const cls = `stat-card stat-${tint} block w-full min-w-0 rounded-[24px] p-4 text-left ${pressed ? "ring-2 ring-foreground/25" : ""}`;
  return onClick
    ? <motion.button type="button" {...reveal(i)} whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }} onClick={onClick} aria-pressed={pressed} className={cls}>{body}</motion.button>
    : <motion.div {...reveal(i)} className={cls}>{body}</motion.div>;
}

export interface Step { id: string; Icon: LucideIcon; title: string; sub: string; cta: string; run: () => void }

/** "What next": one row per thing that is really waiting; the first one is highlighted. */
export function NextSteps({ title, sub, steps }: { title: string; sub: string; steps: Step[] }) {
  return (
    <section className="rounded-[24px] border border-border p-4 sm:p-5">
      <h3 className="type-headline">{title}</h3>
      <p className="type-subhead mt-1 text-muted-foreground">{sub}</p>
      {steps.length > 0 && (
        <ul className="mt-4 flex flex-col gap-2.5">
          {steps.map(({ id, Icon, title: name, sub: why, cta, run }, i) => (
            <motion.li key={id} layout="position" {...reveal(i)}
              className={`group flex flex-wrap items-center gap-3 rounded-[18px] border px-3.5 py-3 sm:flex-nowrap sm:gap-4 sm:px-4 ${i ? "border-border" : "border-transparent bg-foreground/[0.055]"}`}>
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-[12px] ${i ? "bg-foreground/[0.05]" : "bg-surface"}`}><Icon className="h-[18px] w-[18px]" /></span>
              <span className="min-w-0 flex-1">
                <span className="type-callout block font-medium">{name}</span>
                <span className="type-footnote block text-muted-foreground">{why}</span>
              </span>
              <button type="button" onClick={() => { haptic(); run(); }}
                className={`type-subhead ml-auto flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 font-medium transition-transform active:scale-95 ${i ? "gloss-btn" : "bg-ink text-ink-foreground"}`}>
                {cta}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </motion.li>
          ))}
        </ul>
      )}
    </section>
  );
}
