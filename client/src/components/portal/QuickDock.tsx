import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "@/lib/session";
import { useSheet } from "./Sheet";
import { AssistantPanel } from "./AssistantPanel";
import { FullScreenChat, useIsPhone } from "./FullScreenChat";
import type { Audience } from "@/data/assistant";
import { Check, CircleCheck, Plus, Trash2 } from "lucide-react";
import { Lee } from "@/components/brand/Brand";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { DockPanel as Panel } from "./DockPanel";
import { MeetingsPanel } from "./Meetings";
import { fieldCls } from "./Forms";
import { useWorkspaceData } from "@/data/workspace";

type Tool = "meet" | "todo" | "calc" | "ai";
interface Todo { id: string; text: string; done: boolean }
const spring = { type: "spring", stiffness: 420, damping: 34 } as const;

export function QuickDock({ storageKey = "todo", audience = "freelancer" }: { storageKey?: string; audience?: Audience }) {
  const accountId = useSession()?.accountId;
  const accountKey = accountId ? `${storageKey}:account:${accountId}` : storageKey;
  const [open, setOpen] = useState<Tool | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const { current, open: openSheet } = useSheet();
  // Phones: Lee takes the whole screen (FullScreenChat) instead of a floating panel.
  const phone = useIsPhone();
  // Close on an outside tap, on Escape, and whenever a sheet opens or closes.
  useEffect(() => { setOpen(null); }, [current]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); };
    const onDown = (e: PointerEvent) => { const t = e.target as Element; if (!root.current?.contains(t) && !t.closest?.("[data-fullchat]")) setOpen(null); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown, true);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("pointerdown", onDown, true); };
  }, [open]);
  // Client meetings open the existing portal sheet from the button above Lee.
  const tools: { id: Tool; label: string; icon: GlossName | null }[] = [
    { id: "meet", label: "Meetings", icon: "calendar" },
    ...(audience === "freelancer" ? [
      { id: "calc" as const, label: "Calculator", icon: "calculator" as const },
      { id: "todo" as const, label: "To-do", icon: "todo" as const },
    ] : []),
    { id: "ai", label: "Ask Lee", icon: null },
  ];
  return (
    // Phones: the panel opens above the dock (which shrinks to the open tool's button).
    // Desktop: it opens beside the dock, bottom edges aligned, so a tall panel never runs off the top.
    <div ref={root} className="quick-dock fixed bottom-20 right-3 z-40 flex flex-col items-end gap-3 sm:right-6 md:bottom-8 md:flex-row md:items-end">
      {/* Slide only, no scale: scaling a parent of the blurred glass makes the browser draw the
          page behind it unblurred and enlarged for a frame. */}
      <AnimatePresence mode="wait">
        {open && !(phone && open === "ai") && (
          <motion.div key={open} initial="hidden" animate="shown" exit="hidden" variants={{ hidden: { y: 14, transition: { duration: 0.15 } }, shown: { y: 0, transition: spring } }}>
            {open === "meet" ? <MeetingsPanel onClose={() => setOpen(null)} /> : open === "todo" ? <TodoPanel key={accountKey} storageKey={accountKey} onClose={() => setOpen(null)} /> : open === "calc" ? <CalcPanel onClose={() => setOpen(null)} /> : <AssistantPanel who={audience} todoKey={accountKey} />}
          </motion.div>
        )}
      </AnimatePresence>
      {phone && (
        <FullScreenChat open={open === "ai"} label="Ask Lee">
          <AssistantPanel who={audience} todoKey={accountKey} full onClose={() => setOpen(null)} />
        </FullScreenChat>
      )}
      <nav data-tour="quick" className="glass flex flex-col gap-2 rounded-full p-2" aria-label="Quick tools">
        {tools.map((t) => (
          <button key={t.id} onClick={() => {
            if (audience === "client" && t.id === "meet") {
              setOpen(null);
              openSheet("meetings");
              return;
            }
            setOpen((v) => (v === t.id ? null : t.id));
          }} title={t.label} aria-label={t.label}
            className={`tool-shine ${open && open !== t.id ? "max-md:hidden" : ""} relative grid h-11 w-11 place-items-center overflow-hidden rounded-full transition-transform hover:scale-105 active:scale-95 ${open === t.id ? `ink-ball on-ink${t.id === "ai" ? " lee-on" : ""}` : "gloss-btn"}`}>
            {t.icon ? <GlossIcon name={t.icon} className="relative !h-[26px] !w-[26px]" /> : <Lee size={28} still={open === "ai"} className="relative" />}
          </button>
        ))}
      </nav>
    </div>
  );
}

