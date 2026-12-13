import { motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, History as HistoryIcon, LayoutGrid, Maximize2, Minimize2, SquarePen, X } from "lucide-react";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { aiEntities, aiPrompts, aiReply, leeVerbs, type AiCard, type AiContext, type Audience } from "@/data/assistant";
import { leeSnapshot } from "@/data/lee-snapshot";
import { askLee } from "@/data/lee-client";
import { readLeeHistory, saveLeeHistory, type ActionProgress, type LeeMessage } from "@/data/lee-history";
import { toCard } from "@/data/projects";
import { useWorkspaceData } from "@/data/workspace";
import { automationsStore, clientsStore, meetingsStore, useActor, useSession } from "@/lib/session";
import { useConnections } from "@/lib/connections";
import { prepareAction, runAction, type LeeAction, type RunEnv, type RunResult } from "@/lib/lee-actions";
import { usesServerData } from "@/lib/store";
import { areaCls, fieldCls } from "./Forms";
import { useMyProjects } from "./Workspace";
import { Lee, type LeeMood } from "@/components/brand/Brand";
import { LeeShortcuts } from "./LeeShortcuts";
import { useSheet } from "./Sheet";
import { FullScreenChat } from "./FullScreenChat";

/**
 * Keep the conversation mounted across layout changes and while the launcher is closed.
 * The phone view uses a portal so the keyboard can resize its composer independently.
 */
const spring = { type: "spring", stiffness: 420, damping: 34 } as const;
const NAP_MS = 60_000;
const cardIcon: Record<AiCard["kind"], GlossName> = { invoice: "wallet", draft: "documents", project: "folder", file: "documents" };
const noMessages: LeeMessage[] = [];

