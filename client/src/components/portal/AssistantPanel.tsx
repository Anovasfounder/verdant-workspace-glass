import { playSound } from "@/lib/chime";
import { AnimatePresence, motion } from "framer-motion";
import { useReducedMotion } from "@/lib/motion-pref";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ChartNoAxesCombined, Zap, Check, Copy, History as HistoryIcon, LayoutGrid, Maximize2, Menu, MessageSquare, Minimize2, PanelRightOpen, Plus, Undo2, X } from "lucide-react";
import { LeeThumb } from "./LeeThumb";
import { rateLeeAction } from "@/app/actions/lee-feedback";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import {
  aiEntities,
  aiPrompts,
  aiReply,
  followUps,
  type AiCard,
  type AiContext,
  type Audience,
} from "@/data/assistant";
import { autopilotSnapshot, leeSnapshot } from "@/data/lee-snapshot";
import { leeOutboxAction, type OutboxItem } from "@/app/actions/lee-today";
import { askLee } from "@/data/lee-client";
import { seePlans } from "@/lib/plan-limits";
import { readLeeHistory, saveLeeHistory, type ActionProgress, type LaterProgress, type LeeMessage, type PlanProgress } from "@/data/lee-history";
import { toCard } from "@/data/projects";
import { useWorkspaceData } from "@/data/workspace";
import { automationsStore, clientsStore, meetingsStore, useActor, useSession } from "@/lib/session";
import { useConnections } from "@/lib/connections";
import { preparePlan, prepareAction, reachesClient, runAction, runPlan, type LeeAction, type RunEnv, type RunResult, type StepState } from "@/lib/lee-actions";
import { activityKey, logLeeDone, markLeeUndone } from "@/lib/lee-activity";
import { pipelineStore } from "@/lib/pipeline-store";
import { useBusiness } from "@/lib/business";
import { closeLeeJob, dueWork, prepareLater, saveLater, type DueCard, type LaterDraft } from "@/lib/lee-later";
import { checkText, dueAt, jobWhen, type World } from "@/data/lee-jobs";
import { cleanOff } from "@/data/lee-skills";
import { usesServerData } from "@/lib/store";
import { areaCls, fieldCls } from "./Forms";
import { useMyProjects } from "./Workspace";
import type { LeeMood } from "@/components/brand/Brand";
import { LeeDeep } from "./LeeDeep";
import { Segmented } from "./Widgets";
import { LeePet } from "./LeePet";
import { KeyLight, SendOrb } from "./SendOrb";
import { LeeHistoryPanel } from "./LeeHistoryPanel";
import { LeeSpeech, ReadReply } from "./LeeSpeech";
import "./lee-chat.css";
import { LeeText, leeRich, type LeeLinks } from "./LeeText";
import { intent } from "./formIntent";
import { LeeToday } from "./LeeToday";
import { useAccess } from "./Workspace";
import { plainLee } from "@/lib/lee-format";
import { LeeShortcuts } from "./LeeShortcuts";
import { useSheet } from "./Sheet";
import { FullScreenChat } from "./FullScreenChat";
import { RollLabel } from "./RollLabel";
import { copyText } from "@/lib/copy";

/**
 * Keep the conversation mounted across layout changes and while the launcher is closed.
 * The phone view uses a portal so the keyboard can resize its composer independently.
 */
const spring = { type: "spring", stiffness: 420, damping: 34 } as const;
const NAP_MS = 60_000;
const cardIcon: Record<AiCard["kind"], GlossName> = { invoice: "wallet", draft: "documents", project: "folder", file: "documents" };
const noMessages: LeeMessage[] = [];

