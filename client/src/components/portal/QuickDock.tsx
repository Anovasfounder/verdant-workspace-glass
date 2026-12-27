import { calculate } from "@/lib/calculate";
import { removeWithUndo } from "./UndoToast";
import { useBusiness } from "@/lib/business";
import { AnimatePresence, motion, useIsPresent, usePresenceData } from "framer-motion";
import { useReducedMotion } from "@/lib/motion-pref";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "@/lib/session";
import { AssistantPanel } from "./AssistantPanel";
import { useIsPhone } from "./FullScreenChat";
import type { Audience } from "@/data/assistant";
import { ArrowDownUp, Check, ChevronRight, CircleCheck, Copy, Plus, } from "lucide-react";
import { PaperStack } from "./PaperStack";
import { LeeBot, LeeBotProvider } from "./LeeBot";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { DockPanel as Panel } from "./DockPanel";
import { GenieHost } from "./GenieHost";
import { foldSideForLee } from "./SideNav";
import { MeetingsPanel } from "./Meetings";
import { QuickPicks, fieldCls } from "./Forms";
import { Segmented } from "./Widgets";
import { RollingNumber } from "./RollingNumber";
import { haptic, useSheet } from "./Sheet";
import { cleanAmount, gstCalc, gstLines, gstRates, type GstDirection, type GstSupply } from "@/data/gst";
import { profileStore } from "@/lib/profile";
import { usesServerData } from "@/lib/store";
import { readTasks, updateTasks } from "@/lib/tasks";
import { useWorkspaceData, type Todo } from "@/data/workspace";
import { DeleteButton } from "./DeleteButton";
import { QuickPayHost, quickPay } from "./QuickPayRequest";
import { useAccess } from "./Workspace";
import { warmLeeVoice } from "./LeeSpeech";
import { OPEN_LEE } from "./LeeIntro";

type Tool = "meet" | "todo" | "calc" | "pay";
const spring = { type: "spring", stiffness: 420, damping: 34 } as const;

