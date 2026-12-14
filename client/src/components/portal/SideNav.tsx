"use client";

// The side menu on tablet and up: a floating glass panel like the dock's, with a double rounded
// rim, GlossLine icons, and a button at the top that folds it to icons (remembered on this
// device; narrow screens start folded). Phones use the bottom bar instead.
import { motion } from "framer-motion";
import { ArrowLeft, PanelLeft, type LucideIcon } from "lucide-react";
import { useId, useSyncExternalStore, type ReactNode } from "react";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { haptic } from "./Sheet";

export interface SideItem { id: string; label: string; gloss: GlossName; badge?: number }

const KEY = "quicklee-side";
const subs = new Set<() => void>();
let state: boolean | null = null;

/** Set while Lee is docked: the menu stays folded, and this closes Lee if the person opens it. */
let yieldLee: (() => void) | null = null;

/** Open or folded, shared by every menu on screen. The layout reads it from `<html data-side>` (frame.css). */
function read() {
  if (state === null) {
    let saved: string | null = null;
    try { saved = localStorage.getItem(KEY); } catch { /* storage blocked */ }
    state = saved ? saved === "open" : window.matchMedia("(min-width: 1280px)").matches;
    document.documentElement.dataset["side"] = state ? "open" : "closed";
  }
  return state;
}
const shown = () => !yieldLee && read();
function apply() {
  document.documentElement.dataset["side"] = shown() ? "open" : "closed";
  subs.forEach((f) => f());
}
function toggle() {
  haptic();
  const dismiss = yieldLee;
  state = !shown();
  yieldLee = null;
  try { localStorage.setItem(KEY, state ? "open" : "closed"); } catch { /* storage blocked */ }
  apply();
  dismiss?.();
}
/** Fold the menu to make room for docked Lee. The saved choice is kept and comes back on release. */
export function foldSideForLee(dismiss: () => void) {
  yieldLee = dismiss;
  apply();
  return () => {
    if (yieldLee !== dismiss) return;
    yieldLee = null;
    apply();
  };
}
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export function SideNav({ items, active, onOpen, brand, mark, card, foot, back, page = false }: {
  items: SideItem[]; active: string; onOpen: (id: string) => void;
  /** The head of the open menu (build it with SideBrand), and its small mark when folded. */
  brand: ReactNode; mark: ReactNode; card?: ReactNode; foot?: ReactNode;
  back?: { label: string; onClick: () => void };
  /** Inside a full page (a client, a project) rather than the app's own menu. */
  page?: boolean;
}) {
  const open = useSyncExternalStore(subscribe, shown, () => true);
  const pill = useId();
  return (
    <aside className={`app-side ${page ? "is-page" : ""}`}>
      <div className="side-shell dock-glass">
        <div className="side-core" data-open={open}>
          {back && (
            <button type="button" onClick={back.onClick} aria-label={back.label} title={back.label}
              className={`type-subhead flex h-9 shrink-0 items-center gap-2 rounded-[10px] text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground ${open ? "w-fit px-2" : "mx-auto w-9 justify-center"}`}>
              <ArrowLeft className="h-4 w-4" />{open && back.label}
            </button>
          )}
          <div className={`flex items-center ${open ? "justify-between gap-2 pb-1" : "flex-col gap-3 border-b border-border pb-3"}`}>
            <div className="min-w-0">{open ? brand : mark}</div>
            <button type="button" onClick={toggle} aria-expanded={open} aria-label={open ? "Fold the menu" : "Open the menu"} title={open ? "Fold the menu" : "Open the menu"}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground active:scale-95">
              <PanelLeft className="h-[18px] w-[18px]" />
            </button>
          </div>
          <nav data-tour={page ? undefined : "dock"} aria-label={page ? "Page sections" : "Sections"} className="side-scroll">
            <ul className={`flex flex-col ${open ? "gap-1.5" : "gap-2"}`}>
              {items.map(({ id, label, gloss, badge }, i) => (
                <motion.li key={id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.035 * i, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
                  <button type="button" onClick={() => onOpen(id)} title={open ? undefined : label} aria-label={label} aria-current={active === id ? "page" : undefined}
                    className={`type-callout group relative flex h-11 items-center gap-3.5 rounded-[14px] text-left transition-colors ${open ? "w-full px-2.5" : "mx-auto w-11 justify-center"} ${active === id ? "font-medium text-foreground" : "text-foreground/75 hover:bg-foreground/[0.04] hover:text-foreground"}`}>
                    {active === id && <motion.span layoutId={pill} className="absolute inset-0 rounded-[14px] bg-foreground/[0.08] shadow-[inset_0_0_0_1px_var(--border)]" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
                    <GlossIcon name={gloss} className="relative !h-7 !w-7 transition-transform group-hover:scale-110 group-active:scale-95" />
                    {open && <span className="relative flex-1 truncate">{label}</span>}
                    {open && !!badge && <span className="type-footnote relative grid h-5 min-w-5 place-items-center rounded-full bg-foreground/[0.08] px-1.5 font-medium tabular-nums">{badge}</span>}
                  </button>
                </motion.li>
              ))}
            </ul>
          </nav>
          {open && card && <div className="app-side-card">{card}</div>}
          {open && foot}
          {/* The theme switch (fixed, app-wide) sits in this row; full pages cover it. */}
          {!page && <div className="side-foot">{open && <span className="type-subhead text-muted-foreground">Appearance</span>}</div>}
        </div>
      </div>
    </aside>
  );
}

/** The menu's head, on the rows' own grid: the mark in the icon column, the words in the label column. */
export function SideBrand({ mark, title, sub }: { mark: ReactNode; title: ReactNode; sub?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3 px-2">
      <span className="grid h-8 w-8 shrink-0 place-items-center">{mark}</span>
      <div className="min-w-0"><div className="flex h-5 items-center">{title}</div>{sub && <p className="type-footnote mt-1 truncate text-muted-foreground">{sub}</p>}</div>
    </div>
  );
}

/** The card at the foot of the menu: a question, a line, one button. */
export function SideCard({ title, sub, Icon, cta, onClick }: { title: string; sub: string; Icon: LucideIcon; cta: string; onClick: () => void }) {
  return (
    <section className="rounded-[18px] border border-border bg-surface p-4">
      <p className="type-callout font-medium">{title}</p>
      <p className="side-card-sub type-footnote mt-1 text-muted-foreground">{sub}</p>
      <button type="button" onClick={onClick} className="type-callout mt-3 flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-ink font-medium text-ink-foreground transition-transform active:scale-95"><Icon className="h-4 w-4" />{cta}</button>
    </section>
  );
}
