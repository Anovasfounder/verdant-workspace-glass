import { AnimatePresence, animate, motion, useMotionValue, useTransform, type PanInfo } from "framer-motion";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Check, CheckCheck, ChevronDown, Flag, IndianRupee, MessageCircle, Paperclip, Pin, RefreshCcw, Search, Send, Smile, X } from "lucide-react";
import { kindMeta, threadsSeed, type ChatKind, type ChatMsg, type Thread } from "@/data/chats";
import { SectionHead } from "./Widgets";

type Tab = ChatKind | "all";
const tabs: Tab[] = ["all", "normal", "revision", "update", "payment"];
const kIcon: Record<ChatKind, typeof Flag> = { normal: MessageCircle, revision: RefreshCcw, update: Flag, payment: IndianRupee };
const initials = (s: string) => s.split(" ").map((w) => w[0]).slice(0, 2).join("");
const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
const now = () => new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: false });

function Avatar({ t, size = 44 }: { t: Thread; size?: number }) {
  return (
    <span className="relative shrink-0" style={{ width: size, height: size }}>
      <span style={{ fontSize: size * 0.34 }} className={`stat-card stat-${t.tint} grid h-full w-full place-items-center rounded-full font-semibold text-foreground/80 shadow-soft`}>{initials(t.name)}</span>
      {t.online && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-primary ring-2 ring-background" />}
    </span>
  );
}

/* Folder-style tabs: active tab merges into the panel below */
function FolderTabs({ value, onChange, counts }: { value: Tab; onChange: (t: Tab) => void; counts: Record<Tab, number> }) {
  return (
    <div className="flex gap-0.5 overflow-x-auto px-1 pr-6 [mask-image:linear-gradient(90deg,#000_calc(100%-28px),transparent)] [scrollbar-width:none]">
      {tabs.map((t) => {
        const on = value === t;
        return (
          <button key={t} onClick={() => onChange(t)} className={`relative h-10 shrink-0 rounded-t-[18px] px-3 text-[12.5px] font-medium transition-colors ${on ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
            {on && <motion.span layoutId="folder-tab" className="absolute inset-0 rounded-t-[18px] bg-background shadow-[0_-6px_14px_-8px_rgb(0_0_0/0.15)]" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            <span className="relative flex items-center gap-1.5">{kindMeta[t].label}{counts[t] > 0 && <span className={`grid h-4 min-w-4 place-items-center rounded-full px-1 text-[9.5px] ${on ? "notif-badge" : "bg-muted"}`}>{counts[t]}</span>}</span>
            {on && <motion.span layoutId="folder-line" className="absolute inset-x-3 bottom-1 h-[2px] rounded-full bg-foreground" />}
          </button>
        );
      })}
    </div>
  );
}

function ThreadRow({ t, tab, active, onOpen, onPin, onRead }: { t: Thread; tab: Tab; active: boolean; onOpen: () => void; onPin: () => void; onRead: () => void }) {
  const x = useMotionValue(0);
  const actions = useTransform(x, [-112, -24, 0], [1, 0, 0]);
  const setX = (v: number) => { animate(x, v, { type: "spring", stiffness: 420, damping: 36 }); };
  const msgs = tab === "all" ? t.messages : t.messages.filter((m) => m.kind === tab);
  const last = msgs[msgs.length - 1];
  const end = (_: unknown, i: PanInfo) => setX(i.offset.x < -50 ? -112 : 0);
  return (
    <motion.li layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} transition={{ type: "spring", stiffness: 380, damping: 34 }} className="relative overflow-hidden rounded-[22px]">
      <motion.div style={{ opacity: actions }} className="absolute inset-y-0 right-0 flex items-center gap-1.5 pr-2">
        <button onClick={() => { onPin(); setX(0); }} aria-label={t.pinned ? "Unpin" : "Pin"} className="gloss-btn grid h-11 w-11 place-items-center rounded-full"><Pin className="h-4 w-4" /></button>
        <button onClick={() => { onRead(); setX(0); }} aria-label="Mark read" className="grid h-11 w-11 place-items-center rounded-full bg-primary text-primary-foreground"><CheckCheck className="h-4 w-4" /></button>
      </motion.div>
      <motion.button drag="x" dragConstraints={{ left: -112, right: 0 }} dragElastic={0.1} style={{ x }} onDragEnd={end} onClick={() => (x.get() < -4 ? setX(0) : onOpen())}
        aria-current={active ? "true" : undefined}
        className={`relative flex w-full touch-pan-y items-center gap-3 rounded-[22px] p-3 text-left transition-[background-color,box-shadow] ${active ? "bg-background shadow-[0_0_0_1px_oklch(0.2_0_0/0.06),0_10px_24px_-14px_oklch(0.2_0_0/0.3)]" : "bg-[oklch(0.985_0.001_260)] hover:bg-background"}`}>
        {active && <span aria-hidden className="absolute left-0 top-1/2 h-8 w-[3px] -translate-y-1/2 rounded-full bg-primary" />}
        <Avatar t={t} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5"><b className="truncate text-[13.5px] font-semibold">{t.name}</b>{t.pinned && <Pin className="h-3 w-3 shrink-0 text-muted-foreground" />}<span className="ml-auto shrink-0 text-[11px] text-muted-foreground">{last?.time}</span></span>
          <span className="mt-0.5 flex items-center gap-1.5">
            {last && last.kind !== "normal" && (() => { const I = kIcon[last.kind]; return <I className="h-3 w-3 shrink-0 text-primary" />; })()}
            <span className={`truncate text-[12px] ${t.unread ? "font-medium text-foreground" : "text-muted-foreground"}`}>{last ? (last.from === "me" ? "You: " : "") + last.text : "No messages here"}</span>
            {t.unread > 0 && <span className="notif-badge ml-auto grid h-[18px] min-w-[18px] shrink-0 place-items-center rounded-full px-1 text-[10px] font-semibold">{t.unread}</span>}
          </span>
          <span className="mt-0.5 block truncate text-[10.5px] text-muted-foreground/80">{t.company} · {t.project}</span>
        </span>
      </motion.button>
    </motion.li>
  );
}

function Bubble({ m, onToggle }: { m: ChatMsg; onToggle: () => void }) {
  const me = m.from === "me";
  const wrap = (c: ReactNode) => (
    <motion.div layout initial={{ opacity: 0, y: 12, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 30 }}
      className={`flex ${m.kind === "update" ? "justify-center py-1" : me ? "justify-end" : "justify-start"}`}>{c}</motion.div>
  );
  if (m.kind === "normal") return wrap(
    <div className={`max-w-[min(560px,78%)] rounded-[22px] px-4 py-2.5 text-[13.5px] leading-relaxed ${me ? "rounded-br-md bg-ink text-ink-foreground" : "rounded-bl-md bg-background shadow-[0_0_0_1px_oklch(0.2_0_0/0.06),0_4px_12px_-8px_oklch(0.2_0_0/0.25)]"}`}>
      {m.text}<span className={`ml-2 align-bottom text-[10px] ${me ? "text-ink-foreground/60" : "text-muted-foreground"}`}>{m.time}</span>
    </div>);
  if (m.kind === "revision") return wrap(
    <div className={`w-[min(420px,85%)] rounded-[22px] bg-background p-4 shadow-[0_0_0_1px_oklch(0.2_0_0/0.06),0_4px_12px_-8px_oklch(0.2_0_0/0.25)] ${me ? "rounded-br-md" : "rounded-bl-md"}`}>
      <div className="flex items-center gap-2">
        <span className="tag tag-peach flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium"><RefreshCcw className="h-3 w-3" />Revision · round {m.round}</span>
        <span className="ml-auto text-[10.5px] text-muted-foreground">{m.time}</span>
      </div>
      <p className={`mt-2 text-[13px] leading-snug ${m.status === "done" ? "text-muted-foreground line-through" : ""}`}>{m.text}</p>
      <motion.button whileTap={{ scale: 0.95 }} onClick={onToggle} className={`mt-2.5 flex h-8 items-center gap-1.5 rounded-full px-3 text-[11.5px] font-medium ${m.status === "done" ? "capsule-done" : "capsule"}`}>
        <Check className="h-3.5 w-3.5" />{m.status === "done" ? "Done" : "Mark as done"}
      </motion.button>
    </div>);
  if (m.kind === "update") return wrap(
    <div className="flex max-w-[min(640px,90%)] items-center gap-2 rounded-full bg-accent/70 py-1.5 pl-2 pr-4 text-accent-foreground">
      <Flag className="h-3.5 w-3.5 shrink-0" />
      <p className="min-w-0 text-[12px] leading-snug"><b className="font-semibold">Update</b> · {m.text}</p>
      <span className="shrink-0 text-[10.5px] opacity-60">{m.time}</span>
    </div>);
  return wrap(
    <div className={`leather w-[min(300px,80%)] rounded-[22px] p-4 text-ink-foreground ${me ? "rounded-br-md" : "rounded-bl-md"}`}>
      <p className="text-[10.5px] uppercase tracking-wider opacity-70">{m.text}</p>
      <p className="display-num mt-1 text-[26px] leading-none text-ink-foreground">{inr(m.amount ?? 0)}</p>
      <p className="mt-2 text-[10.5px] opacity-70">{m.time}</p>
    </div>);
}

function Conversation({ t, tab, onBack, onSend, onToggle }: { t: Thread; tab: Tab; onBack: () => void; onSend: (k: ChatKind, text: string) => void; onToggle: (id: string) => void }) {
  const [view, setView] = useState<Tab>(tab);
  const [menu, setMenu] = useState(false);
  const [kind, setKind] = useState<ChatKind>(tab === "all" ? "normal" : tab);
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { setView(tab); setKind(tab === "all" ? "normal" : tab); }, [tab, t.id]);
  const msgs = view === "all" ? t.messages : t.messages.filter((m) => m.kind === view);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs.length, t.id]);
  const openRev = t.messages.filter((m) => m.kind === "revision" && m.status === "open").length;
  const send = () => { if (!text.trim()) return; onSend(kind, text.trim()); setText(""); };

  return (
    <motion.section key={t.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ type: "spring", stiffness: 300, damping: 32 }} className="flex h-full min-h-0 flex-col overflow-hidden rounded-[30px] bg-[oklch(0.975_0.002_260)] shadow-[0_0_0_1px_oklch(0.2_0_0/0.06),0_20px_40px_-30px_oklch(0.2_0_0/0.35)]">
      <header className="flex items-center gap-3 border-b border-foreground/[0.06] bg-background px-3 py-3 sm:px-5">
        <button onClick={onBack} aria-label="Back to chats" className="gloss-btn grid h-9 w-9 shrink-0 place-items-center rounded-full lg:hidden"><ArrowLeft className="h-4 w-4" /></button>
        <Avatar t={t} size={40} />
        <div className="min-w-0 flex-1"><p className="truncate text-[14px] font-semibold">{t.name}</p><p className="truncate text-[11.5px] text-muted-foreground">{t.online ? "Online · " : ""}{t.project}</p></div>
        {openRev > 0 && <span className="tag tag-peach hidden rounded-full px-2.5 py-1 text-[11px] font-medium sm:inline">{openRev} open revision{openRev > 1 ? "s" : ""}</span>}
        <div className="relative">
          <button onClick={() => setMenu((v) => !v)} className="capsule flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium">{kindMeta[view].label}<motion.span animate={{ rotate: menu ? 180 : 0 }}><ChevronDown className="h-3.5 w-3.5" /></motion.span></button>
          <AnimatePresence>{menu && (
            <motion.ul initial={{ opacity: 0, y: -6, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.96 }} transition={{ duration: 0.18 }}
              className="glass absolute right-0 top-11 z-20 w-56 origin-top-right rounded-[22px] p-1.5">
              {tabs.map((k) => {
                const n = k === "all" ? t.messages.length : t.messages.filter((m) => m.kind === k).length;
                return <li key={k}><button onClick={() => { setView(k); setMenu(false); }} className={`flex w-full items-center gap-2.5 rounded-[16px] px-2.5 py-2 text-left hover:bg-muted/70 ${view === k ? "bg-muted/70" : ""}`}>
                  <span className="gloss-btn grid h-8 w-8 place-items-center rounded-full">{k === "all" ? <MessageCircle className="h-3.5 w-3.5" /> : (() => { const I = kIcon[k]; return <I className="h-3.5 w-3.5" />; })()}</span>
                  <span className="min-w-0 flex-1"><b className="block text-[12.5px] font-medium">{kindMeta[k].label}</b><span className="block truncate text-[10.5px] text-muted-foreground">{kindMeta[k].hint}</span></span>
                  <span className="text-[11px] text-muted-foreground">{n}</span></button></li>;
              })}
            </motion.ul>
          )}</AnimatePresence>
        </div>
      </header>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-5 sm:px-6">
        <p className="mx-auto w-fit rounded-full bg-background px-3 py-1 text-[10.5px] font-medium text-muted-foreground shadow-soft">Today</p>
        <AnimatePresence initial={false}>{msgs.map((m) => <Bubble key={m.id} m={m} onToggle={() => onToggle(m.id)} />)}</AnimatePresence>
        {!msgs.length && <p className="py-10 text-center text-[12.5px] text-muted-foreground">No {kindMeta[view].label.toLowerCase()} with {t.name.split(" ")[0]} yet.</p>}
        <div ref={end} />
      </div>
      <footer className="border-t border-foreground/[0.06] bg-background p-2.5 sm:p-3">
        <div className="mb-2 flex gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]">
          {(["normal", "revision", "update"] as ChatKind[]).map((k) => { const I = kIcon[k]; return (
            <button key={k} onClick={() => setKind(k)} className={`flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium transition-colors ${kind === k ? "bg-ink text-ink-foreground" : "capsule"}`}><I className="h-3 w-3" />{k === "normal" ? "Message" : k === "revision" ? "Log revision" : "Share update"}</button>); })}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="input-capsule flex items-center gap-1 rounded-full py-1 pl-4 pr-1">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={kind === "normal" ? "Write a message" : kind === "revision" ? "Describe the change requested" : "What's the progress?"} className="h-10 min-w-0 flex-1 bg-transparent text-[13px] outline-hidden" />
          <button type="button" aria-label="Attach" className="hidden h-9 w-9 place-items-center rounded-full text-muted-foreground hover:text-foreground sm:grid"><Paperclip className="h-4 w-4" /></button>
          <button type="button" aria-label="Emoji" className="hidden h-9 w-9 place-items-center rounded-full text-muted-foreground hover:text-foreground sm:grid"><Smile className="h-4 w-4" /></button>
          <motion.button whileTap={{ scale: 0.9 }} aria-label="Send" disabled={!text.trim()} className="grid h-10 w-10 place-items-center rounded-full bg-ink text-ink-foreground transition-opacity disabled:opacity-40"><Send className="h-4 w-4" /></motion.button>
        </form>
      </footer>
    </motion.section>
  );
}

export function ChatsPage({ top }: { top: ReactNode }) {
  const [threads, setThreads] = useState<Thread[]>(threadsSeed);
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(threadsSeed[0]!.id);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [tip, setTip] = useState(true);

  const counts = useMemo(() => Object.fromEntries(tabs.map((t) => [t, t === "all" ? threads.reduce((s, x) => s + x.unread, 0) : threads.reduce((s, x) => s + x.messages.filter((m) => m.kind === t && (t !== "revision" || m.status === "open")).length, 0)])) as Record<Tab, number>, [threads]);
  const list = useMemo(() => threads
    .filter((t) => (tab === "all" || t.messages.some((m) => m.kind === tab)) && `${t.name} ${t.company} ${t.project}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.unread - a.unread), [threads, tab, q]);
  const open = threads.find((t) => t.id === openId);
  const patch = (id: string, f: (t: Thread) => Thread) => setThreads((ts) => ts.map((t) => (t.id === id ? f(t) : t)));

  return (
    <>
      {top}
      <div className={mobileOpen ? "hidden lg:block" : undefined}><SectionHead eyebrow="Conversations" title="Chats" sub={`${counts.all} unread · ${counts.revision} open revision${counts.revision === 1 ? "" : "s"} · talk, revisions, updates and payments in one place`} /></div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:h-[calc(100dvh-clamp(240px,9vw+130px,340px))] lg:min-h-[560px] lg:grid-cols-[clamp(320px,24vw,440px)_minmax(0,1fr)]">
        <aside className={`min-h-0 flex-col ${mobileOpen ? "hidden lg:flex" : "flex"}`}>
          <FolderTabs value={tab} onChange={setTab} counts={counts} />
          <div className="flex min-h-0 flex-1 flex-col rounded-[28px] rounded-tl-[12px] bg-background p-2.5 shadow-soft">
            <label className="flex h-10 items-center gap-2 rounded-full bg-muted/70 px-3.5"><Search className="h-4 w-4 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people or projects" className="w-full min-w-0 bg-transparent text-[13px] outline-hidden" /></label>
            <p className="px-2.5 pb-1 pt-2.5 text-[10.5px] uppercase tracking-wider text-muted-foreground">{kindMeta[tab].hint}</p>
            <AnimatePresence>{tip && (
              <motion.div exit={{ opacity: 0, height: 0 }} className="mx-1 mb-2 flex items-center gap-2 rounded-[16px] bg-muted/60 px-3 py-2 text-[11.5px] text-muted-foreground">
                <span className="anim-nudge-left inline-block">←</span><span className="flex-1">Swipe a chat left to pin it or mark it read.</span>
                <button onClick={() => setTip(false)} aria-label="Dismiss tip"><X className="h-3.5 w-3.5" /></button>
              </motion.div>
            )}</AnimatePresence>
            <ul className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
              <AnimatePresence initial={false}>
                {list.map((t) => <ThreadRow key={t.id} t={t} tab={tab} active={t.id === openId} onOpen={() => { setOpenId(t.id); setMobileOpen(true); patch(t.id, (x) => ({ ...x, unread: 0 })); }}
                  onPin={() => patch(t.id, (x) => ({ ...x, pinned: !x.pinned }))} onRead={() => patch(t.id, (x) => ({ ...x, unread: 0 }))} />)}
              </AnimatePresence>
              {!list.length && <li className="py-10 text-center text-[12.5px] text-muted-foreground">No chats here.</li>}
            </ul>
          </div>
        </aside>
        <div className={`min-h-0 ${mobileOpen ? "block h-[calc(100dvh-180px)] min-h-[440px] lg:h-auto" : "hidden lg:block"}`}>
          {open ? <Conversation t={open} tab={tab} onBack={() => setMobileOpen(false)}
            onSend={(k, text) => patch(open.id, (x) => ({ ...x, messages: [...x.messages, { id: `m${Date.now()}`, from: "me", kind: k, text, time: now(), ...(k === "revision" ? { status: "open" as const, round: x.messages.filter((m) => m.kind === "revision").reduce((r, m) => Math.max(r, m.round ?? 0), 0) + 1 } : {}) }] }))}
            onToggle={(id) => patch(open.id, (x) => ({ ...x, messages: x.messages.map((m) => (m.id === id ? { ...m, status: m.status === "done" ? "open" : "done" } : m)) }))} />
            : <div className="glass grid h-full place-items-center rounded-[32px] text-[13px] text-muted-foreground">Pick a chat to start</div>}
        </div>
      </div>
    </>
  );
}