export function QuickDock({ storageKey = "todo", audience = "freelancer" }: { storageKey?: string; audience?: Audience }) {
  const session = useSession();
  const accountId = session?.accountId;
  const accountKey = accountId ? `${storageKey}:account:${accountId}` : storageKey;
  const historyKey = session ? `quicklee:lee-history:v1:${JSON.stringify([session.accountId, session.userId, session.actingAs, audience])}` : "";
  const [open, setOpen] = useState<Tool | "ai" | "chat" | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const launcher = useRef<HTMLDivElement>(null);
  const mobileLauncher = useRef<HTMLButtonElement>(null);
  const shiftRef = useRef(false);
  const showLee = useCallback(() => setOpen((tool) => tool === "chat" ? tool : "ai"), []);
  useEffect(() => {
    if (window.location.pathname === "/demo" && window.location.hash === "#lee") setOpen("chat");
  }, []);
  const { current, open: openSheet } = useSheet();
  // Phones: Lee takes the whole screen (FullScreenChat) instead of a floating panel.
  const phone = useIsPhone();
  // The launcher stays visible across sheets. Auxiliary dock panels still reset on navigation.
  useEffect(() => { setOpen((tool) => tool === "chat" || tool === "ai" ? tool : null); }, [current]);
  // Have Lee's voice ready before the first Read aloud.
  useEffect(() => warmLeeVoice(), []);
  const collapseLee = useCallback(() => {
    setOpen(null);
    if (phone) mobileLauncher.current?.focus({ preventScroll: true });
    else requestAnimationFrame(() => launcher.current?.querySelector<HTMLButtonElement>("[data-lee-toggle]")?.focus({ preventScroll: true }));
  }, [phone]);
  useEffect(() => {
    const reveal = () => {
      showLee();
      launcher.current?.querySelector<HTMLElement>('[aria-label="Search chats"], [data-lee-composer] textarea:not([inert] *)')?.focus();
    };
    const onKey = (e: KeyboardEvent) => {
      if (document.documentElement.classList.contains("layer-open")) return;
      if (e.key === "Tab" && (open === "ai" || open === "chat")) {
        const modal = document.querySelector<HTMLElement>('.lee-pane.is-wide, [data-fullchat][aria-label="Ask Lee"]');
        if (modal) {
          const items = Array.from(modal.querySelectorAll<HTMLElement>('button, input, textarea, a[href]'))
            .filter((el) => el.tabIndex >= 0 && !el.matches(":disabled") && !el.closest("[inert]") && el.getClientRects().length);
          const index = items.findIndex((el) => el === document.activeElement);
          if (items.length && (index < 0 || index === (e.shiftKey ? 0 : items.length - 1))) {
            e.preventDefault();
            items.at(e.shiftKey ? -1 : 0)?.focus();
          }
        }
      }
      if (e.key === "Escape" && open) {
        if (open === "ai" || open === "chat") {
          e.stopImmediatePropagation();
          const dismiss = document.querySelector<HTMLButtonElement>("[data-lee-dismiss]:not([inert] *)");
          if (dismiss) return dismiss.click();
          collapseLee();
        } else setOpen(null);
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.code === "KeyL" &&
        !document.querySelector('.modal-scrim, [aria-modal="true"]:not(.sheet-panel, .lee-pane, [data-fullchat][aria-label="Ask Lee"])')) {
        e.preventDefault();
        reveal();
      }
    };
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element;
      if (open && open !== "chat" && !root.current?.contains(target) && !launcher.current?.contains(target) && !target.closest?.('[data-fullchat][aria-label="Ask Lee"]')) setOpen(null);
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onDown, true);
    // "Ask Lee" on the Meet Lee card.
    window.addEventListener(OPEN_LEE, reveal);
    return () => {
      window.removeEventListener(OPEN_LEE, reveal);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onDown, true);
    };
  }, [open, phone, showLee, collapseLee]);
  // Docked Lee takes the right side, so the menu folds to give the cards room. Opening the menu
  // again puts Lee away. Below 1080px Lee floats over the page, so the menu is left alone.
  const docked = !phone && open === "chat";
  useEffect(() => {
    if (!docked) return;
    const wide = window.matchMedia("(min-width: 1080px)");
    let release: (() => void) | undefined;
    const sync = () => {
      release?.();
      release = wide.matches ? foldSideForLee(() => setOpen(null)) : undefined;
    };
    sync();
    wide.addEventListener("change", sync);
    return () => { wide.removeEventListener("change", sync); release?.(); };
  }, [docked]);
  // Client meetings open the existing portal sheet from the button above Lee.
  // Request payment (bill extra work in one short form) for anyone who can send invoices.
  const { can } = useAccess();
  const billing = audience === "freelancer" && can("documents") && can("money");
  const tools: { id: Tool; label: string; icon: GlossName }[] = [
    { id: "meet", label: "Meetings", icon: "calendar" },
    ...(billing ? [{ id: "pay" as const, label: "Request payment", icon: "wallet" as const }] : []),
    ...(audience === "freelancer" ? [
      { id: "calc" as const, label: "Calculator", icon: "calculator" as const },
      { id: "todo" as const, label: "To-do", icon: "todo" as const },
    ] : []),
  ];
  return (
    <>
      <div ref={launcher} className="contents" data-lee-open={open === "ai" || open === "chat" ? "" : undefined}
        data-lee-split={!phone && open === "chat" ? "" : undefined}>
        <LeeBotProvider>
          {phone && (
            <button ref={mobileLauncher} data-tour="lee" type="button" aria-label="Ask Lee" onClick={showLee} aria-expanded={open === "ai" || open === "chat"} aria-keyshortcuts="Alt+L"
              className="pop-glass fixed bottom-20 right-4 z-[72] grid size-12 place-items-center rounded-full">
              {open === "ai" || open === "chat" ? <span className="size-9" /> : <LeeBot mood="idle" size={36} />}
            </button>
          )}
          <AssistantPanel key={historyKey} who={audience} todoKey={accountKey} historyKey={historyKey} full={phone} open={open === "ai" || open === "chat"}
            chatting={open === "chat"} onChat={() => setOpen("chat")} onOpen={showLee} onClose={collapseLee} />
        </LeeBotProvider>
      </div>
      <div ref={root} className="quick-dock fixed bottom-[8.5rem] right-3 z-40 flex flex-col items-end gap-3 sm:right-6 md:bottom-8 md:flex-row md:items-end">
        {/* Opening grows the panel out of its own dock icon, closing shrinks it back in (Shift-click
            for slow motion). */}
        <GenieHost open={open && open !== "ai" && open !== "chat" ? open : null} slow={() => { const s = shiftRef.current; shiftRef.current = false; return s; }}
          icon={(id) => root.current?.querySelector<HTMLElement>(`[data-dock-icon="${id}"]`) ?? null}>
          {(tool) => tool === "meet" ? <MeetingsPanel onClose={() => setOpen(null)} /> : tool === "todo" ? <TodoPanel key={accountKey} storageKey={accountKey} onClose={() => setOpen(null)} /> : tool === "calc" ? <CalcPanel onClose={() => setOpen(null)} /> : null}
        </GenieHost>
        <nav data-tour="quick" className="glass flex flex-col gap-2 rounded-full p-2" aria-label="Quick tools">
          {tools.map((t) => (
            <button key={t.id} data-dock-icon={t.id} onClick={(e) => {
              shiftRef.current = e.shiftKey;
              if (t.id === "pay") {
                setOpen(null);
                quickPay.open();
                return;
              }
              if (audience === "client" && t.id === "meet") {
                setOpen(null);
                openSheet("meetings");
                return;
              }
              setOpen((v) => (v === t.id ? null : t.id));
            }} title={t.label} aria-label={t.label}
              className={`tool-shine ${open && open !== "ai" && open !== t.id ? "max-md:hidden" : ""} relative grid h-11 w-11 place-items-center overflow-hidden rounded-full transition-transform hover:scale-105 active:scale-95 ${open === t.id ? "ink-ball on-ink" : "gloss-btn"}`}>
              <GlossIcon name={t.icon} className="relative !h-[26px] !w-[26px]" />
            </button>
          ))}
        </nav>
        {billing && <QuickPayHost />}
      </div>
    </>
  );
}