/** `full` is the phone layout. Desktop can also expand the side panel to the full page. */
export function AssistantPanel({ who, todoKey, historyKey, full, open, chatting, onChat, onOpen, onClose }: {
  who: Audience;
  todoKey: string;
  historyKey: string;
  full: boolean;
  open: boolean;
  chatting: boolean;
  onChat: () => void;
  onOpen: () => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<"quick" | "deep">("quick");
  const deep = who === "freelancer" && mode === "deep";
  const [wide, setWide] = useState(false);
  const [view, setView] = useState<"thread" | "shortcuts" | "history">("thread");
  const [history, setHistory] = useState(() => readLeeHistory(historyKey));
  const lastSaved = useRef(history);
  const [text, setText] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const requests = useRef(new Map<string, AbortController>());
  const input = useRef<HTMLTextAreaElement>(null);
  const [reaction, setReaction] = useState<LeeMood | null>(null);
  const reactionTimer = useRef<number | undefined>(undefined);
  const reactTo = (pose: LeeMood) => {
    window.clearTimeout(reactionTimer.current);
    setReaction(pose);
    reactionTimer.current = window.setTimeout(() => setReaction(null), 2200);
  };
  const msgs = history.threads.find((thread) => thread.id === history.activeId)?.messages ?? noMessages;
  const busy = msgs.some((m) => m.from === "ai" && m.pending);
  const showHistory = !deep && view === "history";
  const showShortcuts = view === "shortcuts" || msgs.length === 0;
  const [napping, setNapping] = useState(false);
  const lastMessage = msgs.at(-1);
  const lastId = lastMessage?.id;
  const lastReply = lastMessage?.from === "ai" ? lastMessage.reply : undefined;
  const priorTurn = useRef({ id: lastId, busy });
  // Quick questions under the latest answer, following on from what was just asked.
  const nextQuestions = useMemo(() => {
    if (!lastReply) return undefined;
    const asked = msgs.flatMap((m) => (m.from === "me" ? [m.text] : []));
    return followUps(asked.at(-1) ?? "", lastReply, who, asked);
  }, [msgs, lastReply, who]);
  const data = useWorkspaceData();
  const session = useSession();
  const mine = useMyProjects();
  const clients = clientsStore.use();
  const meetings = meetingsStore.use();
  const actor = useActor();
  const business = useBusiness();
  const leeOff = cleanOff(business.leeOff);
  // Autopilot from chat (owner and admins): Lee sees the settings and the emails he has waiting.
  const runsAutopilot = !actor || actor.role === "owner" || actor.role === "admin";
  const [waiting, setWaiting] = useState<OutboxItem[]>([]);
  useEffect(() => {
    if (!open || who === "client" || !runsAutopilot || !usesServerData()) return;
    void leeOutboxAction().then((list) => setWaiting(list.filter((m) => m.status === "held" || m.status === "queued")));
  }, [open, who, runsAutopilot]);
  const { can } = useAccess();
  const { leads, docs } = pipelineStore.use();
  const doneKey = activityKey(historyKey);
  const conns = useConnections();
  const autos = automationsStore.use();
  const ctx: AiContext = useMemo(() => ({
    name: who === "client" ? (session?.kind === "client" ? session.name : data.client.user.name) : session?.name ?? "",
    data,
    projects: who === "client" ? [] : mine.map(toCard),
    ...(who === "client" ? {} : { clients, meetings, clientDetails: can("clients") }),
  }), [who, session, data, mine, clients, meetings, can]);
  // Client and project names, and document numbers, in Lee's answers open that item (studio only).
  const sheet = useSheet();
  const links: LeeLinks | null = useMemo(() => {
    if (who === "client") return null;
    const go = (page: string, want: string) => () => { intent.set(want); close(); sheet.open(page); };
    const names = new Map<string, () => void>();
    if (can("clients")) for (const c of clients) for (const n of [c.company, c.name]) if (n && !names.has(n)) names.set(n, go("clients", `open-client:${c.id}`));
    if (can("projects")) for (const p of mine) if (p.name && !names.has(p.name)) names.set(p.name, go("projects", `open-project:${p.id}`));
    return { names, ...(can("documents") ? { doc: (n: string) => go("documents", `find-doc:${n}`)() } : {}) };
  }, [who, can, clients, mine, sheet]); // eslint-disable-line react-hooks/exhaustive-deps
  // What a confirmed action needs; read fresh each time so a card confirmed later still sees today's data.
  const runEnv: RunEnv = {
    real: usesServerData(), clients, meetings, projects: mine, leads, todoKey, todoFallback: data.todos,
    meet: !!conns["google-meet"],
    toCalendar: (mode) => !!conns["google-calendar"] && (mode === "meet" || autos["meeting-scheduler"] !== false),
  };
  // Every confirmed action goes into "Done by Lee" (history panel), and an undo marks it undone.
  const run = async (a: LeeAction): Promise<RunResult> => {
    const r = await runAction(a, runEnv);
    if (!r.ok) return r;
    if (a.type === "outbox" || a.type === "email") void leeOutboxAction().then((list) => setWaiting(list.filter((m) => m.status === "held" || m.status === "queued")));
    const logged = logLeeDone(doneKey, { summary: a.summary, kind: a.type, by: session?.name ?? "" });
    const undo = r.undo;
    return undo ? { ...r, undo: async () => { const back = await undo(); if (back) markLeeUndone(doneKey, logged); return back; } } : r;
  };
  // Jobs for later (step 4): a little after the page opens, every 5 minutes and when the tab comes
  // back, due jobs are re-checked; the ones still needed open here as cards to confirm.
  const world = useRef<World>({ docs, leads, projects: mine });
  world.current = { docs, leads, projects: mine };
  const deliver = useRef<(cards: DueCard[]) => void>(() => {});
  deliver.current = (cards) => {
    if (!cards.length) return;
    const tid = crypto.randomUUID();
    const messages = cards.flatMap(({ job, action }): LeeMessage[] => {
      const id = `job-${job.id}`;
      const check = checkText(job.job.check).replace(/^if /, "");
      return [
        { id: `${id}-q`, from: "me", text: `Reminder I set: ${job.summary}` },
        { id, from: "ai", pending: false, ms: 0, at: new Date().toISOString(), reply: {
          tag: "Reminder", mood: "done", action, job: job.id,
          text: `It's time for what you asked me on ${new Date(job.created).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}.${check ? ` I checked: **${check}**.` : ""} Here it is ready. Check it and confirm, or cancel it.`,
        } },
      ];
    });
    setHistory((saved) => ({ activeId: tid, threads: [{ id: tid, title: `Reminder: ${cards[0]!.job.summary}`, messages }, ...saved.threads] }));
    setView("thread");
    onChat();
  };
  useEffect(() => {
    if (who === "client" || !usesServerData()) return;
    let busy = false;
    const look = () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      void dueWork(world.current).then((cards) => deliver.current(cards)).finally(() => { busy = false; });
    };
    const first = window.setTimeout(look, 8000);
    const every = window.setInterval(look, 5 * 60_000);
    document.addEventListener("visibilitychange", look);
    return () => { window.clearTimeout(first); window.clearInterval(every); document.removeEventListener("visibilitychange", look); };
  }, [who]);
  const entities = useMemo(() => aiEntities(data), [data]);

  useEffect(() => {
    const pending = requests.current;
    return () => {
      pending.forEach((request) => request.abort());
      window.clearTimeout(reactionTimer.current);
    };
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
  }, [msgs, text, busy, open]);
  useEffect(() => {
    if (deep || !chatting || full || showHistory) return;
    input.current?.focus({ preventScroll: true });
  }, [chatting, full, history.activeId, showHistory, deep]);
  useEffect(() => {
    if (!open) {
      setMode("quick");
      setWide(false);
      setView("thread");
    }
  }, [open]);
  useEffect(() => {
    if (lastReply && priorTurn.current.busy && priorTurn.current.id === lastId) reactTo(lastReply.mood ?? "done");
    priorTurn.current = { id: lastId, busy };
  }, [lastReply, lastId, busy]);
  useEffect(() => {
    const thread = scroller.current;
    if (open && thread) thread.scrollTo({ top: showShortcuts ? 0 : thread.scrollHeight, behavior: "instant" });
  }, [lastId, lastReply, open, showShortcuts, chatting, full, deep]);
  // Rewrapping text when the panel changes width should keep the latest turn in view,
  // unless the reader deliberately scrolled up.
  useEffect(() => {
    const thread = scroller.current;
    const log = thread?.firstElementChild;
    if (!open || !thread || !log || showShortcuts) return;
    let pinned = true;
    const onScroll = () => { pinned = thread.scrollHeight - thread.clientHeight - thread.scrollTop < 48; };
    const observer = new ResizeObserver(() => {
      if (pinned) thread.scrollTop = thread.scrollHeight;
    });
    observer.observe(thread);
    observer.observe(log);
    thread.addEventListener("scroll", onScroll);
    return () => {
      observer.disconnect();
      thread.removeEventListener("scroll", onScroll);
    };
  }, [open, chatting, full, showShortcuts, history.activeId, deep]);

  /** `fresh`: in a new chat (a Today card's question shouldn't land in an old conversation). */
  const ask = (q: string, fresh = false) => {
    const t = q.trim(); if (!t || busy) return;
    playSound("thinking");
    setView("thread");
    onChat();
    const id = crypto.randomUUID();
    const threadId = fresh ? id : history.activeId ?? id;
    const turns = (fresh ? [] : msgs).flatMap((m): { from: "me" | "ai"; text: string }[] => (m.from === "me" ? [{ from: "me", text: m.text }] : m.reply ? [{ from: "ai", text: m.reply.text }] : []))
      .slice(-10).map((turn) => ({ ...turn, text: turn.text.slice(0, 2000) }));
    setHistory((saved) => {
      const thread = saved.threads.find((entry) => entry.id === threadId);
      const messages: LeeMessage[] = [...(thread?.messages ?? []), { id: `${id}-q`, from: "me", text: t }, { id, from: "ai", pending: true, ms: 0 }];
      return { activeId: threadId, threads: [{ id: threadId, title: thread?.title ?? t, messages }, ...saved.threads.filter((entry) => entry.id !== threadId)] };
    });
    setText("");
    const ctrl = new AbortController();
    requests.current.set(id, ctrl);
    const start = performance.now();
    const env = { clients, actor, projects: mine, leads, meetings, off: leeOff, auto: business.leeAuto, waiting };
    const prepare = (raw: Parameters<typeof prepareAction>[0]) => {
      const a = who === "client" ? null : prepareAction(raw, env);
      if (a?.type === "email" && a.now) sendSoon.add(a);
      return a;
    };
    const plan = (raws: Parameters<typeof preparePlan>[0]) => (who === "client" ? null : preparePlan(raws, env));
    const laterPrep = (raw: Parameters<typeof prepareLater>[0]) => (who === "client" ? null : prepareLater(raw, { ...env, docs }));
    askLee({ question: t, who, snapshot: who === "client" ? leeSnapshot(who, ctx) : `${leeSnapshot(who, ctx)}\n\n${autopilotSnapshot(business.leeAuto, waiting, runsAutopilot)}`, history: turns, ...(who !== "client" && leeOff.length ? { off: leeOff } : {}) }, ctrl.signal, () => aiReply(t, who, ctx), prepare, plan, laterPrep).then((reply) => {
      requests.current.delete(id);
      if (ctrl.signal.aborted) return;
      playSound("victory");
      const ms = performance.now() - start;
      updateMessage(threadId, id, (message) => ({ ...message, pending: false, ms, at: new Date().toISOString(), reply }));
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

  const openChat = () => {
    setView("thread");
    onChat();
  };
  const close = () => {
    setWide(false);
    setView("thread");
    onClose();
  };
  const stop = () => {
    if (!lastId || !history.activeId) return;
    requests.current.get(lastId)?.abort();
    requests.current.delete(lastId);
    updateMessage(history.activeId, lastId, (message) => ({
      ...message, pending: false, reply: { tag: "Lee", text: "Reply stopped." },
    }));
  };

  const mood: LeeMood = busy ? "thinking" : reaction ?? (napping ? "snoozing" : text ? "searching" : "idle");
  const composer = (compact: boolean) => (
    <form data-lee-composer onSubmit={(e) => { e.preventDefault(); ask(text); }}
      className={compact ? "lee-bar menu-glass qk-type" : "lee-composer qk-type"}>
      <KeyLight />
      {compact && <LeePet compact mood={mood} expanded={open} onToggle={open ? close : onOpen} />}
      {!compact && msgs.length > 0 && <IconBtn label={showShortcuts ? "Back to conversation" : "Quick actions"}
        onClick={() => setView(showShortcuts ? "thread" : "shortcuts")}>{showShortcuts ? <ArrowLeft size={18} /> : <LayoutGrid size={18} />}</IconBtn>}
      <textarea ref={input} rows={1} value={text} maxLength={1000} aria-label="Ask Lee"
        placeholder={compact ? "Ask Lee or find a page…" : msgs.length ? "Reply to Lee…" : "Ask Lee anything…"}
        onFocus={compact ? onOpen : undefined}
        onChange={(e) => { if (compact) onOpen(); setText(e.target.value); }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            ask(text);
          }
        }}
        className={`lee-input qk-caret ${!compact && !msgs.length ? "ml-3" : ""}`} />
      {compact && !text && <kbd aria-hidden className="shrink-0 rounded-md bg-foreground/[0.06] px-1.5 py-1 text-[10px] text-muted-foreground">Alt L</kbd>}
      <SendOrb ready={!!text.trim()} onStop={busy ? stop : undefined} />
      {compact && <IconBtn label="Open Lee chat" onClick={openChat}><PanelRightOpen size={17} /></IconBtn>}
    </form>
  );

  const actions = (compact: boolean) => (
    <>
      {who === "freelancer" && usesServerData() && (!compact || !text.trim()) && (
        <LeeToday compact={compact} onAsk={(q) => ask(q, true)}
          onMore={() => { onChat(); setView("shortcuts"); }}
          onOpen={(o) => { if (o.intent) intent.set(o.intent); close(); sheet.open(o.sheet); }} />
      )}
      <LeeShortcuts key={compact && !open ? "closed" : "open"} who={who} onNavigate={() => { if (compact) setText(""); close(); }} filter={compact ? text : ""} />
      {(!compact || !text.trim()) && (
        <div className="mt-2 border-t border-[var(--hairline)] px-2 pt-3 [&>div]:justify-start">
          <h3 className="mb-2 text-xs font-semibold text-muted-foreground">Ask Lee</h3>
          <Prompts list={aiPrompts(who, data)} onPick={ask} />
        </div>
      )}
    </>
  );

  const modeSwitch = who === "freelancer" && (
    <Segmented<"quick" | "deep"> id="lee-mode" size="sm" className={deep ? "ld-mode" : "mx-auto mb-2 shrink-0"} value={mode}
      onChange={setMode} items={[
        { id: "quick", label: <><Zap size={14} />Lee Quick</> },
        { id: "deep", label: <><ChartNoAxesCombined size={14} />Lee Deep</> },
      ]} />
  );

  const chat = (
    <>
      <div inert={showHistory} className="flex min-h-0 flex-1 flex-col">
        <header className={deep ? "lee-chat-head ld-head" : "lee-chat-head"}>
          {deep ? <LeePet deep mood="idle" /> : <div className="lee-controls">
            <IconBtn label="Chat history" onClick={() => setView("history")}><Menu size={18} /></IconBtn>
            <IconBtn label="New chat" onClick={() => selectThread(null)}><Plus size={18} /></IconBtn>
          </div>}
          {deep ? modeSwitch : <div className="flex flex-col items-center">
            <LeePet mood={mood} />
            <h2 className="-mt-1.5 text-[13px] font-semibold leading-4">Lee</h2>
          </div>}
          <div className="lee-controls justify-self-end">
            {!full && <IconBtn label={wide ? "Restore split view" : "Full page"} onClick={() => setWide(!wide)}>
              {wide ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </IconBtn>}
            <IconBtn label={full ? "Back" : "Collapse Lee"} onClick={close}><X size={18} /></IconBtn>
          </div>
        </header>
        {!deep && modeSwitch}
        {deep ? <LeeDeep projects={mine} clients={clients} meetings={meetings} /> : <>
        <div ref={scroller} data-chat-scroll className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 pb-4 pt-3">
          {showShortcuts ? (
            <div className="lee-column menu-glass my-auto rounded-[24px] p-3">
              {msgs.length > 0 && <button type="button" className="lee-menu-item mb-2" data-lee-dismiss onClick={() => setView("thread")}><ArrowLeft size={16} />Back to conversation</button>}
              {actions(false)}
            </div>
          ) : (
            <LeeSpeech key={history.activeId}>
              <div role="log" aria-label="Conversation" className="lee-column mt-auto flex flex-col gap-6">
                {msgs.map((m, i) => m.from === "me" ? (
                  <motion.div key={m.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={spring}
                    className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-[20px] rounded-br-[6px] bg-foreground/[0.075] px-4 py-2.5 text-[14px] leading-relaxed [overflow-wrap:anywhere]">
                    <Highlighted text={m.text} entities={entities} />
                  </motion.div>
                ) : <Answer key={m.id} msg={m} links={links} question={(() => { const q = msgs[i - 1]; return q?.from === "me" ? q.text : ""; })()}
                  next={m.id === lastId && !busy ? nextQuestions : undefined}
                  onRated={(rated) => updateMessage(history.activeId!, m.id, (message) => ({ ...message, rated }))} onPick={ask} run={run} who={who} onLeave={close} onDone={() => reactTo("celebrate")}
                  onActionChange={(progress) => {
                    updateMessage(history.activeId!, m.id, (message) => ({ ...message, progress }));
                    // A card from a due job closes that job once it's confirmed or cancelled.
                    const job = m.from === "ai" ? m.reply?.job : undefined;
                    if (job && (progress.status === "done" || progress.status === "cancelled")) void closeLeeJob(job, progress.status);
                  }}
                  onLaterChange={(later) => updateMessage(history.activeId!, m.id, (message) => ({ ...message, later }))}
                  onPlanChange={(plan) => updateMessage(history.activeId!, m.id, (message) => ({ ...message, plan }))} />)}
              </div>
            </LeeSpeech>
          )}
        </div>
        <div className="lee-column shrink-0 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-1">
          {composer(false)}
        </div>
        </>}
      </div>
      <AnimatePresence>
        {showHistory && (
          <motion.div className="absolute inset-0 z-10 flex overflow-hidden rounded-[inherit] bg-black/20 p-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            <motion.div className="flex w-[min(340px,88%)] flex-col rounded-[22px] bg-surface shadow-xl"
              initial={{ x: -38 }} animate={{ x: 0 }} exit={{ x: -38 }} transition={spring}>
              <LeeHistoryPanel doneKey={doneKey} history={history} onSelect={selectThread} onActions={() => setView("shortcuts")} onClose={() => setView("thread")} />
            </motion.div>
            <button type="button" aria-label="Dismiss history" tabIndex={-1} className="flex-1" onClick={() => setView("thread")} />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
  if (full) return <FullScreenChat open={open} label="Ask Lee">{chat}</FullScreenChat>;

  return (
    <>
      {!chatting && (
        <div data-tour="lee" className="lee-launcher">
          <div inert={!open} aria-hidden={!open} className={`lee-reveal ${open ? "is-open" : ""}`}>
            <div className="min-h-0 overflow-hidden">
              <div data-picker="" className="lee-suggestions menu-glass">
                {!text.trim() && (
                  <div className="mb-1 flex items-center justify-between pl-2">
                    <button type="button" onClick={openChat} className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold">
                      <MessageSquare size={16} />{msgs.length ? "Continue chat" : "Open chat"}
                    </button>
                    {who === "freelancer" && <button type="button" className="type-footnote mr-1 flex items-center gap-1.5 rounded-full bg-foreground/[0.06] px-3 py-2" onClick={() => { setMode("deep"); openChat(); }}><ChartNoAxesCombined size={15} />Lee Deep</button>}
                    <IconBtn label="Chat history" onClick={() => { onChat(); setView("history"); }}><HistoryIcon size={17} /></IconBtn>
                    <IconBtn label="New chat" onClick={() => { onChat(); selectThread(null); }}><Plus size={18} /></IconBtn>
                    <IconBtn label="Collapse Lee" onClick={close}><X size={17} /></IconBtn>
                  </div>
                )}
                {actions(true)}
              </div>
            </div>
          </div>
          {composer(true)}
        </div>
      )}
      <AnimatePresence>
        {chatting && <motion.aside key="chat" aria-label="Ask Lee" role={wide ? "dialog" : "complementary"} aria-modal={wide || undefined}
          data-tour="lee" className={`lee-pane ${wide ? "is-wide" : ""}`}
          initial={{ x: "104%", opacity: 0.5 }} animate={{ x: 0, opacity: 1 }} exit={{ x: "104%", opacity: 0 }}
          transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}>
          {chat}
        </motion.aside>}
      </AnimatePresence>
    </>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return <button type="button" onClick={onClick} aria-label={label} title={label} className="lee-control">{children}</button>;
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

function Answer({ msg, next, links, question, onRated, onPick, run, who, onLeave, onDone, onActionChange, onPlanChange, onLaterChange }: {
  links: LeeLinks | null;
  question: string;
  onRated: (rated: "up" | "down") => void;
  msg: Extract<LeeMessage, { from: "ai" }>;
  /** Only on the latest answer: what to ask next. Older answers keep the prompts they came with. */
  next?: string[] | undefined;
  who: Audience;
  onDone: () => void;
  onPick: (question: string) => void;
  run: (action: LeeAction) => Promise<RunResult>;
  onLeave: () => void;
  onActionChange: (progress: ActionProgress) => void;
  onPlanChange: (plan: PlanProgress) => void;
  onLaterChange: (later: LaterProgress) => void;
}) {
  const r = msg.reply;
  // Only a mounted pending turn gets the reveal. History opens fully readable.
  const [wasPending] = useState(!!msg.pending);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);
  const content = r ? [plainLee(r.text), ...(r.steps ?? []), r.card?.body].filter(Boolean).join("\n") : "";
  const rich = !!r && leeRich(r.text, links);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
    } catch { /* The answer remains selectable. */ }
  };
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring} className="min-w-0 [overflow-wrap:anywhere]">
      {msg.pending && <div className="type-footnote text-muted-foreground"><Working /></div>}
      {r && (
        <div>
          {rich ? <LeeText text={r.text} fresh={wasPending} links={links} /> : (
            <p className="whitespace-pre-wrap text-[14px] leading-relaxed">
              {wasPending ? <FreshReply text={r.text} /> : r.text}
            </p>
          )}
          {r.steps && (
            <ol className="mt-3 flex flex-col gap-2">
              {r.steps.map((s, i) => (
                <li key={s} className="type-footnote flex items-start gap-2.5"><span className="capsule grid h-5 w-5 shrink-0 place-items-center text-[11px] font-semibold tabular-nums">{i + 1}</span><span className="pt-0.5">{s}</span></li>
              ))}
            </ol>
          )}
          {r.card && <Card card={r.card} who={who} onLeave={onLeave} onDone={onDone} />}
          {r.later && <LaterCard progress={msg.later ?? { draft: r.later, status: "ready" }} onChange={onLaterChange} />}
          {r.plan && <PlanCard progress={msg.plan ?? { steps: r.plan, status: "ready", states: r.plan.map(() => "waiting"), notes: r.plan.map(() => null) }} onChange={onPlanChange} run={run} onDone={onDone} />}
          {r.action && <ActionCard progress={msg.progress ?? { action: r.action, status: "ready", result: null }} onChange={onActionChange} run={run} onDone={onDone} />}
          {r.plans && <button type="button" onClick={() => { onLeave(); seePlans(); }} className="gloss-btn type-footnote mt-3 flex h-8 items-center gap-1.5 rounded-full px-3 font-medium">See plans<ArrowRight className="h-3.5 w-3.5" /></button>}
          {msg.actionNote && <p className="type-footnote mt-2 text-muted-foreground">{msg.actionNote}</p>}
          {!next && r.prompts && <div className="mt-3 [&>div]:justify-start"><Prompts list={r.prompts} onPick={onPick} /></div>}
          <div className="mt-1 flex items-center text-xs text-muted-foreground">
            <button type="button" onClick={() => void copy()} className="lee-control" title="Copy reply" aria-label={copied ? "Copied" : "Copy reply"}>
              {copied ? <Check size={15} /> : <Copy size={14} />}
            </button>
            <ReadReply id={msg.id} text={content} fresh={wasPending} />
            {who !== "client" && r.source && <Rate msg={msg} question={question} onRated={onRated} />}
            {msg.at && <time className="ml-2" dateTime={msg.at}>{new Date(msg.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>}
          </div>
          {!!next?.length && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: wasPending ? 0.35 : 0 }}
              aria-label="Ask next" role="group" className="mt-2 [&>div]:justify-start"><Prompts list={next} onPick={onPick} /></motion.div>
          )}
        </div>
      )}
    </motion.div>
  );
}

/**
 * 👍 / 👎 on a real AI answer (drizzle/0031_lee_feedback.sql). 👍 sends only the rating; 👎 also
 * sends this question and answer to the Quicklee team, as its label says.
 */
function Rate({ msg, question, onRated }: { msg: Extract<LeeMessage, { from: "ai" }>; question: string; onRated: (rated: "up" | "down") => void }) {
  const r = msg.reply!;
  const [note, setNote] = useState<string | null>(null);
  const rate = async (helpful: boolean) => {
    if (msg.rated) return;
    onRated(helpful ? "up" : "down");
    const ok = await rateLeeAction({
      helpful, mode: r.source!.mode, model: r.source!.model, tag: r.tag.slice(0, 40),
      ...(helpful ? {} : { question: question.slice(0, 1000), answer: [r.text, ...(r.steps ?? []), r.card?.body].filter(Boolean).join("\n").slice(0, 6000) }),
    });
    setNote(ok ? (helpful ? "Thanks!" : "Thanks. The Quicklee team will look at this answer.") : "Couldn't send that. Try again later.");
  };
  const done = msg.rated;
  return (
    <>
      <button type="button" onClick={() => void rate(true)} disabled={!!done} className="lee-control" title="Helpful" aria-label="Helpful" aria-pressed={done === "up"}>
        <span className={done === "up" ? "text-foreground" : undefined}><LeeThumb on={done === "up"} /></span>
      </button>
      <button type="button" onClick={() => void rate(false)} disabled={!!done} className="lee-control"
        title="Not helpful: sends this question and answer to the Quicklee team so we can fix it" aria-label="Not helpful (sends this question and answer to the Quicklee team)" aria-pressed={done === "down"}>
        <span className={done === "down" ? "text-foreground" : undefined}><LeeThumb down on={done === "down"} /></span>
      </button>
      {note && <span role="status" className="ml-1 truncate">{note}</span>}
    </>
  );
}

// Where a card's button goes: the page that holds what it's about.
const cardSheet = (kind: AiCard["kind"], who: Audience) => (kind === "project" ? "projects" : kind === "invoice" && who === "client" ? "payments" : "documents");
const cardLabel: Record<AiCard["kind"], string> = { invoice: "Open invoices", draft: "Open documents", project: "Open project", file: "Open documents" };

function Card({ card, who, onLeave, onDone }: { card: AiCard; who: Audience; onLeave: () => void; onDone: () => void }) {
  // 0 ready, 1 copied, 2 couldn't copy (the draft is shown above, so it can be selected by hand).
  const [state, setState] = useState(0);
  const done = state === 1;
  const { open } = useSheet();
  const copies = !!(card.body && (card.copy || card.kind === "draft"));
  const act = async () => {
    if (!copies) { onLeave(); open(cardSheet(card.kind, who)); return; }
    if (await copyText(card.body!)) { setState(1); onDone(); return; }
    setState(2); window.setTimeout(() => setState(0), 2400);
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
        <button onClick={() => void act()} disabled={done}
          className={`type-footnote mt-3 flex h-8 items-center gap-1.5 rounded-full px-3 font-medium transition-colors ${done ? "capsule-done" : "gloss-btn"}`}>
          <RollLabel className="gap-1.5" at={state} labels={[<>{copies ? "Copy draft" : cardLabel[card.kind]}<ArrowRight className="h-3.5 w-3.5" /></>, <><Check className="h-3.5 w-3.5" strokeWidth={2.6} />Copied</>, <>Couldn&apos;t copy</>]} />
        </button>
      )}
    </div>
  );
}

