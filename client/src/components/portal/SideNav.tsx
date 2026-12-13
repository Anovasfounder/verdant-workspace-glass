"use client";

// The side menu on tablet and up, the same shape as the menu on a client's page: who you are,
// the sections by name, and one card with the thing people most often need. Narrow screens
// (768–1279px) show the icons only; phones use the bottom bar instead.
import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export interface SideItem { id: string; label: string; Icon: LucideIcon }

export function SideNav({ items, active, onOpen, mark, title, sub, card }: {
  items: SideItem[]; active: string; onOpen: (id: string) => void;
  mark: ReactNode; title: string; sub: string; card?: ReactNode;
}) {
  return (
    <aside className="app-side">
      <div className="flex items-center gap-3 px-1 max-xl:justify-center">
        {mark}
        <div className="min-w-0 max-xl:hidden"><p className="type-headline truncate">{title}</p><p className="type-footnote truncate text-muted-foreground">{sub}</p></div>
      </div>
      <nav data-tour="dock" aria-label="Sections">
        <ul className="flex flex-col gap-1">
          {items.map(({ id, label, Icon }, i) => (
            <motion.li key={id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.03 * i, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
              <button type="button" onClick={() => onOpen(id)} title={label} aria-label={label} aria-current={active === id ? "page" : undefined}
                className={`type-callout group relative flex h-11 w-full items-center gap-3 rounded-[12px] px-3 text-left transition-colors max-xl:justify-center max-xl:px-0 ${active === id ? "font-medium text-foreground" : "text-foreground/75 hover:bg-foreground/[0.04] hover:text-foreground"}`}>
                {active === id && <motion.span layoutId="app-side-on" className="absolute inset-0 rounded-[12px] bg-foreground/[0.07]" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
                <Icon className="relative h-[18px] w-[18px] shrink-0 transition-transform group-hover:scale-110 group-active:scale-95" />
                <span className="relative flex-1 truncate max-xl:hidden">{label}</span>
              </button>
            </motion.li>
          ))}
        </ul>
      </nav>
      <div className="flex-1" />
      {card && <div className="app-side-card max-xl:hidden">{card}</div>}
    </aside>
  );
}

/** The card at the foot of the menu: a question, a line, one button. */
export function SideCard({ title, sub, Icon, cta, onClick }: { title: string; sub: string; Icon: LucideIcon; cta: string; onClick: () => void }) {
  return (
    <section className="rounded-[20px] border border-border bg-surface p-4">
      <p className="type-callout font-medium">{title}</p>
      <p className="type-footnote mt-1 text-muted-foreground">{sub}</p>
      <button type="button" onClick={onClick} className="type-callout mt-3 flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-ink font-medium text-ink-foreground transition-transform active:scale-95"><Icon className="h-4 w-4" />{cta}</button>
    </section>
  );
}
