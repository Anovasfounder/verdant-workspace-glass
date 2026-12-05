import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSheet } from "./Sheet";
import { Calculator, Check, CircleCheck, ListTodo, Plus, Sparkles, Trash2, X } from "lucide-react";

type Tool = "todo" | "calc" | "ai";
interface Todo { id: string; text: string; done: boolean }
const seed: Todo[] = [
  { id: "1", text: "Reply to client feedback", done: true },
  { id: "2", text: "Send invoice 015", done: true },
  { id: "3", text: "Export assets for handoff", done: false },
  { id: "4", text: "Follow up with Meera", done: false },
];
const spring = { type: "spring", stiffness: 420, damping: 34 } as const;

export function QuickDock({ storageKey = "todo" }: { storageKey?: string }) {
  const [open, setOpen] = useState<Tool | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const { current } = useSheet();
  // Close on an outside tap, on Escape, and whenever a sheet opens or closes.
  useEffect(() => { setOpen(null); }, [current]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); };
    const onDown = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(null); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown, true);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("pointerdown", onDown, true); };
  }, [open]);
  const tools = [
    { id: "calc" as const, label: "Calculator", Icon: Calculator },
    { id: "todo" as const, label: "To-do", Icon: ListTodo },
    { id: "ai" as const, label: "AI", Icon: Sparkles },
  ];
  return (
    <div ref={root} className="quick-dock fixed bottom-20 right-3 z-40 flex flex-col items-end gap-3 sm:right-6 md:bottom-8">
      <AnimatePresence mode="wait">
        {open && (
          <motion.div key={open} initial={{ opacity: 0, y: 14, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.97, transition: { duration: 0.15 } }} transition={spring} className="origin-bottom-right">
            {open === "todo" ? <TodoPanel storageKey={storageKey} onClose={() => setOpen(null)} /> : open === "calc" ? <CalcPanel onClose={() => setOpen(null)} /> : <AIPanel onClose={() => setOpen(null)} />}
          </motion.div>
        )}
      </AnimatePresence>
      <nav className="glass flex flex-col gap-2 rounded-full p-2" aria-label="Quick tools">
        {tools.map((t) => (
          <button key={t.id} onClick={() => setOpen((v) => (v === t.id ? null : t.id))} title={t.label} aria-label={t.label}
            className={`tool-shine ${t.id === "ai" ? "tool-shine-loop" : ""} relative grid h-11 w-11 place-items-center overflow-hidden rounded-full transition-transform hover:scale-105 active:scale-95 ${open === t.id ? "ink-ball" : "gloss-btn"}`}>
            {t.id === "ai" ? (
              <span className="anim-wiggle relative grid">
                <t.Icon className="h-[18px] w-[18px] text-primary" strokeWidth={2} />
              </span>
            ) : <t.Icon className="relative h-[18px] w-[18px]" strokeWidth={2} />}
          </button>
        ))}
      </nav>
    </div>
  );
}

