import { AnimatePresence, motion } from "framer-motion";
import { tabSwap } from "./reveal";
import { Check, X } from "lucide-react";
import { useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { Layer, Switch } from "./Widgets";

/**
 * Shared kit for big forms in modals (New project, Add client, Invite member).
 * Tally-style and solid: a white card, one or two questions per screen with a big
 * question title, bordered 10px fields, rectangular choice buttons, sliders with
 * quick picks, a thin progress bar and a footer with Back / Next.
 */

export const fieldCls = "form-field type-body h-12 w-full px-3.5";
export const areaCls = "form-field type-body w-full resize-none px-3.5 py-3";

/** Field label: callout 500 above, optional footnote hint on the right, error below.
 *  Use `group` when the child is a set of buttons (Chips, Options), so a click on the
 *  label text doesn't press the first button. */
export function Label({ label, hint, error, group, children, className = "" }: { label: string; hint?: ReactNode; error?: ReactNode; group?: boolean; children: ReactNode; className?: string }) {
  const head = <span className="type-callout flex items-baseline justify-between gap-3 font-medium text-foreground"><span>{label}</span>{hint && <span className="type-footnote font-normal text-muted-foreground">{hint}</span>}</span>;
  const tail = error ? <span className="type-footnote mt-1.5 block text-destructive">{error}</span> : null;
  if (group) return <div role="group" aria-label={label} className={`block min-w-0 ${className}`}>{head}<div className="mt-2">{children}</div>{tail}</div>;
  return (
    <label className={`block min-w-0 ${className}`}>
      {head}
      <span className="mt-2 block">{children}</span>
      {tail}
    </label>
  );
}

/** The big question at the top of a step: what this screen asks, in plain words. */
export function Question({ title, sub }: { title: ReactNode; sub?: ReactNode }) {
  return (
    <header className="mb-6">
      <h3 className="type-title-2 text-balance">{title}</h3>
      {sub && <p className="type-subhead mt-1.5 text-muted-foreground">{sub}</p>}
    </header>
  );
}

const choiceCls = (on: boolean) =>
  `rounded-[10px] border transition-[background-color,border-color,color] duration-150 ${on ? "border-ink bg-ink text-ink-foreground" : "border-foreground/15 bg-surface shadow-[0_1px_2px_oklch(0.2_0_0/0.04)] hover:border-foreground/35 dark:bg-foreground/[0.04]"}`;

/** Choice buttons (single or multi): solid rectangles, selected = ink. */
export function Chips<T extends string>({ items, value, onChange, multi }: { items: readonly T[] | { id: T; label: ReactNode }[]; value: T | T[]; onChange: (v: T) => void; multi?: boolean }) {
  const list = (items as (T | { id: T; label: ReactNode })[]).map((x) => (typeof x === "string" ? { id: x, label: x } : x));
  const on = (id: T) => (multi ? (value as T[]).includes(id) : value === id);
  return (
    <div className="flex flex-wrap gap-2">
      {list.map((x) => (
        <button key={x.id} type="button" onClick={() => onChange(x.id)} aria-pressed={on(x.id)}
          className={`type-callout flex h-11 items-center gap-2 px-4 font-medium ${choiceCls(on(x.id))}`}>
          {multi && on(x.id) && <Check className="h-4 w-4" strokeWidth={3} />}{x.label}
        </button>
      ))}
    </div>
  );
}

/** Big option cards with a title and a hint, for the main choice of a step. */
export function Options<T extends string>({ items, value, onChange, cols = 2 }: { items: { id: T; label: ReactNode; hint?: ReactNode; icon?: ReactNode }[]; value: T; onChange: (v: T) => void; cols?: 1 | 2 | 3 }) {
  return (
    <div className={`grid grid-cols-[minmax(0,1fr)] gap-2.5 ${cols === 3 ? "sm:grid-cols-3" : cols === 2 ? "sm:grid-cols-2" : ""}`}>
      {items.map((x) => {
        const on = value === x.id;
        return (
          <button key={x.id} type="button" onClick={() => onChange(x.id)} aria-pressed={on}
            className={`flex items-start gap-3 rounded-[12px] border p-4 text-left transition-[border-color,box-shadow] duration-150 ${on ? "border-foreground shadow-[0_0_0_1px_var(--foreground)]" : "border-foreground/15 bg-surface shadow-[0_1px_2px_oklch(0.2_0_0/0.04)] hover:border-foreground/35 dark:bg-foreground/[0.04]"}`}>
            {x.icon && <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-[8px] [&_svg]:h-4 [&_svg]:w-4 ${on ? "bg-ink text-ink-foreground" : "bg-foreground/[0.06]"}`}>{x.icon}</span>}
            <span className="min-w-0 flex-1"><span className="type-callout block font-semibold">{x.label}</span>{x.hint && <span className="type-footnote mt-0.5 block text-muted-foreground">{x.hint}</span>}</span>
            <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${on ? "border-foreground bg-foreground text-background" : "border-foreground/25"}`}>{on && <Check className="h-3 w-3" strokeWidth={3.5} />}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Small one-tap suggestions under a field (fills the field, doesn't replace typing). */
export function QuickPicks<T extends string | number>({ items, value, onPick, format = String }: { items: readonly T[]; value?: T | undefined; onPick: (v: T) => void; format?: (v: T) => ReactNode }) {
  return (
    <div className="mt-2.5 flex flex-wrap gap-1.5">
      {items.map((x) => (
        <button key={String(x)} type="button" onClick={() => onPick(x)} aria-pressed={value === x}
          className={`type-footnote h-8 px-3 font-medium ${choiceCls(value === x)}`}>{format(x)}</button>
      ))}
    </div>
  );
}

/** A range slider with the value shown big and quick picks underneath. */
export function Slider({ value, onChange, min, max, step = 1, format = String, marks, label }: { value: number; onChange: (v: number) => void; min: number; max: number; step?: number; format?: (v: number) => ReactNode; marks?: number[]; label: string }) {
  const pct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  return (
    <div className="form-field px-4 pb-4 pt-3">
      <p className="type-title-2 tabular-nums">{format(value)}</p>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label} aria-valuetext={String(format(value))} onChange={(e) => onChange(+e.target.value)}
        className="form-range mt-2" style={{ "--pct": `${pct}%` } as CSSProperties} />
      <div className="type-footnote mt-1 flex justify-between text-muted-foreground"><span>{format(min)}</span><span>{format(max)}</span></div>
      {marks && <QuickPicks items={marks} value={value} onPick={onChange} format={format} />}
    </div>
  );
}

/** Payment terms are stored as text ("Due on receipt", "Net 15"); the slider works in days. */
export const termsToDays = (t: string) => (/receipt/i.test(t) ? 0 : Number(t.replace(/\D/g, "")) || 0);
export const daysToTerms = (d: number) => (d <= 0 ? "Due on receipt" : `Net ${d}`);
export function TermsSlider({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <Slider label="Payment terms" min={0} max={90} value={termsToDays(value)} onChange={(d) => onChange(daysToTerms(d))} marks={[0, 7, 15, 30, 45, 60]}
    format={(d) => (d === 0 ? "On receipt" : `${d} days`)} />;
}

/** A row with a label, an optional hint and a switch on the right. */
export function ToggleRow({ label, hint, on, onChange }: { label: string; hint?: ReactNode; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="form-field flex items-center justify-between gap-3 px-4 py-3">
      <span className="min-w-0"><span className="type-callout block font-medium">{label}</span>{hint && <span className="type-footnote block text-muted-foreground">{hint}</span>}</span>
      <Switch on={on} onChange={onChange} label={label} />
    </div>
  );
}

/** Centered (desktop) / bottom (phone) modal with a header and a scrollable body. */
export function Modal({ title, sub, icon, onClose, children, footer, wide, size, label }: { title: ReactNode; sub?: ReactNode; icon?: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean; size?: "sm" | "md" | "lg"; label: string }) {
  const k = size ?? (wide ? "lg" : "sm");
  const w = { sm: "max-w-[520px]", md: "max-w-[620px]", lg: "max-w-[760px]" }[k];
  // A fixed height per size: switching tabs or steps never makes the popup grow or shrink; the body scrolls.
  const h = { sm: "h-[min(680px,92dvh)]", md: "h-[min(760px,92dvh)]", lg: "h-[min(820px,92dvh)]" }[k];
  return (
    <Layer onClose={onClose}>
      <motion.div className="modal-scrim fixed inset-0 z-[85] grid place-items-end p-2 sm:place-items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
        <motion.div role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}
          initial={{ y: 24, opacity: 0, scale: 0.98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 16, opacity: 0, scale: 0.98 }} transition={{ type: "spring", stiffness: 380, damping: 34 }}
          className={`form-card flex w-full flex-col overflow-hidden rounded-[20px] ${w} ${h}`}>
          <div className="flex items-center gap-3 border-b border-[var(--hairline)] px-6 py-4">
            {icon && <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-ink text-ink-foreground [&_svg]:h-4 [&_svg]:w-4">{icon}</span>}
            <div className="min-w-0 flex-1"><p className="type-callout truncate font-semibold">{title}</p>{sub && <p className="type-footnote truncate text-muted-foreground">{sub}</p>}</div>
            <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground"><X className="h-4 w-4" /></button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-7 pt-5">{children}</div>
          {footer && <div className="flex items-center gap-2 border-t border-[var(--hairline)] px-6 py-4">{footer}</div>}
        </motion.div>
      </motion.div>
    </Layer>
  );
}

/** Progress bar at the top of a wizard: one segment per step; done steps are tappable. */
export function StepRail({ steps, at, onPick }: { steps: string[]; at: number; onPick: (i: number) => void }) {
  return (
    <nav aria-label="Steps" className="mb-6">
      <ol className="flex gap-1">
        {steps.map((s, i) => (
          <li key={s} className="flex-1">
            <button type="button" disabled={i > at} onClick={() => onPick(i)} aria-label={`${i + 1}. ${s}`} aria-current={i === at ? "step" : undefined} className="block w-full py-2 disabled:cursor-default">
              <span className={`block h-1 rounded-full transition-colors duration-300 ${i <= at ? "bg-ink" : "bg-foreground/10"}`} />
            </button>
          </li>
        ))}
      </ol>
      <p className="type-footnote text-muted-foreground"><span className="font-semibold text-foreground tabular-nums">{at + 1} / {steps.length}</span> · {steps[at]}</p>
    </nav>
  );
}

/** Cross-fades the body of the current step. */
export function StepBody({ k, children }: { k: string | number; children: ReactNode }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={k} {...tabSwap}>{children}</motion.div>
    </AnimatePresence>
  );
}

/** A grouped panel inside a form. */
export function Panel({ title, right, children, className = "" }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[14px] border border-[var(--hairline)] bg-foreground/[0.025] p-4 ${className}`}>
      {(title || right) && <div className="mb-3 flex items-center justify-between gap-3"><p className="type-callout font-semibold">{title}</p>{right}</div>}
      {children}
    </section>
  );
}

export function GhostBtn({ children, onClick, disabled, label }: { children: ReactNode; onClick?: () => void; disabled?: boolean; label?: string }) {
  return <button type="button" onClick={onClick} disabled={disabled} aria-label={label} className="type-callout flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-[10px] border border-foreground/15 bg-surface px-4 font-medium transition-colors hover:border-foreground/35 disabled:opacity-40 dark:bg-foreground/[0.04]">{children}</button>;
}
export function InkBtn({ children, onClick, disabled, type = "button", form, full }: { children: ReactNode; onClick?: () => void; disabled?: boolean; type?: "button" | "submit"; form?: string; full?: boolean }) {
  return <motion.button type={type} form={form} whileTap={{ scale: 0.97 }} onClick={onClick} disabled={disabled} className={`type-callout flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-[10px] bg-ink px-5 font-semibold text-ink-foreground disabled:opacity-40 ${full ? "w-full" : ""}`}>{children}</motion.button>;
}

/** "press Enter ↵" next to the Next button. */
export function EnterHint() {
  return <span className="type-footnote hidden items-center gap-1.5 text-muted-foreground sm:flex">press <kbd className="rounded-[5px] border border-foreground/15 px-1.5 py-0.5 font-sans text-[11px] font-semibold text-foreground">Enter ↵</kbd></span>;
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
