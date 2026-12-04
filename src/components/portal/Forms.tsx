import { AnimatePresence, motion } from "framer-motion";
import { Check, X } from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";
import { Layer } from "./Widgets";

/**
 * Shared kit for big forms in modals (New project, Add client, Invite member).
 * Same look everywhere: modal-card, a header with an ink icon ball, a step rail,
 * capsule inputs (input-capsule from the auth screens), and a sticky footer.
 */

export const fieldCls = "input-capsule type-callout h-11 w-full px-4";
export const areaCls = "input-capsule type-callout w-full resize-none !rounded-[20px] px-4 py-3";

export function Label({ label, hint, children, className = "" }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="type-footnote flex items-baseline justify-between gap-3 font-medium text-foreground/80"><span>{label}</span>{hint && <span className="font-normal text-muted-foreground">{hint}</span>}</span>
      <span className="mt-1.5 block">{children}</span>
    </label>
  );
}

/** Pill choice chips (single or multi). */
export function Chips<T extends string>({ items, value, onChange, multi }: { items: readonly T[] | { id: T; label: ReactNode }[]; value: T | T[]; onChange: (v: T) => void; multi?: boolean }) {
  const list = (items as (T | { id: T; label: ReactNode })[]).map((x) => (typeof x === "string" ? { id: x, label: x } : x));
  const on = (id: T) => (multi ? (value as T[]).includes(id) : value === id);
  return (
    <div className="flex flex-wrap gap-2">
      {list.map((x) => (
        <button key={x.id} type="button" onClick={() => onChange(x.id)} aria-pressed={on(x.id)}
          className={`type-footnote flex h-9 items-center gap-1.5 rounded-full px-3.5 font-medium transition-colors ${on(x.id) ? "bg-ink text-ink-foreground" : "gloss-btn"}`}>
          {multi && on(x.id) && <Check className="h-3.5 w-3.5" strokeWidth={3} />}{x.label}
        </button>
      ))}
    </div>
  );
}

/** Centered (desktop) / bottom (phone) modal with a header and a scrollable body. */
export function Modal({ title, sub, icon, onClose, children, footer, wide, label }: { title: ReactNode; sub?: ReactNode; icon?: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean; label: string }) {
  return (
    <Layer onClose={onClose}>
      <motion.div className="modal-scrim fixed inset-0 z-[85] grid place-items-end p-2 sm:place-items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
        <motion.div role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}
          initial={{ y: 24, opacity: 0, scale: 0.98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 16, opacity: 0, scale: 0.98 }} transition={{ type: "spring", stiffness: 380, damping: 34 }}
          className={`modal-card flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-[32px] ${wide ? "max-w-[760px]" : "max-w-[520px]"}`}>
          <div className="flex items-center gap-3 px-5 pb-3 pt-5">
            {icon && <span className="ink-ball grid h-11 w-11 shrink-0 place-items-center rounded-full">{icon}</span>}
            <div className="min-w-0 flex-1"><p className="type-headline truncate">{title}</p>{sub && <p className="type-footnote truncate text-muted-foreground">{sub}</p>}</div>
            <button type="button" onClick={onClose} aria-label="Close" className="gloss-btn grid h-9 w-9 shrink-0 place-items-center rounded-full"><X className="h-4 w-4" /></button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 [scrollbar-width:thin]">{children}</div>
          {footer && <div className="flex items-center gap-2 border-t border-[var(--hairline)] px-5 py-4">{footer}</div>}
        </motion.div>
      </motion.div>
    </Layer>
  );
}

/** Numbered step rail at the top of a wizard. Past steps are tappable. */
export function StepRail({ steps, at, onPick }: { steps: string[]; at: number; onPick: (i: number) => void }) {
  return (
    <ol className="-mx-1 mb-5 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
      {steps.map((s, i) => (
        <li key={s} className="shrink-0">
          <button type="button" disabled={i > at} onClick={() => onPick(i)}
            className={`type-footnote flex h-9 items-center gap-2 rounded-full pl-1.5 pr-3 font-medium transition-colors ${i === at ? "bg-ink text-ink-foreground" : i < at ? "gloss-btn" : "text-muted-foreground"}`}>
            <span className={`grid h-6 w-6 place-items-center rounded-full text-[11px] ${i === at ? "bg-ink-foreground/15" : i < at ? "bg-success text-primary-foreground" : "bg-foreground/[0.06]"}`}>{i < at ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}</span>{s}
          </button>
        </li>
      ))}
    </ol>
  );
}

/** Cross-fades the body of the current step. */
export function StepBody({ k, children }: { k: string | number; children: ReactNode }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={k} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -14 }} transition={{ duration: 0.18 }}>{children}</motion.div>
    </AnimatePresence>
  );
}

/** A soft grouped panel inside a form. */
export function Panel({ title, right, children, className = "" }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[24px] bg-foreground/[0.035] p-4 shadow-[inset_0_0_0_1px_var(--hairline)] ${className}`}>
      {(title || right) && <div className="mb-3 flex items-center justify-between gap-3"><p className="type-subhead font-semibold">{title}</p>{right}</div>}
      {children}
    </section>
  );
}

export function GhostBtn({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return <button type="button" onClick={onClick} disabled={disabled} className="gloss-btn type-subhead flex h-11 items-center gap-1.5 rounded-full px-5 font-medium disabled:opacity-40">{children}</button>;
}
export function InkBtn({ children, onClick, disabled, type = "button" }: { children: ReactNode; onClick?: () => void; disabled?: boolean; type?: "button" | "submit" }) {
  return <motion.button type={type} whileTap={{ scale: 0.97 }} onClick={onClick} disabled={disabled} className="type-subhead flex h-11 items-center gap-1.5 rounded-full bg-ink px-5 font-semibold text-ink-foreground disabled:opacity-40">{children}</motion.button>;
}

/* ---------- one-shot intents (e.g. "New project" in the + menu opens the wizard) ---------- */
let pending: string | null = null;
const subs = new Set<() => void>();
export const intent = {
  set(v: string) { pending = v; subs.forEach((f) => f()); },
  take(v: string) { if (pending !== v) return false; pending = null; return true; },
  use() { return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => pending, () => null); },
};

export const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