const actionIcon: Record<LeeAction["type"], GlossName> = { message: "chat", todo: "todo", meeting: "calendar", document: "documents", lead: "briefcase", edit: "folder", reschedule: "calendar", cancel_meeting: "calendar", email: "chat", autopilot: "wand", outbox: "chat" };
const editIcon: Record<Extract<LeeAction, { type: "edit" }>["target"], GlossName> = { client: "users", project: "folder", lead: "briefcase" };
const actionCta: Record<LeeAction["type"], string> = { message: "Send", todo: "Add", meeting: "Book", document: "Create draft", lead: "Add lead", edit: "Save changes", reschedule: "Move meeting", cancel_meeting: "Cancel meeting", email: "Send email", autopilot: "Save changes", outbox: "Send now" };
const UNDO_FOR = 10;
/** Emails Lee was told to send ("email Rahul now"), prepared in this page load: they go by themselves after this many seconds unless cancelled or edited. Not saved, so an old card never sends on its own. */
const SEND_IN = 10;
const sendSoon = new WeakSet<LeeAction>();
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/** A step's picture, one-line summary and what it touches. */
function StepHead({ a, small = false }: { a: LeeAction; small?: boolean }) {
  const meta = a.type === "message" ? `Chat · to ${a.client}` : a.type === "todo" ? "Your to-do list" : a.type === "meeting" ? `Meeting · ${a.client} · ${a.minutes} min` : a.type === "document" ? `Draft ${a.docKind} · ${a.client}`
    : a.type === "edit" ? `${a.target === "client" ? "Client" : a.target === "project" ? "Project" : "Lead"} · ${a.name}`
    : a.type === "reschedule" ? `Meeting · ${a.client} · now ${a.from}`
    : a.type === "cancel_meeting" ? `Meeting · ${a.client} · ${a.when}`
    : a.type === "email" ? `Email · to ${a.client} (${a.to})${a.leadId ? " · lead" : ""}`
    : a.type === "autopilot" ? "Autopilot · Settings → Lee"
    : a.type === "outbox" ? `Lee's email · to ${a.to}` : `Lead · ${a.source}`;
  return (
      <div className="flex items-center gap-3.5">
        <GlossIcon name={a.type === "edit" ? editIcon[a.target] : actionIcon[a.type]} className={small ? "h-10 w-10" : "h-14 w-14"} />
        <div className="min-w-0 flex-1">
          <p className="type-callout font-medium">{a.summary}</p>
          <p className="type-footnote truncate text-muted-foreground">{meta}</p>
        </div>
      </div>
  );
}