// AnimatePresence keeps the removed row just long enough to burn away.
// A fold also hides rows, so pass the current fold state into the exit variants.
const taskExit = {
  fold: { opacity: 0, y: -18, scale: 0.9, rotate: -3, transition: { duration: 0.18 } },
  burn: { opacity: [1, 1, 0], transition: { duration: 0.8, times: [0, 0.85, 1] } },
  instant: { opacity: 0, transition: { duration: 0 } },
};
const burnEdge = [0, 8, 3, 17, 10, 24, 15, 19, 7, 16, 3, 14, 0];
const burnMask = (y: number) => `polygon(0 0,100% 0,${burnEdge.map((depth, i) => `${100 - i * 100 / 12}% ${y - depth}%`).join(",")})`;

function TaskEmbers({ done }: { done: boolean }) {
  const present = useIsPresent();
  const folded = usePresenceData();
  if (present || (folded && done)) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-full">
      <motion.svg viewBox="0 0 100 100" preserveAspectRatio="none"
        className="absolute inset-0 size-full drop-shadow-[0_0_3px_#ff6200]"
        initial={{ y: "124%" }} animate={{ y: "0%" }} transition={{ duration: 0.7, ease: "linear" }}
        style={{ overflow: "visible" }}>
        <polyline points={burnEdge.map((d, i) => `${100 - i * 100 / 12},${-d}`).join(" ")}
          stroke="#ffb135" strokeWidth="2" vectorEffect="non-scaling-stroke" fill="none" />
      </motion.svg>
      {Array.from({ length: 22 }, (_, i) => (
        <motion.i key={i} className="absolute size-0.5 rounded-full bg-amber-300 shadow-[0_0_4px_1px_#f97316]"
          style={{ left: `${(i * 37) % 100}%`, top: `${80 - (i * 19) % 70}%` }}
          initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0], y: -14, x: i % 2 ? 8 : -8 }}
          transition={{ delay: (i * 19 % 70) / 160, duration: 0.32 }} />
      ))}
    </span>
  );
}

