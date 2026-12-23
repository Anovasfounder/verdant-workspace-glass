import { playSound } from "@/lib/chime";
import { menuMotion } from "./menuMotion";
import { Attachment } from "./Attachment";
import { ChatProblem, MessageEditor, MessageMenu } from "./MessageActions";
import { bubbleIn, bubbleSpring, threadReveal, useArrivals, useStickToBottom } from "./chatMotion";
import { ChatSkeleton, ThreadsSkeleton } from "./Skeleton";
import { inboxAction, type Message as LiveRow } from "@/app/actions/chat";
import { EncryptionNotice, noticeIndex } from "./EncryptionNotice";
import { keepChatKeys, openMessage } from "@/lib/e2e/chat-keys";
import { useLiveChat,asChat } from "@/lib/live-chat";
import { isDemo, usesServerData } from "@/lib/store";
import { projectsStore, useClientsWithProjects } from "@/lib/session";
import { demoChats, demoMessages, demoPin, demoSeen, demoUnread } from "@/lib/demo-live";
import { clientProject, countRound, roundsUsed } from "@/lib/studio-chat";
import { canEditProject } from "@/lib/access";
import { quickPay } from "./QuickPayRequest";
import type { PDoc } from "@/data/pipeline";
import type { ProjectFull } from "@/data/projects";
import { docOpener, usePipeline } from "@/lib/pipeline-store";
import { LinkText } from "./LinkText";
import { useAccess } from "./Workspace";
import { AnimatePresence, animate, motion, useMotionValue, useTransform, type PanInfo } from "framer-motion";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Check, CheckCheck, ChevronDown, Clock, Flag, IndianRupee, Lock, MessageCircle, Pin, RefreshCcw, X } from "lucide-react";
import { useWorkspaceData } from "@/data/workspace";
import { kindMeta, type ChatKind, type ChatMsg, type Thread } from "@/data/chats";
import { SectionHead, Segmented } from "./Widgets";
import { Composer, ComposerChip } from "./Composer";
import { reveal } from "./reveal";
import { FullScreenChat, useIsPhone } from "./FullScreenChat";
import { SearchBox } from "./SearchBox";

type Tab = ChatKind | "all";
const tabs: Tab[] = ["all", "normal", "revision", "update", "payment"];
const kIcon: Record<ChatKind, typeof Flag> = { normal: MessageCircle, revision: RefreshCcw, update: Flag, payment: IndianRupee };
const initials = (s: string) => s.split(" ").map((w) => w[0]).slice(0, 2).join("");
const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
const now = () => new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: false });