/** `full`: the phone layout, filling FullScreenChat edge to edge with a back button (`onClose`). */
export function AssistantPanel({ who, todoKey, historyKey, full, open, onOpen, onClose }: {
  who: Audience;
  todoKey: string;
  historyKey: string;
  full: boolean;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  const [wide, setWide] = useState(false);
  const [view, setView] = useState<"thread" | "shortcuts" | "history">("thread");
  const [history, setHistory] = useState(() => readLeeHistory(historyKey));
  const lastSaved = useRef(history);
  const [text, setText] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const requests = useRef(new Set<AbortController>());
  const msgs = history.threads.find((thread) => thread.id === history.activeId)?.messages ?? noMessages;
  const busy = msgs.some((m) => m.from === "ai" && m.pending);
  const showHistory = view === "history";
  const showShortcuts = view === "shortcuts" || (!showHistory && msgs.length === 0);
  const showThread = !showHistory && !showShortcuts;
  const [napping, setNapping] = useState(false);
  const lastMessage = msgs.at(-1);
  const lastId = lastMessage?.id;
  const lastReply = lastMessage?.from === "ai" ? lastMessage.reply : undefined;
  const data = useWorkspaceData();
  const session = useSession();
  const mine = useMyProjects();
  const clients = clientsStore.use();
  const meetings = meetingsStore.use();
  const actor = useActor();
  const conns = useConnections();
  const autos = automationsStore.use();
  const ctx: AiContext = useMemo(() => ({
    name: who === "client" ? (session?.kind === "client" ? session.name : data.client.user.name) : session?.name ?? "",
    data,
    projects: who === "client" ? [] : mine.map(toCard),
    ...(who === "client" ? {} : { clients, meetings }),
  }), [who, session, data, mine, clients, meetings]);
  // What a confirmed action needs; read fresh each time so a card confirmed later still sees today's data.
  const runEnv: RunEnv = {
    real: usesServerData(), clients, meetings, todoKey, todoFallback: data.todos,
    meet: !!conns["google-meet"],
    toCalendar: (mode) => !!conns["google-calendar"] && (mode === "meet" || autos["meeting-scheduler"] !== false),
  };
  const run = (a: LeeAction) => runAction(a, runEnv);
  const entities = useMemo(() => aiEntities(data), [data]);

  useEffect(() => {
    const pending = requests.current;
    return () => pending.forEach((request) => request.abort());
  }, []);
  useEffect(() => {
    const previous = lastSaved.current;
    if (previous === history) return;
    lastSaved.current = history;
    saveLeeHistory(historyKey, history, previous);
  }, [history, historyKey]);
  // Lee naps after a minute with nothing happening; any typing or message wakes him.
  useEffect(() => {
    setNapping(false);
    if (busy) return;
    const t = window.setTimeout(() => setNapping(true), NAP_MS);
    return () => clearTimeout(t);
  }, [msgs, text, busy]);
  useEffect(() => {
    const thread = scroller.current;
    if (open && thread) thread.scrollTo({ top: showThread ? thread.scrollHeight : 0, behavior: "instant" });
  }, [lastId, lastReply, open, showThread, showHistory, full]);

  const ask = (q: string) => {
    const t = q.trim(); if (!t || busy) return;
    setView("thread");
    onOpen();
    const id = crypto.randomUUID();
    const threadId = history.activeId ?? id;
    const turns = msgs.flatMap((m): { from: "me" | "ai"; text: string }[] => (m.from === "me" ? [{ from: "me", text: m.text }] : m.reply ? [{ from: "ai", text: m.reply.text }] : []))
      .slice(-10).map((turn) => ({ ...turn, text: turn.text.slice(0, 2000) }));
    setHistory((saved) => {
      const thread = saved.threads.find((entry) => entry.id === threadId);
      const messages: LeeMessage[] = [...(thread?.messages ?? []), { id: `${id}-q`, from: "me", text: t }, { id, from: "ai", pending: true, ms: 0 }];
      return { activeId: threadId, threads: [{ id: threadId, title: thread?.title ?? t, messages }, ...saved.threads.filter((entry) => entry.id !== threadId)] };
    });
    setText("");
    const ctrl = new AbortController();
    requests.current.add(ctrl);
    const start = performance.now();
    const prepare = (raw: Parameters<typeof prepareAction>[0]) => (who === "client" ? null : prepareAction(raw, { clients, actor }));
    askLee({ question: t, who, snapshot: leeSnapshot(who, ctx), history: turns }, ctrl.signal, () => aiReply(t, who, ctx), prepare).then((reply) => {
      requests.current.delete(ctrl);
      if (ctrl.signal.aborted) return;
      const ms = performance.now() - start;
      updateMessage(threadId, id, (message) => ({ ...message, pending: false, ms, reply }));
    });
  };
  function updateMessage(threadId: string, id: string, update: (message: Extract<LeeMessage, { from: "ai" }>) => LeeMessage) {
    setHistory((saved) => ({
      ...saved,
      threads: saved.threads.map((thread) => thread.id === threadId
        ? { ...thread, messages: thread.messages.map((message) => message.from === "ai" && message.id === id ? update(message) : message) }
        : thread),
    }));
  }
  const selectThread = (id: string | null) => {
    setHistory((saved) => ({ ...saved, activeId: id }));
    setText("");
    setView("thread");
  };

  const body = (
    <div className={full ? "flex min-h-0 flex-1 flex-col" : `flex min-h-0 flex-col ${wide ? "h-[min(540px,calc(100dvh-130px))]" : "h-[min(392px,calc(100dvh-130px))]"}`}>
      <header className="flex shrink-0 items-center gap-1 border-b border-[var(--hairline)] px-3 py-3 sm:gap-2">
        {full && <IconBtn label="Back" onClick={onClose}><ArrowLeft className="h-5 w-5" /></IconBtn>}
        <Lee size={26} still />
        <h2 className="type-callout ml-1 font-semibold">Lee</h2>
        <span className="flex-1" />
        {msgs.length > 0 && <IconBtn label={showShortcuts ? "Back to conversation" : "Quick actions"} onClick={() => setView(showShortcuts ? "thread" : "shortcuts")}><LayoutGrid className="h-[18px] w-[18px]" /></IconBtn>}
        {history.threads.length > 0 && <IconBtn label={showHistory ? "Close history" : "Chat history"} onClick={() => setView(showHistory ? "thread" : "history")}><HistoryIcon className="h-[18px] w-[18px]" /></IconBtn>}
        <IconBtn label="New chat" onClick={() => selectThread(null)}><SquarePen className="h-[18px] w-[18px]" /></IconBtn>
        {!full && <IconBtn label={wide ? "Shrink" : "Expand"} onClick={() => setWide((v) => !v)}>{wide ? <Minimize2 className="h-[18px] w-[18px]" /> : <Maximize2 className="h-[18px] w-[18px]" />}</IconBtn>}
        {!full && <IconBtn label="Collapse Lee" onClick={onClose}><X className="h-[18px] w-[18px]" /></IconBtn>}
      </header>

      <div ref={scroller} data-chat-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 [scrollbar-width:none]">
        {showHistory ? (
          <section aria-label="Chat history">
            <h3 className="px-2 pb-2 text-xs font-semibold text-muted-foreground">Chat history</h3>
            <ul className="grid gap-1">
              {history.threads.map((thread) => (
                <li key={thread.id}>
                  <button type="button" onClick={() => selectThread(thread.id)} aria-current={thread.id === history.activeId ? "true" : undefined}
                    className="block w-full truncate rounded-xl px-2 py-2.5 text-left text-sm transition-colors hover:bg-foreground/[0.06] aria-[current=true]:bg-foreground/[0.06]">
                    {thread.title}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : showShortcuts ? (
          <div>
            <LeeShortcuts who={who} onNavigate={onClose} />
            <div className="mt-3 border-t border-[var(--hairline)] px-2.5 pt-3 [&>div]:justify-start">
              <h3 className="mb-2 text-xs font-semibold text-muted-foreground">Ask Lee</h3>
              <Prompts list={aiPrompts(who, data)} onPick={ask} />
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {msgs.map((m) => m.from === "me" ? (
              <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring}
                className="type-subhead ml-auto max-w-[85%] break-words rounded-[20px] bg-ink px-4 py-2.5 text-ink-foreground">
                <Highlighted text={m.text} entities={entities} />
              </motion.div>
            ) : <Answer key={m.id} msg={m} live={m.id === lastId} napping={napping} onPick={ask} run={run} who={who} onLeave={onClose}
              onActionChange={(progress) => updateMessage(history.activeId!, m.id, (message) => ({ ...message, progress }))} />)}
          </div>
        )}
      </div>
    </div>
  );
  const composer = (
    <form data-lee-composer onSubmit={(e) => { e.preventDefault(); ask(text); }} className={full ? "shrink-0 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-1" : "p-2"}>
      <div className="capsule flex h-12 items-center gap-2 pl-2 pr-1">
        {full ? <span className="w-2" /> : <button type="button" data-lee-toggle aria-label="Toggle Lee panel" aria-expanded={open} aria-keyshortcuts="Alt+L" onClick={open ? onClose : onOpen} className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-foreground/[0.06]"><Lee size={25} still={open} /></button>}
        <input value={text} onFocus={onOpen} onChange={(e) => { onOpen(); setText(e.target.value); }} placeholder={msgs.length ? "Reply to Lee…" : "Ask Lee anything…"} aria-label="Ask Lee"
          className={`${full ? "text-[16px]" : "type-subhead"} h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground`} />
        {!full && !open && !text && <kbd aria-hidden className="shrink-0 rounded-md bg-foreground/[0.06] px-1.5 py-0.5 text-[10px] text-muted-foreground">Alt L</kbd>}
        <motion.button type="submit" aria-label="Send" disabled={!text.trim() || busy} whileTap={{ scale: 0.9 }}
          className="ink-ball grid h-10 w-10 shrink-0 place-items-center rounded-full transition-opacity disabled:opacity-40">
          <ArrowRight className="h-5 w-5" strokeWidth={2.2} />
        </motion.button>
      </div>
    </form>
  );

  if (full) return <FullScreenChat open={open} label="Ask Lee">{body}{composer}</FullScreenChat>;

  // Animate the space above the composer. The bottom edge stays pinned without scaling the glass.
  return (
    <div className={`pop-glass hidden flex-col overflow-hidden rounded-[26px] transition-[width] duration-300 ease-out motion-reduce:transition-none md:flex ${open && wide ? "w-[min(570px,calc(100vw-220px))]" : "w-[min(420px,calc(100vw-220px))]"}`}>
      <div aria-hidden={!open} inert={!open}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
        <div className="min-h-0 overflow-hidden">{body}</div>
      </div>
      {composer}
    </div>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return <button onClick={onClick} aria-label={label} title={label} className="grid h-10 w-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground">{children}</button>;
}

function Prompts({ list, onPick }: { list: string[]; onPick: (q: string) => void }) {
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {list.map((s) => <button key={s} onClick={() => onPick(s)} className="gloss-btn type-footnote rounded-full px-3 py-1.5 font-medium">{s}</button>)}
    </div>
  );
}

/** Your message with known names and topics underlined, like the tokens in the reference. */
function Highlighted({ text, entities }: { text: string; entities: string[] }) {
  const re = new RegExp(`\\b(${entities.map((e) => e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`, "gi");
  const parts = text.split(re);
  return <>{parts.map((p, i) => (i % 2 ? <span key={i} className="underline decoration-[oklch(0.78_0.16_140)] decoration-2 underline-offset-[5px]">{p}</span> : p))}</>;
}

function Answer({ msg, live, napping, onPick, run, who, onLeave, onActionChange }: {
  msg: Extract<LeeMessage, { from: "ai" }>;
  who: Audience;
  live: boolean;
  napping: boolean;
  onPick: (question: string) => void;
  run: (action: LeeAction) => Promise<RunResult>;
  onLeave: () => void;
  onActionChange: (progress: ActionProgress) => void;
}) {
  const r = msg.reply;
  const tail = !!(r?.card || r?.steps || r?.action);
  // The newest answer shows its mood for a few seconds, then Lee settles; older answers stay still.
  const [settled, setSettled] = useState(false);
  const [cheer, setCheer] = useState(false);
  useEffect(() => { if (!r) return; const t = window.setTimeout(() => setSettled(true), 3200); return () => clearTimeout(t); }, [r]);
  useEffect(() => { if (!cheer) return; const t = window.setTimeout(() => setCheer(false), 2400); return () => clearTimeout(t); }, [cheer]);
  const mood: LeeMood = msg.pending ? "dash" : cheer ? "celebrate" : live && napping ? "snoozing" : settled ? "idle" : r?.mood ?? "done";
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring} className="grid grid-cols-[28px_1fr] gap-x-3">
      <div className="flex flex-col items-center">
        <span className="grid h-7 w-7 shrink-0 place-items-center"><Lee mood={mood} size={28} still={!live} /></span>
        {tail && <span className="mt-2 w-px flex-1 bg-foreground/10" />}
        {(r?.card || r?.action) && <span className="mb-9 mt-1 h-2 w-2 shrink-0 rounded-full bg-[#7FD65C] shadow-[0_0_8px_#E2FF7A]" />}
      </div>
      <div className="min-w-0">
        <p className="type-footnote flex h-7 items-center gap-2 text-muted-foreground">
          {msg.pending ? <Working /> : <><span className="font-medium text-foreground/80">{r?.tag}</span><span className="tabular-nums">{(msg.ms / 1000).toFixed(1)}s</span></>}
        </p>
        {r && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
            <p className="type-subhead mt-1">{r.text}</p>
            {r.steps && (
              <ol className="mt-3 flex flex-col gap-2">
                {r.steps.map((s, i) => (
                  <li key={s} className="type-footnote flex items-start gap-2.5"><span className="capsule grid h-5 w-5 shrink-0 place-items-center text-[11px] font-semibold tabular-nums">{i + 1}</span><span className="pt-0.5">{s}</span></li>
                ))}
              </ol>
            )}
            {r.card && <Card card={r.card} who={who} onLeave={onLeave} onDone={() => setCheer(true)} />}
            {r.action && <ActionCard progress={msg.progress ?? { action: r.action, status: "ready", result: null }} onChange={onActionChange} run={run} onDone={() => setCheer(true)} />}
            {msg.actionNote && <p className="type-footnote mt-2 text-muted-foreground">{msg.actionNote}</p>}
            {r.prompts && <div className="mt-3 [&>div]:justify-start"><Prompts list={r.prompts} onPick={onPick} /></div>}
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}

// Where a card's button goes: the page that holds what it's about.
const cardSheet = (kind: AiCard["kind"], who: Audience) => (kind === "project" ? "projects" : kind === "invoice" && who === "client" ? "payments" : "documents");
const cardLabel: Record<AiCard["kind"], string> = { invoice: "Open invoices", draft: "Open documents", project: "Open project", file: "Open documents" };

function Card({ card, who, onLeave, onDone }: { card: AiCard; who: Audience; onLeave: () => void; onDone: () => void }) {
  const [done, setDone] = useState(false);
  const { open } = useSheet();
  const copies = !!(card.body && (card.copy || card.kind === "draft"));
  const act = () => {
    if (!copies) { onLeave(); open(cardSheet(card.kind, who)); return; }
    void navigator.clipboard?.writeText(card.body!).catch(() => undefined);
    setDone(true); onDone();
  };
  return (
    <div className="mt-4">
      <div className="flex items-center gap-3.5">
        <GlossIcon name={cardIcon[card.kind]} className="h-14 w-14" />
        <div className="min-w-0 flex-1">
          <p className="type-callout truncate font-medium">{card.title}</p>
          <p className="type-footnote truncate text-muted-foreground">{card.meta}</p>
        </div>
      </div>
      {card.body && <p className="type-footnote mt-3 rounded-[18px] bg-foreground/[0.04] px-3.5 py-2.5 italic text-muted-foreground">“{card.body}”</p>}
      {card.cta && (
        <button onClick={act} disabled={done}
          className={`type-footnote mt-3 flex h-8 items-center gap-1.5 rounded-full px-3 font-medium transition-colors ${done ? "capsule-done" : "gloss-btn"}`}>
          {done ? <><Check className="h-3.5 w-3.5" strokeWidth={2.6} /> Copied</> : <>{copies ? "Copy draft" : cardLabel[card.kind]}<ArrowRight className="h-3.5 w-3.5" /></>}
        </button>
      )}
    </div>
  );
}

const actionIcon: Record<LeeAction["type"], GlossName> = { message: "chat", todo: "todo", meeting: "calendar", document: "documents", lead: "briefcase" };
const actionCta: Record<LeeAction["type"], string> = { message: "Send", todo: "Add", meeting: "Book", document: "Create draft", lead: "Add lead" };
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/**
 * Something Lee prepared: you can edit it, then Confirm runs it with the same code the buttons
 * use (src/lib/lee-actions.ts), or Cancel drops it. Nothing happens until you press Confirm.
 */
function ActionCard({ progress, onChange, run, onDone }: { progress: ActionProgress; onChange: (progress: ActionProgress) => void; run: (a: LeeAction) => Promise<RunResult>; onDone: () => void }) {
  const { action: a, status: state, result } = progress;
  const edit = (patch: Partial<LeeAction>) => onChange({ ...progress, action: { ...a, ...patch } as LeeAction });
  const ready = state === "ready";
  const confirm = async () => {
    onChange({ action: a, status: "busy", result: null });
    const r = await run(a);
    onChange({ action: a, status: r.ok ? "done" : "ready", result: r });
    if (r.ok) onDone();
  };
  const meta = a.type === "message" ? `Chat · to ${a.client}` : a.type === "todo" ? "Your to-do list" : a.type === "meeting" ? `Meeting · ${a.client} · ${a.minutes} min` : a.type === "document" ? `Draft ${a.docKind} · ${a.client}` : `Lead · ${a.source}`;
  return (
    <div className="mt-4">
      <div className="flex items-center gap-3.5">
        <GlossIcon name={actionIcon[a.type]} className="h-14 w-14" />
        <div className="min-w-0 flex-1">
          <p className="type-callout font-medium">{a.summary}</p>
          <p className="type-footnote truncate text-muted-foreground">{meta}</p>
        </div>
      </div>
      <fieldset disabled={!ready} className="mt-3 space-y-2 disabled:opacity-70">
        {(a.type === "message" || a.type === "todo") && (
          <textarea value={a.text} onChange={(e) => edit({ text: e.target.value })} rows={a.type === "message" ? 5 : 2} aria-label={a.type === "message" ? "Message" : "Task"} className={`${areaCls} type-footnote`} />
        )}
        {(a.type === "meeting" || a.type === "document") && (
          <input value={a.title} onChange={(e) => edit({ title: e.target.value })} placeholder="Title" aria-label="Title" className={`${fieldCls} type-footnote h-10`} />
        )}
        {a.type === "meeting" && (
          <div className="flex gap-2">
            <input type="date" value={a.date} onChange={(e) => edit({ date: e.target.value })} aria-label="Date" className={`${fieldCls} type-footnote h-10`} />
            <input type="time" value={a.time} onChange={(e) => edit({ time: e.target.value })} aria-label="Time" className={`${fieldCls} type-footnote h-10 w-28 shrink-0`} />
          </div>
        )}
        {a.type === "document" && a.lines.length > 0 && (
          <ul className="type-footnote rounded-[18px] bg-foreground/[0.04] px-3.5 py-2.5">
            {a.lines.map((l, i) => <li key={i} className="flex justify-between gap-3"><span className="truncate">{l.label}</span><span className="tabular-nums">{inr(l.amount)}</span></li>)}
          </ul>
        )}
        {a.type === "lead" && (
          <p className="type-footnote rounded-[18px] bg-foreground/[0.04] px-3.5 py-2.5">{a.name}{a.company ? ` · ${a.company}` : ""}{a.need ? ` · ${a.need}` : ""}{a.value ? ` · ${inr(a.value)}` : ""}</p>
        )}
      </fieldset>
      {result && <p role="status" className={`type-footnote mt-2 ${result.ok ? "text-muted-foreground" : "text-destructive"}`}>{result.ok ? result.note : result.message}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {state === "done" ? (
          <>
            <span className="capsule-done type-footnote flex h-8 items-center gap-1.5 rounded-full px-3 font-medium"><Check className="h-3.5 w-3.5" strokeWidth={2.6} /> Done</span>
            {result?.ok && result.open && <button onClick={result.open.go} className="gloss-btn type-footnote flex h-8 items-center gap-1.5 rounded-full px-3 font-medium">{result.open.label}<ArrowRight className="h-3.5 w-3.5" /></button>}
          </>
        ) : state === "cancelled" ? (
          <span className="type-footnote text-muted-foreground">Cancelled. Nothing was changed.</span>
        ) : (
          <>
            <button onClick={() => void confirm()} disabled={state === "busy" || ((a.type === "message" || a.type === "todo") && !a.text.trim())}
              className="ink-ball type-footnote flex h-8 items-center gap-1.5 rounded-full px-3.5 font-medium disabled:opacity-50">
              {state === "busy" ? "Working…" : actionCta[a.type]}
            </button>
            <button onClick={() => onChange({ ...progress, status: "cancelled", result: null })} disabled={state === "busy"} className="type-footnote h-8 rounded-full px-3 font-medium text-muted-foreground hover:text-foreground">Cancel</button>
          </>
        )}
      </div>
    </div>
  );
}

/** Lee's live status while he works: a rotating squirrel verb and the elapsed time, like a terminal spinner. */
function Working() {
  const [ms, setMs] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const t = window.setInterval(() => setMs(performance.now() - start), 100);
    return () => clearInterval(t);
  }, []);
  const verb = leeVerbs[Math.floor(ms / 900) % leeVerbs.length];
  return (
    <span role="status" aria-label="Lee is working" className="flex items-center gap-2">
      <span className="font-medium text-foreground/80">{verb}…</span>
      <span className="tabular-nums">{(ms / 1000).toFixed(1)}s</span>
    </span>
  );
}