function TodoPanel({ storageKey, onClose }: { storageKey: string; onClose: () => void }) {
  const reduced = useReducedMotion();
  const fallback = useWorkspaceData().todos;
  const profile = profileStore.use();
  const [local, setLocal] = useState(() => readTasks(storageKey, fallback));
  const list = usesServerData() ? profile?.todos ?? local : local;
  const setList = (update: (tasks: Todo[]) => Todo[]) => setLocal(updateTasks(storageKey, fallback, update));
  const [text, setText] = useState("");
  const [folded, setFolded] = useState(false);
  const done = list.filter((t) => t.done).length;
  const pct = list.length ? Math.round((done / list.length) * 100) : 0;
  const time = useMemo(() => new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }), []);
  const add = () => { const t = text.trim(); if (!t) return; setList((l) => [...l, { id: crypto.randomUUID(), text: t, done: false }]); setText(""); };
  const bars = 28;
  return (
    <Panel title="Today's tasks" sub={`Reminders · ${time}`} onClose={onClose}>
      <div className="shrink-0 px-5 pt-4">
        <div className="flex min-h-10 items-center justify-between text-[12px]">
          <span role="status" className="text-muted-foreground">{done} of {list.length} done · <b className="font-semibold text-primary">{pct}%</b></span>
          {done > 0 && <button type="button" aria-expanded={!folded} onClick={() => { haptic(); setFolded(!folded); }}
            className="capsule flex min-h-10 items-center gap-1 pl-1.5 pr-3 font-medium">
            <PaperStack bound={folded} />{folded ? `Show ${done} done` : "Fold done"}
          </button>}
        </div>
        <div className="mt-2 flex h-6 gap-[3px] rounded-full p-1 capsule">
          {Array.from({ length: bars }).map((_, i) => (
            <motion.span key={i} className="flex-1 rounded-full" animate={{ backgroundColor: i < Math.round((pct / 100) * bars) ? "var(--primary)" : "var(--muted)", opacity: i < Math.round((pct / 100) * bars) ? 1 - (i / bars) * 0.3 : 1 }} transition={{ delay: i * 0.012 }} />
          ))}
        </div>
      </div>
      <ul className="mt-4 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 pb-1 [scrollbar-width:none]">
        <AnimatePresence initial={false} custom={folded}>
          {list.filter((t) => !folded || !t.done).map((t) => (
            <motion.li key={t.id} layout={reduced ? false : "position"} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}
              exit="leave" variants={{ leave: (fold: boolean) => reduced ? taskExit.instant : fold && t.done ? taskExit.fold : taskExit.burn }}
              transition={spring} className="relative">
              <motion.div className="capsule group flex items-center gap-3 py-2 pl-2.5 pr-2"
                variants={{ leave: (fold: boolean) => reduced || (fold && t.done) ? {} : {
                  clipPath: [burnMask(124), burnMask(0)], transition: { duration: 0.7, ease: "linear" },
                } }}>
                <button aria-pressed={t.done} onClick={() => setList((l) => l.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))} aria-label={t.done ? "Mark not done" : "Mark done"}
                  className={`task-tick grid h-6 w-6 shrink-0 place-items-center rounded-full transition-colors ${t.done ? "bg-success text-primary-foreground" : "gloss-btn"}`}>
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                </button>
                <span className={`min-w-0 flex-1 truncate text-[13px] transition-colors ${t.done ? "text-muted-foreground" : ""}`}><span className="task-ink">{t.text}</span></span>
                {t.done && <span className="capsule-done flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium"><CircleCheck className="h-3 w-3" /> Done</span>}
                <DeleteButton iconOnly size="xs" aria-label="Delete task" onClick={() => {
                  const at = list.findIndex((x) => x.id === t.id);
                  void removeWithUndo({ ask: false, done: "To-do deleted", remove: () => setList((l) => l.filter((x) => x.id !== t.id)),
                    undo: () => setList((l) => (l.some((x) => x.id === t.id) ? l : [...l.slice(0, at), t, ...l.slice(at)])) });
                }} className="opacity-0 focus-visible:opacity-100 group-hover:opacity-100 max-sm:opacity-100" />
              </motion.div>
              {!reduced && <TaskEmbers done={t.done} />}
            </motion.li>
          ))}
        </AnimatePresence>
        {folded && done > 0 && done === list.length && <li className="flex flex-col items-center py-4 text-center">
          <PaperStack bound label="DONE" count={done} />
          <p className="text-sm font-medium">All tasks complete</p>
        </li>}
        {list.length === 0 && <li className="py-6 text-center text-[13px] text-muted-foreground">All clear. Add your first task.</li>}
      </ul>
      <form onSubmit={(e) => { e.preventDefault(); add(); }} className="m-4 mt-3 flex shrink-0 items-center gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Add a task…" aria-label="New task" className={`${fieldCls} min-w-0 flex-1`} />
        <button aria-label="Add task" className="grid h-12 w-12 shrink-0 place-items-center rounded-[10px] bg-ink text-ink-foreground transition-transform active:scale-95"><Plus className="h-5 w-5" /></button>
      </form>
    </Panel>
  );
}