function Avatar({ t, size = 44 }: { t: Thread; size?: number }) {
  return (
    <span className="relative shrink-0" style={{ width: size, height: size }}>
      <span style={{ fontSize: size < 40 ? size * 0.4 : size * 0.34 }} className={`stat-card stat-${t.tint} grid h-full w-full place-items-center rounded-full p-0 font-semibold leading-none text-foreground/80 shadow-soft`}>{size < 40 ? t.name[0] : initials(t.name)}</span>
      {t.online && size >= 40 && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-primary ring-2 ring-background" />}
    </span>
  );
}

/* Thread filter: the shared Segmented control, with a count on each option */
function FolderTabs({ value, onChange, counts }: { value: Tab; onChange: (t: Tab) => void; counts: Record<Tab, number> }) {
  return (
    <Segmented id="chats-tabs" size="sm" value={value} onChange={onChange} className="mb-3"
      items={tabs.map((t) => ({ id: t, label: <>{kindMeta[t].label}{counts[t] > 0 && <span className={`grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[11px] font-semibold ${value === t ? "bg-ink-foreground/20" : "bg-foreground/10"}`}>{counts[t]}</span>}</> }))} />
  );
}

function ThreadRow({ t, i = 0, tab, active, onOpen, onPin, onRead }: { t: Thread; i?: number; tab: Tab; active: boolean; onOpen: () => void; onPin: () => void; onRead: () => void }) {
  const x = useMotionValue(0);
  const actions = useTransform(x, [-112, -28, 0], [1, 0, 0]);
  const setX = (v: number) => { animate(x, v, { type: "spring", stiffness: 420, damping: 36 }); };
  const msgs = tab === "all" ? t.messages : t.messages.filter((m) => m.kind === tab);
  const last = msgs[msgs.length - 1];
  const end = (_: unknown, i: PanInfo) => setX(i.offset.x < -50 ? -112 : 0);
  return (
    // Clip sideways only, so the row's shadow and lift are never cut at the top or bottom.
    <motion.li layout="position" initial={reveal(i).initial} animate={reveal(i).animate} exit={{ opacity: 0, height: 0, transition: { type: "spring", stiffness: 380, damping: 34 } }} className="relative overflow-x-clip">
      <motion.div style={{ opacity: actions }} className="absolute inset-y-0 right-0 flex items-center gap-2 pr-3">
        <button onClick={() => { onPin(); setX(0); }} aria-label={t.pinned ? "Unpin" : "Pin"} className="gloss-btn grid h-10 w-10 place-items-center rounded-full"><Pin className="h-4 w-4" /></button>
        <button onClick={() => { onRead(); setX(0); }} aria-label="Mark read" className="grid h-10 w-10 place-items-center rounded-full bg-primary text-primary-foreground"><CheckCheck className="h-4 w-4" /></button>
      </motion.div>
      <motion.button drag="x" dragConstraints={{ left: -112, right: 0 }} dragElastic={0.1} style={{ x }} onDragEnd={end} onClick={() => (x.get() < -4 ? setX(0) : onOpen())}
        aria-current={active ? "true" : undefined}
        className={`relative flex min-h-[72px] w-full touch-pan-y items-center gap-3 rounded-[20px] px-3 py-3 text-left transition-[background-color,box-shadow] ${active ? "bg-surface shadow-[0_0_0_1px_var(--hairline),0_10px_24px_-14px_oklch(0.2_0_0/0.12)]" : "bg-surface/60 hover:bg-surface"}`}>
        {active && <span aria-hidden className="absolute left-0 top-1/2 h-8 w-[3px] -translate-y-1/2 rounded-full bg-primary" />}
        <Avatar t={t} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2"><b className="type-callout truncate font-semibold">{t.name}</b>{t.pinned && <Pin className="h-3 w-3 shrink-0 self-center text-muted-foreground" />}<span className="type-footnote ml-auto shrink-0 text-muted-foreground">{last?.time}</span></span>
          <span className="mt-1 flex items-center gap-1.5">
            {last && last.kind !== "normal" && (() => { const I = kIcon[last.kind]; return <I className="h-3.5 w-3.5 shrink-0 text-primary" />; })()}
            <span className={`type-subhead truncate ${t.unread ? "font-medium text-foreground" : "text-muted-foreground"}`}>{last ? (last.from === "me" ? "You: " : "") + last.text : "No messages here"}</span>
            {t.unread > 0 && <span className="notif-badge relative ml-auto grid h-[18px] min-w-[18px] shrink-0 place-items-center rounded-full px-1 text-[11px] font-semibold">{t.unread}</span>}
          </span>
          <span className="type-footnote mt-0.5 block truncate text-muted-foreground/80">{t.company} · {t.project}</span>
        </span>
      </motion.button>
    </motion.li>
  );
}

/* One message. `first`/`last` mark its place in a run from the same sender: only the last
   bubble of a run gets the tail corner, the avatar (theirs) and the timestamp. `arrived` is true
   for messages that came in while the thread was open (they animate; history doesn't). `edit`
   is given for your own messages in a live chat: "…" menu with edit / copy / delete. */
const ring = "shadow-[0_0_0_1px_var(--hairline),0_4px_12px_-8px_oklch(0.2_0_0/0.088)]";
type Edit = { canEdit: boolean; onEdit: (text: string) => void; onDelete: () => void };
/** An extra round: the invoice it was billed on, or how to bill it. */
interface Bill { run: () => void; doc?: PDoc | undefined }

function Bubble({ m, t, first, last, onToggle, onBill, arrived, edit }: { onBill?: Bill | undefined; m: ChatMsg; t: Thread; first: boolean; last: boolean; onToggle: () => void; arrived: boolean; edit?: Edit | undefined }) {
  const me = m.from === "me";
  const [editing, setEditing] = useState(false);
  const tail = last ? (me ? "rounded-br-md" : "rounded-bl-md") : "";
  const enter = bubbleIn(me, arrived);

  if (m.kind === "update") return (
    <motion.div layout="position" initial={enter.initial} {...(arrived ? { animate: { opacity: 1, y: 0, scale: 1 }, transition: bubbleSpring } : {})} className="my-6 flex justify-center">
      <div className="type-footnote flex max-w-[min(560px,92%)] items-center gap-2 rounded-full bg-accent/70 px-4 py-2 text-accent-foreground">
        <Flag className="h-3.5 w-3.5 shrink-0" />
        <p className="min-w-0"><b className="font-semibold">Update</b> · <LinkText text={m.text} /></p>
        <span className="shrink-0 opacity-60">{m.time}</span>
      </div>
    </motion.div>);

  let body: ReactNode;
  if (editing && edit) body = <MessageEditor text={m.text} onCancel={() => setEditing(false)} onSave={(text) => { setEditing(false); edit.onEdit(text); }} />;
  else if (m.locked) body = (
    <div className={`type-body flex items-start gap-2 rounded-[22px] px-4 py-2.5 italic text-muted-foreground ${tail} bg-surface-2 ${ring}`}><Lock className="mt-1 h-3.5 w-3.5 shrink-0" />{m.text}</div>);
  else if(m.attachment) body=<div className={`min-w-0 rounded-[22px] p-3 ${me?"bg-ink text-ink-foreground":"bg-surface-2"}`}><Attachment file={m.attachment}/>{m.text!==m.attachment.name&&<p>{m.text}</p>}</div>;
  else if (m.kind === "normal") body = (
    <div className={`type-body whitespace-pre-wrap break-words rounded-[22px] px-4 py-2.5 ${tail} ${me ? "bg-ink text-ink-foreground" : `bg-surface-2 ${ring}`}`}><LinkText text={m.text} /></div>);
  else if (m.kind === "revision") body = (
    <div className={`w-[min(440px,100%)] rounded-[22px] bg-surface-2 p-4 sm:p-5 ${tail} ${ring}`}>
      <div className="flex items-center gap-2">
        <span className="tag tag-peach type-footnote flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium"><RefreshCcw className="h-3.5 w-3.5" />Revision{m.round ? " · round "+m.round : ""}</span>
      </div>
      <p className={`type-body mt-3 whitespace-pre-wrap break-words ${m.status === "done" ? "text-muted-foreground line-through" : ""}`}><LinkText text={m.text} /></p>
      <div className="mt-4 flex flex-wrap gap-2"><motion.button whileTap={{ scale: 0.96 }} onClick={onToggle} disabled={m.pending} aria-pressed={m.status === "done"} className={`type-footnote flex h-8 items-center gap-1.5 rounded-full px-3 font-medium disabled:opacity-40 ${m.status === "done" ? "capsule-done" : "capsule"}`}>
        <Check className="h-3.5 w-3.5" />{m.status === "done" ? "Done" : "Mark as done"}
      </motion.button>
      {onBill && (onBill.doc || m.status !== "done") && <button type="button" onClick={onBill.run} className="capsule type-footnote flex h-8 items-center gap-1.5 rounded-full px-3 font-medium"><IndianRupee className="h-3.5 w-3.5" />{onBill.doc ? `${onBill.doc.number} · ${onBill.doc.stage === "paid" ? "Paid" : onBill.doc.claim ? "Payment to confirm" : onBill.doc.stage === "draft" ? "Draft" : "Waiting for payment"}` : "Request payment"}</button>}</div>
      {onBill && !onBill.doc && m.status !== "done" && <p className="type-footnote mt-2 text-muted-foreground">Outside the included rounds, so you can bill it first.</p>}
    </div>);
  else body = (
    <div className={`leather w-[min(320px,100%)] rounded-[22px] p-5 text-ink-foreground ${tail}`}>
      <p className="type-caption opacity-70">{m.text}</p>
      {m.amount!==undefined && <p className="display-num mt-2 text-[30px] leading-none text-ink-foreground">{inr(m.amount)}</p>}
    </div>);

  const menu = edit && !editing && !m.pending && (
    <MessageMenu align={me ? "right" : "left"} text={m.attachment || m.locked ? undefined : m.text}
      onEdit={edit.canEdit && !m.attachment && !m.locked ? () => setEditing(true) : undefined} onDelete={edit.onDelete} />);
  return (
    <motion.div layout="position" {...enter} className={`group/msg ${first ? "mt-5" : "mt-1"}`}>
      <div className={`flex items-end gap-1.5 sm:gap-2 ${me ? "justify-end" : ""}`}>
        {!me && (last ? <Avatar t={t} size={32} /> : <span aria-hidden className="w-8 shrink-0" />)}
        {me && menu}
        <div className={`flex min-w-0 transition-opacity duration-300 ${editing ? "w-full max-w-[620px]" : "max-w-[min(620px,82%)] sm:max-w-[min(620px,75%)]"} ${me ? "justify-end" : ""} ${m.pending ? "opacity-60" : ""}`}>{body}</div>
        {!me && menu}
      </div>
      {last && !editing && <p className={`type-footnote mt-1.5 flex items-center gap-1 text-muted-foreground ${me ? "justify-end pr-1" : "pl-11"}`}>{m.author && me && m.author+" · "}{m.pending ? "Sending…" : m.time}{me && (m.pending ? <Clock className="h-3.5 w-3.5" /> : <CheckCheck className="h-3.5 w-3.5 text-primary" />)}</p>}
    </motion.div>);
}

type LocalChange = { op: "edit"; id: string; text: string } | { op: "delete"; id: string };
function Conversation({ t, tab, onBack, onSend, onToggle, onBill, onLocal, chat, live = false, full = false }: {onBill?: ((m: ChatMsg) => Bill | undefined) | undefined; chat:ReturnType<typeof useLiveChat>; live?: boolean; full?: boolean; t: Thread; tab: Tab; onBack: () => void; onSend: (k: ChatKind, text: string) => void; onToggle: (id: string) => void; onLocal?: ((c: LocalChange) => void) | undefined }) {
  const [view, setView] = useState<Tab>(tab);
  const [menu, setMenu] = useState(false);
  const [kind, setKind] = useState<ChatKind>(tab === "all" ? "normal" : tab);
  const [text, setText] = useState("");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { setView(tab); setKind(tab === "all" ? "normal" : tab); }, [tab, t.id]);
  const msgs = view === "all" ? t.messages : t.messages.filter((m) => m.kind === view);
  const note = noticeIndex(msgs);
  const sealed = live && !isDemo(); // sample chats aren't encrypted, so they don't say so
  const loading = chat.loading;
  const arrived = useArrivals(t.messages.map((m) => m.id), !loading);
  const newest = msgs.at(-1);
  useStickToBottom(box, newest?.id, !loading, newest?.from === "me");
  // Your own messages get the "…" menu: in a live chat the ones you wrote, on /demo all of "me".
  const mine = useMemo(() => new Set(chat.messages.filter((r) => r.mine && !r.pending).map((r) => r.id)), [chat.messages]);
  const editFor = (m: ChatMsg): Edit | undefined => {
    const run = chat.run;
    if (run) return mine.has(m.id) ? { canEdit: true, onEdit: (text) => void run({ op: "edit", id: m.id, text }), onDelete: () => void run({ op: "delete", id: m.id }) } : undefined;
    if (onLocal && m.from === "me") return { canEdit: true, onEdit: (text) => onLocal({ op: "edit", id: m.id, text }), onDelete: () => { onLocal({ op: "delete", id: m.id }); playSound("delete"); } };
    return undefined;
  };
  const openRev = t.messages.filter((m) => m.kind === "revision" && m.status === "open").length;
  const send = () => { if (!text.trim()) return; onSend(kind, text.trim()); if (!live) playSound("message-sent"); setText(""); };
  // A run ends when the sender changes or a project update breaks the flow.
  const sameRun = (a?: ChatMsg, b?: ChatMsg) => !!a && !!b && a.from === b.from && a.kind !== "update" && b.kind !== "update";

  return (
    <motion.section key={t.id} initial={full ? false : { opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ type: "spring", stiffness: 300, damping: 32 }}
      className={`flex h-full min-h-0 flex-col overflow-hidden bg-pane ${full ? "" : "rounded-[30px] shadow-[0_0_0_1px_var(--hairline),0_20px_40px_-30px_oklch(0.2_0_0/0.14)]"}`}>
      <header className="flex min-h-[72px] items-center gap-3 border-b border-foreground/[0.06] bg-surface px-4 py-3 sm:px-6">
        <button onClick={onBack} aria-label="Back to chats" className={`gloss-btn grid h-10 w-10 shrink-0 place-items-center rounded-full ${full ? "" : "lg:hidden"}`}><ArrowLeft className="h-4 w-4" /></button>
        <Avatar t={t} size={44} />
        <div className="min-w-0 flex-1"><p className="type-headline truncate">{t.name}</p><p className="type-footnote truncate text-muted-foreground">{t.online ? <><span className="text-primary">Online</span> · </> : ""}{t.company} · {t.project}</p></div>
        {openRev > 0 && <span className="tag tag-peach type-footnote hidden rounded-full px-3 py-1.5 font-medium sm:inline">{openRev} open revision{openRev > 1 ? "s" : ""}</span>}
        <div className="relative">
          <button onClick={() => setMenu((v) => !v)} aria-expanded={menu} className="capsule type-subhead flex h-10 items-center gap-1.5 rounded-full px-4 font-medium">{kindMeta[view].label}<motion.span animate={{ rotate: menu ? 180 : 0 }}><ChevronDown className="h-4 w-4" /></motion.span></button>
          <AnimatePresence>{menu && (
            <motion.ul {...menuMotion}
              className="menu-glass menu-rows absolute right-0 top-12 z-20 w-64 origin-top-right rounded-[28px] p-2.5">
              {tabs.map((k) => {
                const n = k === "all" ? t.messages.length : t.messages.filter((m) => m.kind === k).length;
                return <li key={k}><button onClick={() => { setView(k); setMenu(false); }} className={`flex min-h-11 w-full items-center gap-3 rounded-[18px] px-2.5 py-2 text-left hover:bg-muted/70 ${view === k ? "bg-muted/70" : ""}`}>
                  <span className="gloss-btn grid h-8 w-8 shrink-0 place-items-center rounded-full">{k === "all" ? <MessageCircle className="h-3.5 w-3.5" /> : (() => { const I = kIcon[k]; return <I className="h-3.5 w-3.5" />; })()}</span>
                  <span className="min-w-0 flex-1"><b className="type-subhead block font-medium">{kindMeta[k].label}</b><span className="type-footnote block truncate text-muted-foreground">{kindMeta[k].hint}</span></span>
                  <span className="type-footnote text-muted-foreground">{n}</span></button></li>;
              })}
            </motion.ul>
          )}</AnimatePresence>
        </div>
      </header>
      <div className="relative min-h-0 flex-1">
        <div ref={box} data-chat-scroll className="h-full overflow-y-auto overscroll-contain px-3 pb-6 pt-2 sm:px-6 lg:px-8">
          {!loading && (
            <motion.div {...threadReveal}>
              {chat.older && <button type="button" onClick={() => void chat.older?.()} className="capsule type-footnote mx-auto mt-3 flex h-8 items-center rounded-full px-3.5 font-medium">Load earlier messages</button>}
              {msgs.length > 0 && <p className="type-caption mx-auto mt-4 w-fit rounded-full bg-surface-2 px-3 py-1 text-muted-foreground shadow-soft">{msgs[0]?.day ?? "Today"}</p>}
              {sealed && note.at === 0 && <EncryptionNotice chat={t.id} portal={false} other={t.name} />}
              {msgs.map((m, i) => <div key={m.id}>{i>0 && m.day && m.day!==msgs[i-1]?.day && <p className="type-caption my-6 text-center text-muted-foreground">{m.day}</p>}{sealed && i > 0 && note.at === i && <EncryptionNotice chat={t.id} portal={false} other={t.name} since />}<Bubble m={m} t={t} onBill={onBill?.(m)} arrived={arrived(m.id)} edit={editFor(m)} first={!sameRun(msgs[i - 1], m)} last={!sameRun(m, msgs[i + 1])} onToggle={() => onToggle(m.id)} /></div>)}
              {sealed && msgs.length > 0 && note.at === msgs.length && <EncryptionNotice chat={t.id} portal={false} other={t.name} since />}
              {!msgs.length && <p className="type-subhead py-12 text-center text-muted-foreground">{view === "all" ? `No messages with ${t.name.split(" ")[0]} yet. Say hello.` : `No ${kindMeta[view].label.toLowerCase()} with ${t.name.split(" ")[0]} yet.`}</p>}
            </motion.div>
          )}
        </div>
        <AnimatePresence>{loading && (
          <motion.div key="loading" initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.22 } }} className="absolute inset-0 bg-pane"><ChatSkeleton /></motion.div>
        )}</AnimatePresence>
      </div>
      <ChatProblem error={chat.error} retry={chat.retry} />
      <div className={full ? "pb-[env(safe-area-inset-bottom)]" : "contents"}>
      <Composer upload={chat.upload} value={text} onChange={setText} onSend={send} label={`Message ${t.name}`}
        placeholder={kind === "normal" ? `Message ${t.name.split(" ")[0]}…` : kind === "revision" ? "Describe the change that was requested…" : "Share how the project is going…"}
        tools={(["normal", "revision", "update"] as ChatKind[]).map((k) => { const I = kIcon[k]; return (
          <ComposerChip key={k} on={kind === k} onClick={() => setKind(k)} icon={<I className="h-3.5 w-3.5" />}>{k === "normal" ? "Message" : k === "revision" ? "Log revision" : "Share update"}</ComposerChip>); })} />
      </div>
    </motion.section>
  );
}

