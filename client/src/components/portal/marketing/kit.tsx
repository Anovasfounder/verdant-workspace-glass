// The plain database look shared by the Marketing tabs: a glass surface, a toolbar row,
// a sortable table with property headers, and the small fields the item pages use.
import { playSound } from "@/lib/chime";
import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { DeleteButton } from "../DeleteButton";
import { GhostBtn, InkBtn, fieldCls } from "../Forms";
import { haptic } from "../Sheet";

export function Surface({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`glass rise-in min-w-0 rounded-[28px] p-3 sm:p-4 ${className}`}>{children}</div>;
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="mb-3 flex flex-wrap items-center gap-2">{children}</div>;
}

export function NewButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={() => { haptic(); onClick(); }} className="type-subhead ml-auto flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 font-medium text-ink-foreground">
      <Plus className="h-4 w-4" />{children}
    </button>
  );
}

export function Tag({ tone, children }: { tone?: string; children: ReactNode }) {
  return <span className={`type-footnote inline-flex shrink-0 items-center whitespace-nowrap rounded-[8px] px-2 py-0.5 font-medium ${tone ?? "bg-foreground/[0.07]"}`}>{children}</span>;
}

export function Dot({ color }: { color: string }) {
  return <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />;
}

export interface Column<T> {
  key: string; label: string; icon?: ReactNode; align?: "right"; className?: string;
  render: (row: T) => ReactNode;
  /** Makes the header sortable. */
  value?: (row: T) => string | number;
}

export function Table<T extends { id: string }>({ columns, rows, onOpen, empty, onAdd, addLabel = "New" }: {
  columns: Column<T>[]; rows: T[]; onOpen?: (row: T) => void; empty: string; onAdd?: () => void; addLabel?: string;
}) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const col = columns.find((c) => c.key === sort?.key);
  const list = sort && col?.value
    ? [...rows].sort((a, b) => { const x = col.value!(a), y = col.value!(b); return (x < y ? -1 : x > y ? 1 : 0) * sort.dir; })
    : rows;
  return (
    <div className="min-w-0 overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-[var(--hairline)]">
            {columns.map((c) => {
              const on = sort?.key === c.key;
              const head = <>{c.icon}{c.label}{on && (sort.dir === 1 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}</>;
              const cls = `type-footnote flex h-9 items-center gap-1.5 whitespace-nowrap px-3 font-medium text-muted-foreground [&_svg]:h-3.5 [&_svg]:w-3.5 ${c.align === "right" ? "ml-auto" : ""}`;
              return (
                <th key={c.key} aria-sort={on ? (sort.dir === 1 ? "ascending" : "descending") : undefined} className="p-0 font-normal">
                  {c.value
                    ? <button type="button" onClick={() => setSort(!on ? { key: c.key, dir: 1 } : sort.dir === 1 ? { key: c.key, dir: -1 } : null)} className={`${cls} hover:text-foreground`}>{head}</button>
                    : <span className={cls}>{head}</span>}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {list.map((row) => (
            <tr key={row.id} onClick={onOpen ? () => onOpen(row) : undefined}
              className={`border-b border-[var(--hairline)] ${onOpen ? "cursor-pointer transition-colors hover:bg-foreground/[0.04]" : ""}`}>
              {columns.map((c, i) => (
                <td key={c.key} className={`type-subhead h-12 px-3 py-2 ${c.align === "right" ? "text-right tabular-nums" : ""} ${c.className ?? "whitespace-nowrap"}`}>
                  {i === 0 && onOpen
                    ? <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(row); }} className="block max-w-full text-left font-medium">{c.render(row)}</button>
                    : c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!list.length && <p className="type-subhead px-3 py-8 text-center text-muted-foreground">{empty}</p>}
      {onAdd && <button type="button" onClick={() => { haptic(); onAdd(); }} className="type-subhead flex h-11 w-full items-center gap-2 rounded-[12px] px-3 text-muted-foreground transition-colors hover:bg-foreground/[0.04] hover:text-foreground"><Plus className="h-4 w-4" />{addLabel}</button>}
    </div>
  );
}

/** A dropdown property, looking like every other form field. */
export function Select<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: readonly T[] | readonly { id: T; label: string }[]; label?: string }) {
  return (
    <select value={value} aria-label={label} onChange={(e) => onChange(e.target.value as T)} className={fieldCls}>
      {items.map((x) => (typeof x === "string" ? <option key={x} value={x}>{x}</option> : <option key={x.id} value={x.id}>{x.label}</option>))}
    </select>
  );
}

/** A whole number from 0 up; an empty box means 0. */
export function NumberField({ value, onChange, placeholder }: { value: number; onChange: (v: number) => void; placeholder?: string }) {
  return (
    <input inputMode="numeric" value={value || ""} placeholder={placeholder ?? "0"}
      onChange={(e) => onChange(Math.min(1_000_000_000, Number(e.target.value.replace(/\D/g, "")) || 0))} className={`${fieldCls} tabular-nums`} />
  );
}

/** Footer of an item's page: delete (asks twice) on the left, cancel and save on the right. */
export function PageFooter({ onDelete, onCancel, onSave, disabled }: { onDelete?: (() => void) | undefined; onCancel: () => void; onSave: () => void; disabled?: boolean }) {
  const [sure, setSure] = useState(false);
  return (
    <>
      {onDelete && <DeleteButton size="md" onClick={() => {
        if (!sure) return setSure(true);
        onDelete();
        playSound("delete");
      }}>{sure ? "Confirm delete" : "Delete"}</DeleteButton>}
      <span className="flex-1" />
      <GhostBtn onClick={onCancel}>Cancel</GhostBtn>
      <InkBtn onClick={onSave} disabled={disabled ?? false}>Save</InkBtn>
    </>
  );
}