function CalcPanel({ onClose }: { onClose: () => void }) {
  const noGst = useBusiness().gst === false;
  const [mode, setMode] = useState<"calc" | "gst">("calc");
  const [expr, setExpr] = useState("");
  const [res, setRes] = useState<string | null>(null);
  const [gstFrom, setGstFrom] = useState("");
  const keys = ["C", "÷", "×", "⌫", "7", "8", "9", "−", "4", "5", "6", "+", "1", "2", "3", "=", "0", ".", "%", ...(noGst ? [] : ["Add GST"])];
  const press = (k: string) => {
    if (k === "C") { setExpr(""); setRes(null); return; }
    if (k === "⌫") { setRes(null); setExpr((x) => x.slice(0, -1)); return; }
    if (k === "=") { const v = calculate(expr); if (v) { setRes(v); setExpr(v); } return; }
    // Hands the current figure to the GST card, which can add or take out GST at any rate.
    if (k === "Add GST") { const v = calculate(expr); setGstFrom(v && Number(v) > 0 ? v : ""); setMode("gst"); return; }
    setExpr((x) => res !== null && /^\d$/.test(k) ? k : x + k); setRes(null);
  };
  const preview = res ?? calculate(expr);
  // Type sums on the keyboard too: digits, . + - * / %, Enter or = to work it out, Backspace,
  // Delete or C to clear. The matching key lights up as if tapped.
  const [hit, setHit] = useState<string | null>(null);
  const pressRef = useRef(press);
  pressRef.current = press;
  useEffect(() => {
    if (mode !== "calc") return;
    const map: Record<string, string> = { "/": "÷", "*": "×", x: "×", X: "×", "-": "−", "+": "+", "%": "%", ".": ".", ",": ".", Enter: "=", "=": "=", Backspace: "⌫", Delete: "C", c: "C", C: "C" };
    let off = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (document.querySelector(".modal-scrim")) return;
      const k = /^\d$/.test(e.key) ? e.key : map[e.key];
      if (!k) return;
      // Enter on a focused button would also click it: count it once.
      e.preventDefault();
      pressRef.current(k);
      setHit(k);
      window.clearTimeout(off);
      off = window.setTimeout(() => setHit(null), 120);
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); window.clearTimeout(off); };
  }, [mode]);
  return (
    <Panel title={mode === "gst" ? "GST" : "Calculator"} sub={mode === "gst" ? "Add or take out GST" : "Quick math"} onClose={onClose}>
      {!noGst && <Segmented id="calc-mode" size="sm" fill className="mx-4 mt-4 shrink-0" value={mode} onChange={setMode}
        items={[{ id: "calc", label: "Calculator" }, { id: "gst", label: "GST" }]} />}
      {mode === "gst" ? <GstCard key={gstFrom} initial={gstFrom} /> : (
        <>
          <div className="mx-4 mt-3 shrink-0 rounded-[22px] capsule px-4 py-3 text-right">
            <p className="h-4 truncate text-[12px] text-muted-foreground">{expr || "0"}<span className="sr-only">. You can type on the keyboard.</span></p>
            <p className="display-num truncate text-[28px] leading-tight">{preview ? `₹${Number(preview).toLocaleString("en-IN")}` : "₹0"}</p>
          </div>
          <div className="grid min-h-[240px] flex-1 auto-rows-fr grid-cols-4 gap-2 p-4">
            {keys.map((k) => (
              <motion.button key={k} whileTap={{ scale: 0.92 }} animate={{ scale: hit === k ? 0.92 : 1 }} transition={{ duration: 0.08 }} onClick={() => press(k)}
                className={`min-h-10 rounded-full text-[14px] font-medium ${k === "=" ? "bg-success row-span-2 text-primary-foreground" : k === "Add GST" ? "capsule-done col-span-4 text-[12px]" : /[\d.]/.test(k) ? "capsule" : "gloss-btn text-muted-foreground"}`}>
                {k}
              </motion.button>
            ))}
          </div>
        </>
      )}
    </Panel>
  );
}