function Panel({ title, sub, onClose, children }: { title: string; sub: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="relative w-[min(340px,calc(100vw-24px))]">
      <div className="pop-glass relative max-h-[calc(100dvh-230px)] overflow-y-auto overscroll-contain rounded-[30px] [scrollbar-width:none] md:max-h-[calc(100dvh-200px)]">
        <div className="flex items-start justify-between px-5 pt-5">
          <div><p className="text-[12px] text-muted-foreground">{sub}</p><h3 className="text-[17px]">{title}</h3></div>
          <button onClick={onClose} aria-label="Close" className="capsule grid h-8 w-8 place-items-center text-muted-foreground"><X className="h-3.5 w-3.5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function TodoPanel({ storageKey, onClose }: { storageKey: string; onClose: () => void }) {
  const [list, setList] = useState<Todo[]>(seed);
  const [text, setText] = useState("");
  useEffect(() => { try { const v = localStorage.getItem(storageKey); if (v) setList(JSON.parse(v)); } catch { /* ignore */ } }, [storageKey]);
  useEffect(() => { localStorage.setItem(storageKey, JSON.stringify(list)); }, [list, storageKey]);
  const done = list.filter((t) => t.done).length;
  const pct = list.length ? Math.round((done / list.length) * 100) : 0;
  const time = useMemo(() => new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }), []);
  const add = () => { const t = text.trim(); if (!t) return; setList((l) => [...l, { id: crypto.randomUUID(), text: t, done: false }]); setText(""); };
  const bars = 28;
  return (
    <Panel title="Today's tasks" sub={`Reminders · ${time}`} onClose={onClose}>
      <div className="px-5 pt-4">
        <div className="flex justify-between text-[12px]"><span className="text-muted-foreground">{done} of {list.length} done</span><span className="font-semibold text-primary">{pct}%</span></div>
        <div className="mt-2 flex h-6 gap-[3px] rounded-full p-1 capsule">
          {Array.from({ length: bars }).map((_, i) => (
            <motion.span key={i} className="flex-1 rounded-full" animate={{ backgroundColor: i < Math.round((pct / 100) * bars) ? "var(--primary)" : "var(--muted)", opacity: i < Math.round((pct / 100) * bars) ? 1 - (i / bars) * 0.3 : 1 }} transition={{ delay: i * 0.012 }} />
          ))}
        </div>
      </div>
      <ul className="mt-4 flex max-h-[260px] flex-col gap-2 overflow-y-auto px-4 pb-1 [scrollbar-width:none]">
        <AnimatePresence initial={false}>
          {list.map((t) => (
            <motion.li key={t.id} layout="position" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30, transition: { duration: 0.15 } }} transition={spring}
              className="capsule group flex items-center gap-3 py-2 pl-2.5 pr-2">
              <button onClick={() => setList((l) => l.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))} aria-label={t.done ? "Mark not done" : "Mark done"}
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-full transition-colors ${t.done ? "bg-success text-primary-foreground" : "gloss-btn"}`}>
                {t.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
              </button>
              <span className={`min-w-0 flex-1 truncate text-[13px] transition-colors ${t.done ? "text-muted-foreground line-through decoration-muted-foreground/40" : ""}`}>{t.text}</span>
              {t.done && <span className="capsule-done flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium"><CircleCheck className="h-3 w-3" /> Done</span>}
              <button onClick={() => setList((l) => l.filter((x) => x.id !== t.id))} aria-label="Delete task" className="grid h-6 w-6 place-items-center rounded-full text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"><Trash2 className="h-3.5 w-3.5" /></button>
            </motion.li>
          ))}
        </AnimatePresence>
        {list.length === 0 && <li className="py-6 text-center text-[13px] text-muted-foreground">All clear. Add your first task.</li>}
      </ul>
      <form onSubmit={(e) => { e.preventDefault(); add(); }} className="m-4 mt-3 flex items-center gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a task…" className="capsule h-11 min-w-0 flex-1 px-4 text-[13px] outline-none placeholder:text-muted-foreground" />
        <button aria-label="Add task" className="ink-ball grid h-11 w-11 shrink-0 place-items-center rounded-full transition-transform active:scale-90"><Plus className="h-5 w-5" /></button>
      </form>
    </Panel>
  );
}

function CalcPanel({ onClose }: { onClose: () => void }) {
  const [expr, setExpr] = useState("");
  const [res, setRes] = useState<string | null>(null);
  const keys = ["C", "÷", "×", "⌫", "7", "8", "9", "−", "4", "5", "6", "+", "1", "2", "3", "=", "0", ".", "%", "18% GST"];
  const calc = (e: string) => {
    const safe = e.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-");
    if (!/^[\d+\-*/.%() ]*$/.test(safe) || !safe) return null;
    try { const v = Function(`"use strict";return (${safe.replace(/%/g, "/100")})`)() as number; return Number.isFinite(v) ? String(Math.round(v * 100) / 100) : null; } catch { return null; }
  };
  const press = (k: string) => {
    if (k === "C") { setExpr(""); setRes(null); return; }
    if (k === "⌫") { setExpr((x) => x.slice(0, -1)); return; }
    if (k === "=") { const v = calc(expr); if (v) { setRes(v); setExpr(v); } return; }
    if (k === "18% GST") { const v = calc(expr); if (v) { const g = String(Math.round(Number(v) * 118) / 100); setRes(g); setExpr(g); } return; }
    setExpr((x) => x + k); setRes(null);
  };
  const preview = res ?? calc(expr);
  return (
    <Panel title="Calculator" sub="Quick math" onClose={onClose}>
      <div className="mx-4 mt-4 rounded-[22px] capsule px-4 py-3 text-right">
        <p className="h-4 truncate text-[12px] text-muted-foreground">{expr || "0"}</p>
        <p className="display-num truncate text-[28px] leading-tight">{preview ? `₹${Number(preview).toLocaleString("en-IN")}` : "₹0"}</p>
      </div>
      <div className="grid grid-cols-4 gap-2 p-4">
        {keys.map((k) => (
          <motion.button key={k} whileTap={{ scale: 0.92 }} onClick={() => press(k)}
            className={`h-11 rounded-full text-[14px] font-medium ${k === "=" ? "bg-success row-span-2 h-auto text-primary-foreground" : k === "18% GST" ? "capsule-done col-span-4 text-[12px]" : /[\d.]/.test(k) ? "capsule" : "gloss-btn text-muted-foreground"}`}>
            {k}
          </motion.button>
        ))}
      </div>
    </Panel>
  );
}

function AIPanel({ onClose }: { onClose: () => void }) {
  return (
    <Panel title="AI assistant" sub="Coming soon" onClose={onClose}>
      <div className="flex items-center gap-3 p-5">
        <span className="metal grid h-11 w-11 shrink-0 place-items-center rounded-[14px]"><Sparkles className="h-5 w-5 text-primary" /></span>
        <p className="text-[13px] text-muted-foreground">Ask about invoices, clients and deadlines. We're getting this ready.</p>
      </div>
      <div className="flex flex-wrap gap-2 px-5 pb-5">
        {["Who owes me money?", "Draft a follow-up", "Plan my day"].map((s) => <span key={s} className="capsule px-3 py-1.5 text-[12px] text-muted-foreground">{s}</span>)}
      </div>
    </Panel>
  );
}