/** The parts of a step you can still change before confirming. */
function StepFields({ a, edit }: { a: LeeAction; edit: (patch: Partial<LeeAction>) => void }) {
  return (
    <>
        {a.type === "email" && (
          <input value={a.subject} onChange={(e) => edit({ subject: e.target.value })} placeholder="Subject" aria-label="Subject" className={`${fieldCls} type-footnote h-10`} />
        )}
        {a.type === "email" && (
          <textarea value={a.text} onChange={(e) => edit({ text: e.target.value })} rows={6} aria-label="Email" className={`${areaCls} type-footnote`} />
        )}
        {a.type === "email" && <p className="type-footnote text-muted-foreground">From your studio via Quicklee. When they reply, Lee reads it and forwards it to you.</p>}
        {a.type === "outbox" && (
          <p className="type-footnote rounded-[18px] bg-foreground/[0.04] px-3.5 py-2.5">{a.subject}</p>
        )}
        {(a.type === "message" || a.type === "todo") && (
          <textarea value={a.text} onChange={(e) => edit({ text: e.target.value })} rows={a.type === "message" ? 5 : 2} aria-label={a.type === "message" ? "Message" : "Task"} className={`${areaCls} type-footnote`} />
        )}
        {(a.type === "meeting" || a.type === "document") && (
          <input value={a.title} onChange={(e) => edit({ title: e.target.value })} placeholder="Title" aria-label="Title" className={`${fieldCls} type-footnote h-10`} />
        )}
        {a.type === "meeting" && (
          <div className="flex gap-2">
            <input type="date" value={a.date} onChange={(e) => edit({ date: e.target.value })} aria-label="Date" className={`${fieldCls} type-footnote h-10 min-w-0 flex-1`} />
            <input type="time" value={a.time} onChange={(e) => edit({ time: e.target.value })} aria-label="Time" className={`${fieldCls} type-footnote h-10 !w-32 shrink-0`} />
          </div>
        )}
        {a.type === "document" && a.lines.length > 0 && (
          <ul className="type-footnote rounded-[18px] bg-foreground/[0.04] px-3.5 py-2.5">
            {a.lines.map((l, i) => <li key={i} className="flex justify-between gap-3"><span className="truncate">{l.label}</span><span className="tabular-nums">{inr(l.amount)}</span></li>)}
          </ul>
        )}
        {(a.type === "edit" || a.type === "autopilot") && (
          <ul aria-label="Changes" className="type-footnote space-y-1 rounded-[18px] bg-foreground/[0.04] px-3.5 py-2.5">
            {a.changes.map((c) => (
              <li key={c.label} className="flex items-baseline gap-2">
                <span className="w-20 shrink-0 text-muted-foreground">{c.label}</span>
                <span className="min-w-0 break-words">{c.from !== "…" && c.from !== "—" && <><span className="text-muted-foreground line-through">{c.from}</span> → </>}<span className="font-medium">{c.to}</span></span>
              </li>
            ))}
          </ul>
        )}
        {a.type === "reschedule" && (
          <div className="flex gap-2">
            <input type="date" value={a.date} onChange={(e) => edit({ date: e.target.value })} aria-label="New date" className={`${fieldCls} type-footnote h-10 min-w-0 flex-1`} />
            <input type="time" value={a.time} onChange={(e) => edit({ time: e.target.value })} aria-label="New time" className={`${fieldCls} type-footnote h-10 !w-32 shrink-0`} />
          </div>
        )}
        {(a.type === "reschedule" || a.type === "cancel_meeting") && (
          <p className="type-footnote text-muted-foreground">{a.title}. {a.type === "reschedule" ? "If they got an invite, they get a new one and the old one is cancelled." : "If they got an invite, they get a cancellation email. This can't be undone."}</p>
        )}
        {a.type === "lead" && (
          <p className="type-footnote rounded-[18px] bg-foreground/[0.04] px-3.5 py-2.5">{a.name}{a.company ? ` · ${a.company}` : ""}{a.need ? ` · ${a.need}` : ""}{a.value ? ` · ${inr(a.value)}` : ""}</p>
        )}
    </>
  );
}