const rupees = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/**
 * Two stacked amounts with a round swap button between them: type a price before GST and see
 * what the client pays, or swap to take GST out of a price that already includes it. Under them,
 * the rate and how the invoice splits it (CGST + SGST inside a state, IGST across states).
 */
function GstCard({ initial }: { initial: string }) {
  const [amount, setAmount] = useState(initial);
  const [direction, setDirection] = useState<GstDirection>("add");
  const [rate, setRate] = useState(0.18);
  const [supply, setSupply] = useState<GstSupply>("intra");
  const [picking, setPicking] = useState(false);

  const r = gstCalc(Number(amount), rate, direction);
  const out = direction === "add" ? r.total : r.base;
  const label = { before: "Before GST", after: "With GST" };
  const [topLabel, bottomLabel] = direction === "add" ? [label.before, label.after] : [label.after, label.before];
  const pct = `${rate * 100}%`;
  const swap = () => { haptic(); setDirection((d) => (d === "add" ? "remove" : "add")); if (out) setAmount(String(out)); };

  return (
    <div className="flex flex-1 flex-col px-4 pb-4 pt-3">
      <div className="rounded-[24px] bg-pane p-1.5 shadow-[inset_0_0_0_1px_var(--hairline)]">
        <label className="block rounded-[18px] bg-surface px-4 py-3 shadow-[0_0_0_1px_var(--hairline)]">
          <span className="flex items-center justify-between gap-3">
            <input value={amount} onChange={(e) => setAmount(cleanAmount(e.target.value))} inputMode="decimal" placeholder="0" aria-label={`Amount ${topLabel.toLowerCase()}`}
              className="display-num min-w-0 flex-1 bg-transparent text-[30px] leading-tight outline-none placeholder:text-muted-foreground/50" />
            <span className="capsule shrink-0 px-2.5 py-1 text-[11.5px] font-medium">{topLabel}</span>
          </span>
          <span className="mt-0.5 flex justify-between text-[11.5px] text-muted-foreground"><span>{direction === "add" ? "Your price" : "What the client pays"}</span><span className="tabular-nums">{rupees(Number(amount) || 0)}</span></span>
        </label>
        <div className="relative z-10 -my-2 flex items-center gap-2 px-3">
          <motion.button type="button" onClick={swap} whileTap={{ scale: 0.9 }} animate={{ rotate: direction === "add" ? 0 : 180 }} transition={{ type: "spring", stiffness: 380, damping: 26 }}
            aria-label={direction === "add" ? "Swap: take GST out of a price" : "Swap: add GST to a price"}
            className="grid h-9 w-9 place-items-center rounded-full bg-surface text-foreground shadow-[0_0_0_4px_var(--pane),0_0_0_5px_var(--hairline)]">
            <ArrowDownUp className="h-4 w-4" />
          </motion.button>
          <span className="text-[11px] tabular-nums text-muted-foreground">{pct} GST = {rupees(r.gst)}</span>
        </div>
        <div className="rounded-[18px] bg-surface px-4 py-3 shadow-[0_0_0_1px_var(--hairline)]" aria-live="polite">
          <span className="flex items-center justify-between gap-3">
            <span className="display-num min-w-0 flex-1 truncate text-[30px] leading-tight">
              <span className={out ? undefined : "text-muted-foreground/50"}>
                <RollingNumber value={out} />
              </span>
            </span>
            <span className="capsule-done shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-medium">{bottomLabel}</span>
          </span>
          <span className="mt-0.5 block text-[11.5px] text-muted-foreground">{direction === "add" ? "What the client pays" : "Your price"}</span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2">
        <button type="button" onClick={() => setPicking((v) => !v)} aria-expanded={picking} className="rounded-[14px] px-3 py-2 text-left transition-colors hover:bg-muted/60">
          <span className="flex items-center gap-1 text-[15px] font-semibold tabular-nums">{pct}<ChevronRight className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${picking ? "rotate-90" : ""}`} /></span>
          <span className="block text-[10.5px] font-medium uppercase tracking-[0.1em] text-muted-foreground">GST rate</span>
        </button>
        <button type="button" onClick={() => setSupply((v) => (v === "intra" ? "inter" : "intra"))} className="relative rounded-[14px] px-3 py-2 text-left transition-colors before:absolute before:inset-y-2 before:left-0 before:w-px before:bg-[var(--hairline)] hover:bg-muted/60">
          <span className="flex items-center gap-1 text-[15px] font-semibold">{supply === "intra" ? "CGST + SGST" : "IGST"}<ChevronRight className="h-3.5 w-3.5 text-muted-foreground" /></span>
          <span className="block text-[10.5px] font-medium uppercase tracking-[0.1em] text-muted-foreground">{supply === "intra" ? "Same state" : "Other state"}</span>
        </button>
      </div>
      <AnimatePresence initial={false}>
        {picking && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.16 }} className="overflow-hidden px-1">
            <QuickPicks items={gstRates} value={gstRates.find((x) => x === rate)} onPick={(x) => { setRate(x); setPicking(false); }} format={(x) => `${x * 100}%`} />
          </motion.div>
        )}
      </AnimatePresence>
      <p className="mt-2 px-3 text-[11.5px] tabular-nums text-muted-foreground">{gstLines(r.gst, rate, supply).map((l) => `${l.label} ${rupees(l.amount)}`).join(" · ")}</p>

      <CopyAmount value={out} />
    </div>
  );
}

function CopyAmount({ value }: { value: number }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const request = useRef(0);
  useEffect(() => {
    request.current++;
    setState("idle");
  }, [value]);
  useEffect(() => {
    if (state === "idle") return;
    const timer = window.setTimeout(() => setState("idle"), state === "copied" ? 1900 : 3200);
    return () => window.clearTimeout(timer);
  }, [state]);

  const copy = async () => {
    const id = ++request.current;
    try {
      await navigator.clipboard.writeText(String(value));
      if (id === request.current) {
        haptic();
        setState("copied");
      }
    } catch {
      if (id === request.current) setState("failed");
    }
  };

  return (
    <motion.button type="button" whileTap={{ scale: 0.97 }} onClick={copy} disabled={!value}
      aria-label={`Copy ${rupees(value)}`}
      className="relative mt-auto flex h-11 w-full shrink-0 items-center justify-center overflow-hidden rounded-full bg-ink text-[13.5px] font-semibold text-ink-foreground disabled:opacity-40">
      <span role="status" className="flex min-w-0 items-center justify-center gap-2 px-4">
        {state === "copied" ? (
          <span className="copy-slip">
            <span className="truncate">{rupees(value)}</span>
            <span className="copy-stamp"><Check size={12} strokeWidth={3} />Copied</span>
          </span>
        ) : state === "failed" ? "Couldn't copy · Try again" : (
          <><Copy className="size-4 shrink-0" /><span className="truncate">Copy {rupees(value)}</span></>
        )}
      </span>
    </motion.button>
  );
}