function TodoPanel({ storageKey, onClose }: { storageKey: string; onClose: () => void }) {
  const fallback = useWorkspaceData().todos;
  // Read the saved list before the first paint: loading it in an effect drew the sample
  // tasks for one frame, so the panel flashed taller with someone else's data, then shrank.
  const [list, setList] = useState<Todo[]>(() => { try { const v = localStorage.getItem(storageKey); if (v) return JSON.parse(v) as Todo[]; } catch { /* ignore */ } return fallback; });
  const [text, setText] = useState("");
  useEffect(() => { localStorage.setItem(storageKey, JSON.stringify(list)); }, [list, storageKey]);
  const done = list.filter((t) => t.done).length;
  const pct = list.length ? Math.round((done / list.length) * 100) : 0;
  const time = useMemo(() => new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }), []);
  const add = () => { const t = text.trim(); if (!t) return; setList((l) => [...l, { id: crypto.randomUUID(), text: t, done: false }]); setText(""); };
  const bars = 28;
  return (
    <Panel title="Today's tasks" sub={`Reminders · ${time}`} onClose={onClose}>
      <div className="shrink-0 px-5 pt-4">
        <div className="flex justify-between text-[12px]"><span className="text-muted-foreground">{done} of {list.length} done</span><span className="font-semibold text-primary">{pct}%</span></div>
        <div className="mt-2 flex h-6 gap-[3px] rounded-full p-1 capsule">
          {Array.from({ length: bars }).map((_, i) => (
            <motion.span key={i} className="flex-1 rounded-full" animate={{ backgroundColor: i < Math.round((pct / 100) * bars) ? "var(--primary)" : "var(--muted)", opacity: i < Math.round((pct / 100) * bars) ? 1 - (i / bars) * 0.3 : 1 }} transition={{ delay: i * 0.012 }} />
          ))}
        </div>
      </div>
      <ul className="mt-4 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 pb-1 [scrollbar-width:none]">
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
      <form onSubmit={(e) => { e.preventDefault(); add(); }} className="m-4 mt-3 flex shrink-0 items-center gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a task…" aria-label="New task" className={`${fieldCls} min-w-0 flex-1`} />
        <button aria-label="Add task" className="grid h-12 w-12 shrink-0 place-items-center rounded-[10px] bg-ink text-ink-foreground transition-transform active:scale-95"><Plus className="h-5 w-5" /></button>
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
      <div className="mx-4 mt-4 shrink-0 rounded-[22px] capsule px-4 py-3 text-right">
        <p className="h-4 truncate text-[12px] text-muted-foreground">{expr || "0"}</p>
        <p className="display-num truncate text-[28px] leading-tight">{preview ? `₹${Number(preview).toLocaleString("en-IN")}` : "₹0"}</p>
      </div>
      <div className="grid min-h-[260px] flex-1 auto-rows-fr grid-cols-4 gap-2 p-4">
        {keys.map((k) => (
          <motion.button key={k} whileTap={{ scale: 0.92 }} onClick={() => press(k)}
            className={`min-h-11 rounded-full text-[14px] font-medium ${k === "=" ? "bg-success row-span-2 text-primary-foreground" : k === "18% GST" ? "capsule-done col-span-4 text-[12px]" : /[\d.]/.test(k) ? "capsule" : "gloss-btn text-muted-foreground"}`}>
            {k}
          </motion.button>
        ))}
      </div>
    </Panel>
  );
}