/** A chat list preview: the last message opened, or "Encrypted message" until this browser has its key. */
async function preview(clientId: string, last: LiveRow): Promise<LiveRow & { sealed?: boolean }> {
  const o = await openMessage(clientId, false, last.id, last.text, { fetchKeys: false });
  return { ...last, text: o.payload?.t ?? "Encrypted message", sealed: o.sealed };
}

export function ChatsPage({ top }: { top: ReactNode }) {
  const demo = useWorkspaceData().threads;
  const clients=useClientsWithProjects();
  const sample=isDemo();
  const live=usesServerData()||sample;
  const seed:Thread[]=live?clients.map(c=>({id:c.id,name:c.name,company:c.company,project:c.project?.name??"Client",tint:c.tint,unread:0,messages:[]})):demo;
  const [threads, setThreads] = useState<Thread[]>(seed);
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(seed[0]?.id ?? null);
  const chat=useLiveChat(live?openId:null);
  useEffect(()=>{
    if(live && openId) setThreads(ts=>ts.map(t=>t.id===openId?{...t,messages:chat.messages.map(m=>asChat(m,false,openId))}:t));
  },[live,openId,chat.messages]);
  const [mobileOpen, setMobileOpen] = useState(false);
  // Phones: the list stays and the thread slides over it full-screen. Tablets: the thread replaces the list.
  const phone = useIsPhone();
  const cover = mobileOpen && !phone;
  // Live: the list shows a skeleton until the first inbox (last message, unread, pins) is in.
  const [listReady, setListReady] = useState(!live||sample);
  const lastSeq=[...chat.messages].reverse().find(m=>!m.pending)?.seq;
  useEffect(()=>{
    if(!live||sample) return;
    let stopped=false;
    async function sync(){
      if(document.hidden) return;
      const read=openId&&lastSeq&&(mobileOpen||window.matchMedia("(min-width:1024px)").matches);
      const inbox=await inboxAction(read?{id:openId!,seen:lastSeq!}:{}).catch(()=>null);
      // Last messages arrive sealed: open them with the keys this browser holds.
      const lasts:Record<string,ChatMsg>={};
      if(inbox){
        await keepChatKeys();
        await Promise.all(Object.entries(inbox).map(async([id,row])=>{if(row.last)lasts[id]=asChat(await preview(id,row.last));}));
      }
      if(stopped)return;
      setListReady(true);
      if(!inbox)return;
      setThreads(ts=>ts.map(t=>{
        const row=inbox[t.id];
        if(!row)return t;
        return {...t,pinned:row.pinned,unread:row.unread,messages:t.id===openId?t.messages:lasts[t.id]?[lasts[t.id]!]:[]};
      }));
    }
    const timer=setTimeout(sync,400);
    const interval=setInterval(sync,15000);
    return ()=>{stopped=true;clearTimeout(timer);clearInterval(interval);};
  },[live,sample,openId,lastSeq,mobileOpen]);
  // The demo's inbox comes from the same sample conversations its client portal writes to.
  const samples=demoChats.use();
  useEffect(()=>{
    if(!sample) return;
    if(openId&&lastSeq&&(mobileOpen||window.matchMedia("(min-width:1024px)").matches)) demoSeen(openId,"studio");
    setThreads(ts=>clients.map(c=>{
      const old=ts.find(t=>t.id===c.id);
      return {id:c.id,name:c.name,company:c.company,project:c.project?.name??"Client",tint:c.tint,pinned:!!samples[c.id]?.pinned,unread:demoUnread(samples,c.id,"studio"),
        messages:c.id===openId&&old?old.messages:demoMessages(samples,c.id,false).map(m=>asChat(m,false,c.id))};
    }));
  },[sample,samples,clients,openId,lastSeq,mobileOpen]);
  const {actor}=useAccess();
  const projects=projectsStore.use();
  const trail = usePipeline();
  const about=openId?clientProject(openId,projects):undefined;
  const [tip, setTip] = useState(true);

  const counts = useMemo(() => Object.fromEntries(tabs.map((t) => [t, t === "all" ? threads.reduce((s, x) => s + x.unread, 0) : threads.reduce((s, x) => s + x.messages.filter((m) => m.kind === t && (t !== "revision" || m.status === "open")).length, 0)])) as Record<Tab, number>, [threads]);
  const list = useMemo(() => threads
    .filter((t) => (tab === "all" || t.messages.some((m) => m.kind === tab)) && `${t.name} ${t.company} ${t.project}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.unread - a.unread), [threads, tab, q]);
  // ?chat=<client id> (from a document's payment proof) opens that conversation.
  const wanted = useSearchParams().get("chat");
  useEffect(() => { if (wanted && threads.some((t) => t.id === wanted)) { setOpenId(wanted); setMobileOpen(true); } }, [wanted, threads.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const open = threads.find((t) => t.id === openId);
  const patch = (id: string, f: (t: Thread) => Thread) => setThreads((ts) => ts.map((t) => (t.id === id ? f(t) : t)));
  // Finishing a change uses one of the included rounds; reopening it gives the round back.
  const resolve = (id: string) => {
    const m = chat.messages.find((x) => x.id === id);
    if (!m || !chat.run) return;
    void chat.run({ op: "resolve", id, done: !m.done });
    if (about && canEditProject(actor, about)) countRound(about.id, m.done ? -1 : 1);
  };
  const bill = (m: ChatMsg) => (live && open && about && m.kind === "revision" && m.from === "them" && (roundsUsed(about) || m.text.startsWith("Extra round"))
    ? extraBill(open, about, m) : undefined);
  /** The first extra round goes with the first "Extra revision round" invoice, and so on, so no round is billed twice. */
  const extraBill = (t: Thread, p: ProjectFull, m: ChatMsg): Bill => {
    const nth = t.messages.filter((x) => x.kind === "revision" && x.from === "them" && x.text.startsWith("Extra round")).findIndex((x) => x.id === m.id);
    const doc = nth < 0 ? undefined : trail.docs.filter((d) => d.kind === "invoice" && d.projectId === p.id && d.title.startsWith("Extra revision round") && d.stage !== "void").sort((a, b) => a.created.localeCompare(b.created))[nth];
    return doc ? { doc, run: () => docOpener.open(doc.id) } : { run: () => quickPay.open(t.id, { what: "Extra revision round", amount: p.commitments.extraRevisionRate, projectId: p.id }) };
  };
  const convo = (full: boolean) => open && <Conversation chat={chat} live={live} key={open.id} t={open} tab={tab} onBill={bill} onBack={() => setMobileOpen(false)}
            onSend={(k, text) => live ? void chat.send(text,k) : patch(open.id, (x) => ({ ...x, messages: [...x.messages, { id: `m${Date.now()}`, from: "me", kind: k, text, time: now(), ...(k === "revision" ? { status: "open" as const, round: x.messages.filter((m) => m.kind === "revision").reduce((r, m) => Math.max(r, m.round ?? 0), 0) + 1 } : {}) }] }))}
            onLocal={live ? undefined : (c) => patch(open.id, (x) => ({ ...x, messages: c.op === "delete" ? x.messages.filter((m) => m.id !== c.id) : x.messages.map((m) => (m.id === c.id ? { ...m, text: c.text } : m)) }))}
            onToggle={(id) => live ? resolve(id) : patch(open.id, (x) => ({ ...x, messages: x.messages.map((m) => (m.id === id ? { ...m, status: m.status === "done" ? "open" : "done" } : m)) }))} full={full} />;

  return (
    <>
      {top}
      <div className={cover ? "hidden lg:block" : undefined}><SectionHead eyebrow="Conversations" title="Chats" sub={`${counts.all} unread · ${counts.revision} open revision${counts.revision === 1 ? "" : "s"} · talk, revisions, updates and payments in one place`} /></div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:h-[calc(100dvh-clamp(240px,9vw+130px,340px))] lg:min-h-[560px] lg:grid-cols-[minmax(0,1fr)_clamp(340px,25vw,460px)]">
        <aside className={`min-h-0 flex-col lg:order-2 ${cover ? "hidden lg:flex" : "flex"}`}>
          <FolderTabs value={tab} onChange={setTab} counts={counts} />
          <div className="flex min-h-0 flex-1 flex-col rounded-[28px] bg-background p-3 shadow-soft">
            <SearchBox value={q} onChange={setQ} label="Search chats" placeholder="Search people or projects" suggestions={threads.flatMap((t) => [{ label: t.name, hint: t.company }, ...(t.project ? [{ label: t.project, hint: t.company }] : [])])} />
            <p className="type-caption px-3 pb-2 pt-4 text-muted-foreground">{kindMeta[tab].hint}</p>
            <AnimatePresence>{tip && (
              <motion.div exit={{ opacity: 0, height: 0 }} className="type-footnote mx-1 mb-3 flex items-center gap-2 rounded-[16px] bg-muted/60 px-3 py-2.5 text-muted-foreground">
                <span className="anim-nudge-left inline-block">←</span><span className="flex-1">Swipe a chat left to pin it or mark it read.</span>
                <button onClick={() => setTip(false)} aria-label="Dismiss tip" className="-m-1.5 grid h-7 w-7 place-items-center rounded-full hover:bg-muted"><X className="h-3.5 w-3.5" /></button>
              </motion.div>
            )}</AnimatePresence>
            <ul className="-mx-1 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-1 pb-2 pt-0.5">
              {!listReady && <ThreadsSkeleton />}
              {listReady && <AnimatePresence>
                {list.map((t, n) => <ThreadRow key={t.id} t={t} i={n} tab={tab} active={t.id === openId} onOpen={() => { setOpenId(t.id); setMobileOpen(true); patch(t.id, (x) => ({ ...x, unread: 0 })); }}
                  onPin={() => {if(sample)return demoPin(t.id,!t.pinned);if(live)void inboxAction({id:t.id,pin:!t.pinned});patch(t.id, (x) => ({ ...x, pinned: !x.pinned }));}} onRead={() => {if(sample)return demoSeen(t.id,"studio");if(live)void inboxAction({id:t.id,seen:Number.MAX_SAFE_INTEGER});patch(t.id, (x) => ({ ...x, unread: 0 }));}} />)}
              </AnimatePresence>}
              {listReady && !list.length && <li className="type-subhead py-12 text-center text-muted-foreground">No chats here.</li>}
            </ul>
          </div>
        </aside>
        {!phone && <div className={`min-h-0 lg:order-1 ${cover ? "block h-[calc(100dvh-180px)] min-h-[440px] lg:h-auto" : "hidden lg:block"}`}>
          {open ? convo(false)
            : <div className="type-subhead grid h-full place-items-center rounded-[30px] bg-pane text-muted-foreground">Pick a chat to start</div>}
        </div>}
      </div>
      <FullScreenChat open={phone && mobileOpen && !!open} label={open ? `Chat with ${open.name}` : "Chat"}>{open && convo(true)}</FullScreenChat>
    </>
  );
}
