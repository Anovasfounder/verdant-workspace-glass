"use client";

// One search field for every list page, with suggestions from the page's own records.
// Focus shows a few to start from; typing narrows them (names that start with the text first).
// Picking one fills the search, so the list below shows just that. ↑ ↓ Enter Esc work.
import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Search, X } from "lucide-react";

export interface Suggestion { label: string; hint?: string }

const norm = (s: string) => s.toLowerCase().trim();

export function SearchBox({ value, onChange, placeholder, label, suggestions, className = "", onEnter }: {
  value: string; onChange: (v: string) => void; placeholder: string; label?: string;
  suggestions: Suggestion[]; className?: string; onEnter?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();
  const q = norm(value);
  const shown = useMemo(() => {
    const seen = new Set<string>();
    const unique = suggestions.filter((s) => s.label.trim() && !seen.has(norm(s.label)) && seen.add(norm(s.label)));
    if (!q) return unique.slice(0, 5);
    const starts = unique.filter((s) => norm(s.label).startsWith(q));
    const has = unique.filter((s) => !norm(s.label).startsWith(q) && `${s.label} ${s.hint ?? ""}`.toLowerCase().includes(q));
    return [...starts, ...has].filter((s) => norm(s.label) !== q).slice(0, 6);
  }, [suggestions, q]);
  const show = open && shown.length > 0;
  const pick = (s: Suggestion) => { onChange(s.label); setOpen(false); };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && shown.length) { e.preventDefault(); setOpen(true); setAt((i) => (i + 1) % shown.length); }
    else if (e.key === "ArrowUp" && shown.length) { e.preventDefault(); setAt((i) => (i - 1 + shown.length) % shown.length); }
    else if (e.key === "Enter") { if (show && shown[at]) { e.preventDefault(); pick(shown[at]); } else onEnter?.(); }
    else if (e.key === "Escape" && open) { e.stopPropagation(); setOpen(false); }
  };
  const mark = (text: string) => {
    const i = q ? text.toLowerCase().indexOf(q) : -1;
    if (i < 0) return text;
    return <>{text.slice(0, i)}<span className="font-semibold text-foreground">{text.slice(i, i + q.length)}</span>{text.slice(i + q.length)}</>;
  };
  return (
    <div ref={box} className={`relative min-w-0 ${className}`}
      onBlur={(e) => { if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <label className="input-capsule flex h-11 w-full items-center gap-2 rounded-full px-4">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
        <input value={value} placeholder={placeholder} aria-label={label ?? placeholder} role="combobox" aria-expanded={show} aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={show ? `${listId}-${at}` : undefined}
          onChange={(e) => { onChange(e.target.value); setOpen(true); setAt(0); }} onFocus={() => { setOpen(true); setAt(0); }} onKeyDown={onKey}
          className="type-subhead w-full min-w-0 bg-transparent outline-none placeholder:text-muted-foreground" />
        {value && <button type="button" aria-label="Clear search" onClick={() => { onChange(""); setOpen(true); }} className="-mr-1.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"><X className="h-3.5 w-3.5" /></button>}
      </label>
      <AnimatePresence>
        {show && (
          <motion.ul id={listId} role="listbox" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }} transition={{ duration: 0.18 }}
            className="pop-glass absolute inset-x-0 top-full z-50 mt-2 rounded-[22px] p-1.5">
            {!q && <li className="type-caption px-3 pb-1 pt-1.5 text-muted-foreground" aria-hidden>Suggestions</li>}
            {shown.map((s, i) => (
              <li key={s.label} id={`${listId}-${i}`} role="option" aria-selected={i === at}>
                <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setAt(i)} onClick={() => pick(s)}
                  className={`flex h-11 w-full items-center gap-3 rounded-[16px] px-3 text-left transition-colors ${i === at ? "bg-foreground/[0.06]" : ""}`}>
                  <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span className="type-callout min-w-0 flex-1 truncate text-foreground/80">{mark(s.label)}</span>
                  {s.hint && <span className="type-footnote max-w-[45%] shrink-0 truncate text-muted-foreground">{s.hint}</span>}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
