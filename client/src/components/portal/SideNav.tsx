"use client";

// The side menu on tablet and up: a floating glass panel like the dock's, with a double rounded
// rim, GlossLine icons, and a button at the top that folds it to icons (remembered on this
// device; narrow screens start folded). Phones use the bottom bar instead.
import { motion } from "framer-motion";
import { PanelLeft, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { haptic } from "./Sheet";

export interface SideItem { id: string; label: string; gloss: GlossName }

const KEY = "quicklee-side";

/** Open or folded. The page reads the width from `<html data-side>` (frame.css). */
function useSide() {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(KEY); } catch { /* storage blocked */ }
    setOpen(saved ? saved === "open" : window.matchMedia("(min-width: 1280px)").matches);
    return () => { delete document.documentElement.dataset["side"]; };
  }, []);
  useEffect(() => { document.documentElement.dataset["side"] = open ? "open" : "closed"; }, [open]);
  const toggle = () => {
    haptic();
    setOpen((v) => {
      try { localStorage.setItem(KEY, v ? "closed" : "open"); } catch { /* storage blocked */ }
      return !v;
    });
  };
  return [open, toggle] as const;
}

export function SideNav({ items, active, onOpen, brand, mark, card, foot }: {
  items: SideItem[]; active: string; onOpen: (id: string) => void;
  /** The head of the open menu (build it with SideBrand), and its small mark when folded. */
  brand: ReactNode; mark: ReactNode; card?: ReactNode; foot?: ReactNode;
}) {
  const [open, toggle] = useSide();
  return (
    <aside className="app-side">
      <div className="side-shell dock-glass">
        <div className="side-core">
          <div className={`flex items-center ${open ? "justify-between gap-2 pb-1" : "flex-col gap-3 border-b border-border pb-3"}`}>
            <div className="min-w-0">{open ? brand : mark}</div>
            <button type="button" onClick={toggle} aria-expanded={open} aria-label={open ? "Fold the menu" : "Open the menu"} title={open ? "Fold the menu" : "Open the menu"}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground active:scale-95">
              <PanelLeft className="h-[18px] w-[18px]" />
            </button>
          </div>
          <nav data-tour="dock" aria-label="Sections" className="side-scroll">
            <ul className={`flex flex-col ${open ? "gap-1" : "gap-2"}`}>
              {items.map(({ id, label, gloss }, i) => (
                <motion.li key={id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.03 * i, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
                  <button type="button" onClick={() => onOpen(id)} title={open ? undefined : label} aria-label={label} aria-current={active === id ? "page" : undefined}
                    className={`type-callout group relative flex h-11 items-center gap-3 rounded-[14px] text-left transition-colors ${open ? "w-full px-2" : "mx-auto w-11 justify-center"} ${active === id ? "font-medium text-foreground" : "text-foreground/75 hover:bg-foreground/[0.04] hover:text-foreground"}`}>
                    {active === id && <motion.span layoutId="app-side-on" className="absolute inset-0 rounded-[14px] bg-foreground/[0.08] shadow-[inset_0_0_0_1px_var(--border)]" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
                    <GlossIcon name={gloss} className="relative h-8 w-8 transition-transform group-hover:scale-110 group-active:scale-95" />
                    {open && <span className="relative flex-1 truncate">{label}</span>}
                  </button>
                </motion.li>
              ))}
            </ul>
          </nav>
          {open && card && <div className="app-side-card">{card}</div>}
          {open && foot}
          {/* The theme switch (fixed, app-wide) sits in this row. */}
          <div className="side-foot">{open && <span className="type-subhead text-muted-foreground">Appearance</span>}</div>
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
      <p className="type-footnote mt-1 text-muted-foreground">{sub}</p>
      <button type="button" onClick={onClick} className="type-callout mt-3 flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-ink font-medium text-ink-foreground transition-transform active:scale-95"><Icon className="h-4 w-4" />{cta}</button>
    </section>
  );
}