/**
 * Something Lee prepared: you can edit it, then Confirm runs it with the same code the buttons
 * use (src/lib/lee-actions.ts), or Cancel drops it. Nothing happens until you press Confirm.
 */
function ActionCard({ progress, onChange, run, onDone }: { progress: ActionProgress; onChange: (progress: ActionProgress) => void; run: (a: LeeAction) => Promise<RunResult>; onDone: () => void }) {
  const { action: a, status: state, result } = progress;
  const edit = (patch: Partial<LeeAction>) => { setSoon(null); onChange({ ...progress, action: { ...a, ...patch } as LeeAction }); };
  const ready = state === "ready";
  // "Email Rahul now": counts down and sends unless they cancel or change it first.
  const [soon, setSoon] = useState<number | null>(() => (state === "ready" && sendSoon.has(a) ? SEND_IN : null));
  const go = useRef<() => void>(() => {});
  useEffect(() => {
    if (soon === null) return;
    if (soon <= 0) { setSoon(null); go.current(); return; }
    const t = window.setTimeout(() => setSoon((n) => (n === null ? null : n - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [soon]);
  // Undo lives only on screen for a few seconds after a change (it can't be saved in history).
  const [undo, setUndo] = useState<{ go: () => Promise<boolean>; left: number } | null>(null);
  useEffect(() => {
    if (!undo) return;
    if (undo.left <= 0) { setUndo(null); return; }
    const t = window.setTimeout(() => setUndo((u) => u && { ...u, left: u.left - 1 }), 1000);
    return () => window.clearTimeout(t);
  }, [undo]);
  const confirm = async () => {
    onChange({ action: a, status: "busy", result: null });
    const r = await run(a);
    const { undo: back, ...kept } = r.ok ? r : { undo: undefined, ...r };
    onChange({ action: a, status: r.ok ? "done" : "ready", result: kept as RunResult });
    if (back) setUndo({ go: back, left: UNDO_FOR });
    if (r.ok) onDone();
  };
  go.current = () => void confirm();
  const takeBack = async () => {
    const go = undo?.go;
    setUndo(null);
    if (!go) return;
    const back = await go();
    onChange({ action: a, status: back ? "undone" : "done", result: back ? null : { ok: false, message: "Couldn't undo it. Change it back by hand." } });
  };
  return (
    <div className="mt-4">
      <StepHead a={a} />
      <fieldset disabled={!ready} className="mt-3 space-y-2 disabled:opacity-70"><StepFields a={a} edit={edit} /></fieldset>
      {result && <p role="status" className={`type-footnote mt-2 ${result.ok ? "text-muted-foreground" : "text-destructive"}`}>{result.ok ? result.note : result.message}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {state === "done" ? (
          <>
            <span className="capsule-done type-footnote flex h-8 items-center gap-1.5 rounded-full px-3 font-medium"><Check className="h-3.5 w-3.5" strokeWidth={2.6} /> Done</span>
            {undo && <button onClick={() => void takeBack()} className="type-footnote flex h-8 items-center gap-1.5 rounded-full px-3 font-medium text-muted-foreground hover:text-foreground"><Undo2 className="h-3.5 w-3.5" /> Undo <span className="tabular-nums">{undo.left}s</span></button>}
            {result?.ok && result.open?.go && <button onClick={result.open.go} className="gloss-btn type-footnote flex h-8 items-center gap-1.5 rounded-full px-3 font-medium">{result.open.label}<ArrowRight className="h-3.5 w-3.5" /></button>}
          </>
        ) : state === "undone" ? (
          <span className="type-footnote flex h-8 items-center gap-1.5 text-muted-foreground"><Undo2 className="h-3.5 w-3.5" /> Undone. It's back as it was.</span>
        ) : state === "cancelled" ? (
          <span className="type-footnote text-muted-foreground">Cancelled. Nothing was changed.</span>
        ) : (
          <>
            <button onClick={() => { setSoon(null); void confirm(); }} disabled={state === "busy" || ((a.type === "message" || a.type === "todo" || a.type === "email") && !a.text.trim()) || (a.type === "email" && !a.subject.trim())}
              className="ink-ball type-footnote flex h-8 items-center gap-1.5 rounded-full px-3.5 font-medium disabled:opacity-50">
              {state === "busy" ? "Working…" : soon !== null ? <>Sending in <span className="tabular-nums">{soon}s</span></> : actionCta[a.type]}
            </button>
            <button onClick={() => { setSoon(null); onChange({ ...progress, status: "cancelled", result: null }); }} disabled={state === "busy"} className="type-footnote h-8 rounded-full px-3 font-medium text-muted-foreground hover:text-foreground">Cancel</button>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Something to do on a later date (step 4): when, the condition, and the message or to-do, all
 * editable. Saving stores it (a message sealed in this browser first); on the day, Lee checks the
 * condition again and brings the card back here to confirm. Nothing is sent when it's saved.
 */
function LaterCard({ progress, onChange }: { progress: LaterProgress; onChange: (p: LaterProgress) => void }) {
  const { draft: d, status, error } = progress;
  const ready = status === "ready";
  const set = (patch: Partial<LaterDraft>) => onChange({ draft: { ...d, ...patch }, status });
  const due = dueAt(d.date, d.time);
  const check = checkText(d.check);
  const save = async () => {
    onChange({ draft: d, status: "busy" });
    const r = await saveLater(d, usesServerData());
    onChange(r.ok ? { draft: d, status: "saved" } : { draft: d, status: "ready", error: r.message });
  };
  return (
    <div className="mt-4">
      <StepHead a={d.action} />
      <p className="type-footnote mt-2 rounded-[18px] bg-foreground/[0.04] px-3.5 py-2.5">
        <span className="font-medium">{due ? jobWhen(due.toISOString()) : "Pick a day"}</span>{check ? `, ${check}` : ""}. Lee checks again then and asks you before doing anything.
      </p>
      {ready && (
        <fieldset className="mt-3 space-y-2">
          <div className="flex gap-2">
            <input type="date" value={d.date} onChange={(e) => set({ date: e.target.value })} aria-label="Day" className={`${fieldCls} type-footnote h-10 min-w-0 flex-1`} />
            <input type="time" value={d.time} onChange={(e) => set({ time: e.target.value })} aria-label="Time" className={`${fieldCls} type-footnote h-10 !w-32 shrink-0`} />
          </div>
          <StepFields a={d.action} edit={(patch) => set({ action: { ...d.action, ...patch } as LaterDraft["action"] })} />
        </fieldset>
      )}
      {error && <p role="status" className="type-footnote mt-2 text-destructive">{error}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {status === "saved" ? (
          <>
            <span className="capsule-done type-footnote flex h-8 items-center gap-1.5 rounded-full px-3 font-medium"><Check className="h-3.5 w-3.5" strokeWidth={2.6} /> Saved for later</span>
            <span className="type-footnote text-muted-foreground">Nothing was sent. It's in History → Later.</span>
          </>
        ) : status === "cancelled" ? (
          <span className="type-footnote text-muted-foreground">Not saved.</span>
        ) : (
          <>
            <button onClick={() => void save()} disabled={status === "busy" || !d.action.text.trim()}
              className="ink-ball type-footnote flex h-8 items-center gap-1.5 rounded-full px-3.5 font-medium disabled:opacity-50">
              {status === "busy" ? "Saving…" : "Save for later"}
            </button>
            <button onClick={() => onChange({ draft: d, status: "cancelled" })} disabled={status === "busy"} className="type-footnote h-8 rounded-full px-3 font-medium text-muted-foreground hover:text-foreground">Cancel</button>
          </>
        )}
      </div>
    </div>
  );
}

const stepMark: Record<StepState, string> = { waiting: "", busy: "Working…", done: "Done", failed: "Didn't work", undone: "Put back", skipped: "Not done" };

/**
 * Two or three steps Lee prepared together (step 3). Each one can be edited; one Confirm runs
 * them in order (runPlan). If one fails, the steps before it are put back where they can be and
 * the rest don't run. Messages and meetings run last because the client can't un-see them.
 */
function PlanCard({ progress, onChange, run, onDone }: { progress: PlanProgress; onChange: (p: PlanProgress) => void; run: (a: LeeAction) => Promise<RunResult>; onDone: () => void }) {
  const { steps, status, states, notes } = progress;
  const ready = status === "ready";
  const [undo, setUndo] = useState<{ go: () => Promise<boolean>; left: number } | null>(null);
  useEffect(() => {
    if (!undo) return;
    if (undo.left <= 0) { setUndo(null); return; }
    const t = window.setTimeout(() => setUndo((u) => u && { ...u, left: u.left - 1 }), 1000);
    return () => window.clearTimeout(t);
  }, [undo]);
  const edit = (i: number) => (patch: Partial<LeeAction>) =>
    onChange({ ...progress, steps: steps.map((a, j) => (j === i ? ({ ...a, ...patch } as LeeAction) : a)) });
  const empty = steps.some((a) => (a.type === "message" || a.type === "todo") && !a.text.trim());
  const confirm = async () => {
    onChange({ ...progress, status: "busy" });
    const r = await runPlan(steps, run, (now) => onChange({ ...progress, status: "busy", states: now }));
    onChange({ steps, status: r.ok ? "done" : "failed", states: r.states, notes: r.notes });
    if (r.undo) setUndo({ go: r.undo, left: UNDO_FOR });
    if (r.ok) onDone();
  };
  const takeBack = async () => {
    const go = undo?.go;
    setUndo(null);
    if (!go) return;
    const back = await go();
    onChange({ ...progress, status: back ? "undone" : "done", states: back ? steps.map(() => "undone") : states });
  };
  const kept = states.filter((x) => x === "done").length;
  const outward = steps.some(reachesClient);
  return (
    <div className="mt-4">
      <p className="type-callout font-medium">{steps.length} steps, done together</p>
      <p className="type-footnote text-muted-foreground">
        {outward ? "Lee does them in this order, and anything your client sees goes last. If a step fails, the ones before it are put back where they can be." : "If any step fails, the others are put back."}
      </p>
      <ol className="mt-3 space-y-3">
        {steps.map((a, i) => {
          const st = states[i] ?? "waiting";
          const note = notes[i];
          return (
            <li key={i} className="rounded-[20px] bg-foreground/[0.035] p-3">
              <div className="flex items-start gap-2.5">
                <span aria-hidden className={`type-footnote mt-2.5 grid h-6 w-6 shrink-0 place-items-center rounded-full font-semibold tabular-nums ${st === "done" ? "bg-[oklch(0.68_0.17_148)] text-white" : st === "failed" ? "bg-destructive text-white" : "bg-foreground/10"}`}>
                  {st === "done" ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : st === "undone" ? <Undo2 className="h-3 w-3" /> : i + 1}
                </span>
                <div className="min-w-0 flex-1"><StepHead a={a} small /></div>
              </div>
              {ready && <fieldset className="mt-2 space-y-2 pl-8"><StepFields a={a} edit={edit(i)} /></fieldset>}
              {st !== "waiting" && (
                <p role="status" className={`type-footnote mt-1.5 pl-8 ${st === "failed" ? "text-destructive" : "text-muted-foreground"}`}>
                  {stepMark[st]}{note && st !== "undone" && st !== "skipped" ? `: ${note}` : ""}
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {status === "failed" && (
        <p role="status" className="type-footnote mt-2 text-muted-foreground">
          {kept ? `Stopped. ${kept === 1 ? "One step was" : `${kept} steps were`} already done and couldn't be taken back (marked Done above). The rest didn't happen.` : "Stopped. Nothing was left changed. Fix it and ask again."}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {status === "done" ? (
          <>
            <span className="capsule-done type-footnote flex h-8 items-center gap-1.5 rounded-full px-3 font-medium"><Check className="h-3.5 w-3.5" strokeWidth={2.6} /> All done</span>
            {undo && <button onClick={() => void takeBack()} className="type-footnote flex h-8 items-center gap-1.5 rounded-full px-3 font-medium text-muted-foreground hover:text-foreground"><Undo2 className="h-3.5 w-3.5" /> Undo all <span className="tabular-nums">{undo.left}s</span></button>}
          </>
        ) : status === "undone" ? (
          <span className="type-footnote flex h-8 items-center gap-1.5 text-muted-foreground"><Undo2 className="h-3.5 w-3.5" /> Undone. Everything is back as it was.</span>
        ) : status === "cancelled" ? (
          <span className="type-footnote text-muted-foreground">Cancelled. Nothing was changed.</span>
        ) : status === "failed" ? null : (
          <>
            <button onClick={() => void confirm()} disabled={status === "busy" || empty}
              className="ink-ball type-footnote flex h-8 items-center gap-1.5 rounded-full px-3.5 font-medium disabled:opacity-50">
              {status === "busy" ? "Working…" : `Do all ${steps.length}`}
            </button>
            <button onClick={() => onChange({ ...progress, status: "cancelled" })} disabled={status === "busy"} className="type-footnote h-8 rounded-full px-3 font-medium text-muted-foreground hover:text-foreground">Cancel</button>
          </>
        )}
      </div>
    </div>
  );
}

/** Keep the answer selectable and its wrapping stable throughout the reveal. */
function FreshReply({ text }: { text: string }) {
  const [settled, setSettled] = useState(false);
  const reduced = useReducedMotion();
  if (settled || reduced) return text;
  // Limit the stagger to the opening words, even on a long reply.
  const phrases: string[] = text.match(/(?:\s*\S+){1,3}\s*|\s+/gu) ?? [];
  if (phrases.length > 9) phrases.push(phrases.splice(8).join(""));
  return (
    <span className="relative block">
      <span aria-hidden className="lee-soft-copy">
        {text}
      </span>
      {phrases.map((phrase, i) => (
        <span
          key={i}
          className="lee-phrase"
          style={{ animationDelay: `${i * 38}ms` }}
          onAnimationEnd={
            i === phrases.length - 1 ? () => setSettled(true) : undefined
          }
        >
          {phrase}
        </span>
      ))}
    </span>
  );
}

function Working() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const t = window.setInterval(
      () => setSeconds(Math.round((performance.now() - start) / 1000)),
      1000,
    );
    return () => clearInterval(t);
  }, []);
  return (
    <span role="status" className="flex items-center gap-2">
      <span className="shimmer-text lee-working font-medium">
        Lee is thinking…
        <span aria-hidden className="shimmer-win">
          <span>Lee is thinking…</span>
        </span>
      </span>
      {seconds > 0 && (
        <span aria-hidden className="tabular-nums">
          {seconds}s
        </span>
      )}
    </span>
  );
}
