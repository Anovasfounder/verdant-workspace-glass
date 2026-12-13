import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, Building2, ChevronRight, FileText, FolderKanban, IndianRupee, KeyRound, Lightbulb, Mail, MapPin, MessageCircle, Phone, Plus, Search, Send, StickyNote, X } from "lucide-react";
import { Layer, Pager, SectionHead, Segmented, Toast } from "./Widgets";
import { paginate } from "@/data/pipeline";
import { PortalLinkPanel } from "./ClientAccess";
import { ClientForm, PortalSettings } from "./ClientForm";
import { intent } from "./Forms";
import { addClient, deleteClient, updateClient } from "@/lib/data-actions";
import { useClientsWithProjects,useSignedInMember,useSession } from "@/lib/session";
import { useWorkspaceData } from "@/data/workspace";
import { statusLabel, type ClientProfile, type ClientStatus } from "@/data/clients";
import { reveal, tabSwap } from "./reveal";

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
const initials = (s: string) => s.split(" ").map((w) => w[0]).slice(0, 2).join("");
const ease = [0.22, 1, 0.36, 1] as const;

function Avatar({ name, size = 36, ring = false }: { name: string; size?: number; ring?: boolean }) {
  return (
    <span style={{ width: size, height: size, fontSize: size * 0.36 }}
      className={`metal grid shrink-0 place-items-center rounded-full font-semibold text-foreground/80 ${ring ? "ring-2 ring-background" : ""}`}>{initials(name)}</span>
  );
}

function Insight({ clients }: { clients: ClientProfile[] }) {
  const due = clients.reduce((s, c) => s + c.outstanding, 0);
  const late = useWorkspaceData().money.requests.find((r) => r.status === "overdue");
  const tip = late ? `${late.client}'s ${late.invoice} is overdue. A gentle nudge works best today.` : due ? "Send a friendly reminder before invoices fall due." : "Everyone is paid up.";
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease }} className="relative pt-7">
      <div aria-hidden className="absolute inset-x-4 top-0 flex justify-center gap-2 sm:inset-x-10 sm:gap-3">
        {clients.slice(0, 4).map((c, i) => (
          <motion.div key={c.id} initial={{ y: 20, rotate: 0 }} animate={{ y: 0, rotate: (i - 1.5) * 5 }} transition={{ delay: 0.15 + i * 0.05, ease }}
            className={`capsule h-16 w-24 shrink-0 rounded-[16px] px-3 py-2 text-[10px] text-muted-foreground sm:w-36 ${i === 3 ? "hidden sm:block" : ""}`}>
            <b className="block truncate text-[12px] text-foreground">{inr(c.billed)}</b><span className="block truncate">{c.company}</span>
          </motion.div>
        ))}
      </div>
      <div className="glass relative flex items-center gap-4 rounded-[32px] p-4 sm:p-5">
        <span className="gloss-btn grid h-12 w-12 shrink-0 place-items-center rounded-full"><Lightbulb className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold">Client insights</p>
          <p className="text-[13px] text-muted-foreground"><span className="font-semibold text-primary">{inr(due)}</span> is still with clients. {tip}</p>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
      </div>
    </motion.div>
  );
}

function ClientCard({ c, i, onOpen }: { c: ClientProfile; i: number; onOpen: (tab?: Tab) => void }) {
  return (
    <motion.article layout="position" {...reveal(i)}
      whileHover={{ y: -4 }} className="cursor-pointer glass group relative flex flex-col rounded-[32px] p-2.5">
      {/* Fills the card (grid rows stretch every card to the tallest), so an extra line such as the
          portal pill never pushes one card's footer lower than its neighbours'. */}
      <button onClick={() => onOpen()} className={`stat-card stat-${c.tint} relative flex flex-1 flex-col overflow-hidden rounded-[24px] p-4 text-left`}>
        <div className="flex w-full items-center gap-2.5">
          <Avatar name={c.company} size={34} />
          <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-semibold">{c.company}</p><p className="truncate text-[11px] text-muted-foreground">{c.name} · {c.city}</p></div>
          <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-medium ${c.status === "active" ? "capsule-done" : "capsule"}`}>{statusLabel[c.status]}</span>
        </div>
        {c.portal?.enabled && <p className="mt-2 flex w-fit items-center gap-1 rounded-full bg-background/60 px-2 py-0.5 text-[10.5px] font-medium text-muted-foreground"><KeyRound className="h-3 w-3" />Portal preferences saved</p>}
        <div className="my-auto w-full pt-5">
        <p className="mx-auto w-fit rounded-full bg-background/60 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Total billed</p>
        <p className="display-num mt-1 text-center text-[30px] leading-none">{inr(c.billed)}</p>
        <div className="mt-4 flex justify-center -space-x-2">
          {c.contacts.map((p, k) => (
            <motion.span key={p.name} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.2 + k * 0.06, type: "spring", stiffness: 400, damping: 20 }} title={`${p.name} · ${p.role}`}>
              <Avatar name={p.name} size={34} ring />
            </motion.span>
          ))}
        </div>
        </div>
      </button>
      <div className="px-2 pb-1 pt-3">
        <div className="flex items-center justify-between text-[11px] text-muted-foreground"><span>Latest</span><span>{c.updates[0]?.time}</span></div>
        <div className="mt-1.5 flex items-center gap-2.5">
          <span className="gloss-btn grid h-8 w-8 shrink-0 place-items-center rounded-full"><FolderKanban className="h-4 w-4" /></span>
          <p className="min-w-0 flex-1 truncate text-[12.5px] font-medium">{c.project ? `${c.project.name} · ${c.project.stage}` : "No project yet"}</p>
          <span className={`text-[12.5px] font-semibold ${c.outstanding ? "text-foreground" : "text-primary"}`}>{c.outstanding ? `${inr(c.outstanding)} due` : "All paid"}</span>
        </div>
        {c.project && <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted"><motion.div className="bg-progress h-full rounded-full" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} style={{ width: `${c.project.progress}%`, originX: 0 }} transition={{ delay: 0.3, duration: 0.8, ease }} /></div>}
        {!c.project && <div aria-hidden className="mt-2.5 h-1.5" />}{/* keeps the bar's room so cards line up */}
        <div className="mt-3 flex items-center gap-2">
          <button onClick={() => onOpen("chat")} aria-label="Chat" className="gloss-btn grid h-10 w-10 place-items-center rounded-full"><MessageCircle className="h-4 w-4" /></button>
          <a href={`mailto:${c.email}`} aria-label="Email" className="gloss-btn grid h-10 w-10 place-items-center rounded-full"><Mail className="h-4 w-4" /></a>
          <button onClick={() => onOpen("updates")} className="gloss-btn h-10 flex-1 rounded-full text-[12.5px] font-medium">Updates</button>
          <button onClick={() => onOpen()} className="flex h-10 flex-1 items-center justify-center gap-1 rounded-full bg-ink text-[12.5px] font-medium text-ink-foreground">Open <ArrowUpRight className="h-3.5 w-3.5" /></button>
        </div>
      </div>
    </motion.article>
  );
}

type Tab = "overview" | "chat" | "updates" | "portal";

function Node({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`capsule relative rounded-[20px] px-3.5 py-3 ${className}`}>{children}</div>;
}

function Overview({ c }: { c: ClientProfile }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        {[["Billed", inr(c.billed)], ["Due", inr(c.outstanding)], ["Since", c.since]].map(([k, v]) => (
          <div key={k} className="capsule @container min-w-0 rounded-[18px] px-3 py-2.5"><p className="text-[10.5px] text-muted-foreground">{k}</p><p className="display-num text-[16px]"><span className="block whitespace-nowrap text-[length:min(1em,19cqi)]">{v}</span></p></div>
        ))}
      </div>
      {/* flow map */}
      <div className="relative rounded-[24px] bg-muted/40 p-4 [background-image:radial-gradient(color-mix(in_oklab,var(--foreground)_10%,transparent)_1px,transparent_1px)] [background-size:16px_16px]">
        <Node className="mx-auto w-fit"><p className="text-[12.5px]"><span className="text-muted-foreground">Client:</span> <b className="font-semibold">{c.company}</b> <span className="ml-1 text-[10.5px] text-muted-foreground">since {c.since}</span></p></Node>
        <div className="mx-auto h-5 w-px bg-primary/50" />
        {c.project ? (
          <Node>
            <p className="text-[13px] font-semibold">Project: {c.project.name}</p>
            <p className="text-[11px] text-muted-foreground">{c.project.stage} · due {c.project.due}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">{c.tags.map((t) => <span key={t} className="rounded-full bg-[color-mix(in_oklab,var(--stat-peach)_60%,transparent)] px-2 py-0.5 text-[10.5px]">{t}</span>)}</div>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted"><motion.div className="bg-progress h-full" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} style={{ width: `${c.project.progress}%`, originX: 0 }} transition={{ duration: 0.8, ease }} /></div>
          </Node>
        ) : <Node><p className="text-[12.5px] text-muted-foreground">No project yet — send a proposal from Tools.</p></Node>}
        <div className="mx-auto h-5 w-px bg-primary/50" />
        <p className="mx-auto w-fit rounded-full bg-background px-2.5 py-0.5 text-[10.5px] text-muted-foreground">People</p>
        <div className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
          {c.contacts.map((p, k) => (
            <motion.div key={p.name} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + k * 0.06 }}>
              <Node className="flex items-center gap-2.5"><Avatar name={p.name} size={32} /><div><p className="text-[12.5px] font-semibold">{p.name}</p><p className="text-[11px] text-muted-foreground">{p.role}</p></div></Node>
            </motion.div>
          ))}
        </div>
      </div>
      <div className="grid gap-2 text-[12.5px]">
        {[[Mail, c.email], [Phone, c.phone], [MapPin, c.city]].map(([I, v], k) => {
          const Ico = I as typeof Mail;
          return <div key={k} className="capsule flex items-center gap-2.5 rounded-full px-3 py-2"><Ico className="h-4 w-4 text-muted-foreground" />{v as string}</div>;
        })}
        {c.details && (c.details.gstin || c.details.address.line) && <div className="capsule flex gap-2.5 rounded-[18px] px-3 py-2.5"><Building2 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /><span>{[c.details.gstin && `GSTIN ${c.details.gstin}`, [c.details.address.line, c.details.address.city, c.details.address.state, c.details.address.pin].filter(Boolean).join(", "), `${c.details.currency} · ${c.details.paymentTerms}`].filter(Boolean).join(" · ")}</span></div>}
        <div className="capsule flex gap-2.5 rounded-[18px] px-3 py-2.5"><StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /><span>{c.notes}</span></div>
      </div>
    </div>
  );
}

import { Composer } from "./Composer";
import { Attachment } from "./Attachment";
import { inboxAction } from "@/app/actions/chat";
import { useLiveChat,asChat } from "@/lib/live-chat";
import { EncryptionNotice } from "./EncryptionNotice";
import { useHappenings } from "@/lib/activity-feed";
import { forClient } from "@/data/live-activity";
import { timeAgo } from "@/lib/dates";
import { usesServerData as cloudEnabled } from "@/lib/store";
import { DeleteButton } from "./DeleteButton";

function Chat({ c, onSend }: { c: ClientProfile; onSend: (t: string) => void }) {
  const [v, setV] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const live=cloudEnabled();
  const chat=useLiveChat(live?c.id:null);
  const seen = [...chat.messages].reverse().find((m) => !m.pending && m.client)?.seq;
  useEffect(() => {
    if (!live || !seen) return;
    const markRead = () => {
      if (!document.hidden) void inboxAction({ id: c.id, seen }).catch(() => null);
    };
    markRead();
    document.addEventListener("visibilitychange", markRead);
    return () => document.removeEventListener("visibilitychange", markRead);
  }, [live, c.id, seen]);
  const messages: (ClientProfile["chat"][number] & {attachment?:import("@/lib/attachments").DisplayAttachment;locked?:"waiting"|"broken"})[]=live?chat.messages.map(m=>asChat(m,false,c.id)):c.chat;
  const lastId=messages.at(-1)?.id;
  useEffect(()=>{end.current?.scrollIntoView({block:"end"});},[lastId]);
  const send = () => { if (!v.trim()) return; if(live) void chat.send(v.trim()); else onSend(v.trim()); setV(""); setTimeout(() => end.current?.scrollIntoView({ behavior: "smooth" }), 40); };
  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-2.5 overflow-y-auto pb-3">
        {live ? <EncryptionNotice chat={c.id} portal={false} other={c.name} compact /> : <p className="mx-auto w-fit rounded-full bg-muted px-2.5 py-0.5 text-[10.5px] text-muted-foreground">Chat with {c.name.split(" ")[0]}</p>}
        {chat.retry && <button onClick={chat.retry}>Retry change</button>}
        {chat.error && <p role="alert">{chat.error}</p>}
        {chat.older && <button onClick={chat.older}>Load earlier messages</button>}
        {messages.map((m) => (
          <motion.div key={m.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`flex ${m.from === "me" ? "justify-end" : ""}`}>
            <div className={`max-w-[80%] rounded-[20px] px-3.5 py-2 text-[13px] ${m.from === "me" ? "bg-ink text-ink-foreground" : "capsule"}`}>
              {m.attachment?<Attachment file={m.attachment}/>:m.locked?<i className="text-muted-foreground">{m.text}</i>:m.text}<span className={`ml-2 text-[10px] ${m.from === "me" ? "text-ink-foreground/60" : "text-muted-foreground"}`}>{m.time}</span>
            </div>
          </motion.div>
        ))}
        <div ref={end} />
      </div>
      {live?<Composer upload={chat.upload} value={v} onChange={setV} onSend={send} placeholder="Write a message…"/>:<form onSubmit={(e) => { e.preventDefault(); send(); }} className="capsule flex items-center gap-2 rounded-full p-1.5 pl-4">
        <input value={v} onChange={(e) => setV(e.target.value)} placeholder="Write a message…" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none" />
        <button aria-label="Send" className="bg-success grid h-9 w-9 place-items-center rounded-full text-primary-foreground"><Send className="h-4 w-4" /></button>
      </form>}
    </div>
  );
}

const kindIcon = { payment: IndianRupee, doc: FileText, project: FolderKanban, message: MessageCircle };

/**
 * The client's timeline, newest first. Live accounts: everything that happened with them
 * (documents sent, opened, signed, paid; changes asked; projects started; messages), from
 * the same feed as the bell. /demo and browser-only data: the client's saved updates.
 */
function Updates({ c }: { c: ClientProfile }) {
  const all = useHappenings();
  const live = cloudEnabled();
  const first = c.name.split(" ")[0] || c.company;
  const rows = live
    ? forClient(all, c.id).map((h) => ({ id: h.id, kind: h.kind, time: timeAgo(h.at), byClient: h.byClient,
        text: h.id.startsWith("upd-") ? h.verb.charAt(0).toUpperCase() + h.verb.slice(1) : `${h.byClient ? first : h.subject} ${h.verb}` }))
    : c.updates.map((u) => ({ id: u.id, kind: u.kind, time: u.time, byClient: false, text: u.text }));
  if (!rows.length) return (
    <div className="capsule rounded-[20px] px-4 py-8 text-center">
      <p className="text-[13.5px] font-medium">Nothing here yet</p>
      <p className="mt-1 text-[12.5px] text-muted-foreground">Documents you send, what {first} opens, signs and pays, and new projects show up here.</p>
    </div>);
  return (
    <ol className="relative space-y-3 pl-5 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-border">
      {rows.map((u, k) => {
        const I = kindIcon[u.kind];
        return (
          <motion.li key={u.id} {...reveal(k)} className="relative">
            <span className={`absolute -left-5 top-4 h-3.5 w-3.5 rounded-full ring-4 ring-background ${u.byClient ? "bg-success" : "bg-muted-foreground/40"}`} />
            <div className="capsule flex items-center gap-3 rounded-[20px] px-3 py-2.5">
              <span className="metal grid h-8 w-8 shrink-0 place-items-center rounded-[10px]"><I className="h-4 w-4" /></span>
              <p className="min-w-0 flex-1 text-[13px]">{u.text}</p><span className="shrink-0 text-[11px] text-muted-foreground">{u.time}</span>
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}

/** Manage the local portal preferences for this client. */
function PortalTab({ c }: { c: ClientProfile }) {
  const p = c.portal ?? { enabled: false, email: c.email, permissions: ["projects", "documents", "payments", "messages", "revisions"] as const };
  const save = (next: NonNullable<ClientProfile["portal"]>) => void updateClient(c.id, { portal: next });
  return (
    <div className="space-y-3">
      <PortalLinkPanel c={c} />
      <PortalSettings value={{ ...p, permissions: [...p.permissions] }} onChange={save} who={{ clientId: c.id, name: c.name, company: c.company, city: c.city }} />
    </div>
  );
}

function Profile({ c, tab, setTab, onClose, onSend }: { c: ClientProfile; tab: Tab; setTab: (t: Tab) => void; onClose: () => void; onSend: (t: string) => void }) {
  const member=useSignedInMember();
  const solo=useSession()?.kind==='freelancer';
  return (
    <Layer onClose={onClose}>
    <motion.div className="modal-scrim fixed inset-0 z-[85] flex justify-end" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.aside role="dialog" aria-modal="true" aria-label={c.company} onClick={(e) => e.stopPropagation()} initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ type: "spring", stiffness: 360, damping: 34 }}
        className="modal-card m-2 flex w-full max-w-[480px] flex-col overflow-hidden rounded-[32px] sm:m-4">
        <div className={`stat-card stat-${c.tint} m-2 rounded-[26px] p-4`}>
          <div className="flex items-start gap-3">
            <Avatar name={c.company} size={48} />
            <div className="min-w-0 flex-1"><p className="text-[17px] font-semibold tracking-tight">{c.company}</p><p className="text-[12px] text-muted-foreground">{c.name} · {statusLabel[c.status]} client</p></div>
            <button onClick={onClose} aria-label="Close" className="gloss-btn grid h-9 w-9 place-items-center rounded-full"><X className="h-4 w-4" /></button>
          </div>
        </div>
        <div className="mx-4"><Segmented id="profile-tab" fill size="sm" value={tab} onChange={setTab}
          items={(["overview", "chat", "updates", "portal"] as Tab[]).map((t) => ({ id: t, label: `${t[0]!.toUpperCase()}${t.slice(1)}${t === "chat" && !cloudEnabled() ? ` · ${c.chat.length}` : ""}` }))} /></div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <AnimatePresence mode="wait">
            <motion.div key={tab} {...tabSwap} className="h-full">
              {tab === "overview" ? <><Overview c={c} />
              {cloudEnabled() && (solo||member?.role==="admin"||member?.role==="owner") && <div className="mt-5 flex justify-center"><DeleteButton onClick={()=>{
                if(confirm("Delete this client, their portal access and chat history? Linked projects must be removed first.")) void deleteClient(c.id).then(ok=>{if(ok)onClose();});
              }}>Delete client</DeleteButton></div>}</> : tab === "chat" ? <Chat c={c} onSend={onSend} /> : tab === "updates" ? <Updates c={c} /> : <PortalTab c={c} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.aside>
    </motion.div>
    </Layer>
  );
}

export function ClientsPage({ top }: { top: ReactNode }) {
  const list = useClientsWithProjects();
  const [toast, setToast] = useState<string | null>(null);
  const want = intent.use();
  const [filter, setFilter] = useState<"all" | ClientStatus>("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<{ id: string; tab: Tab } | null>(null);
  const [adding, setAdding] = useState(false);
  useEffect(() => { if (want === "new-client" && intent.take("new-client")) setAdding(true); }, [want]);
  const shown = useMemo(() => list.filter((c) => (filter === "all" || c.status === filter) && `${c.name} ${c.company}`.toLowerCase().includes(q.toLowerCase())), [list, filter, q]);
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [filter, q]);
  const { items: pageItems, page: at, pages } = paginate(shown, page, 12);
  const current = list.find((c) => c.id === open?.id);
  const send = (text: string) => current && void updateClient(current.id, { chat: [...current.chat, { id: crypto.randomUUID(), from: "me", text, time: "Now" }] });

  return (
    <>
      {top}
      <SectionHead eyebrow="People" title="Clients" sub={(() => { const n = list.filter((c) => c.status === "lead").length; const k = list.length - n; return list.length ? `${k} client${k === 1 ? "" : "s"} · ${n} lead${n === 1 ? "" : "s"}` : "No clients yet. Add your first one to share a portal with them."; })()}
        right={<button onClick={() => setAdding(true)} className="flex h-11 items-center gap-1.5 rounded-full bg-ink px-5 text-[13px] font-medium text-ink-foreground transition-transform hover:scale-[1.03] active:scale-95"><Plus className="h-4 w-4" /> Add client</button>} />
      <Insight clients={list} />
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Segmented id="clients" value={filter} onChange={setFilter} items={(["all", "active", "lead", "past"] as const).map((x) => ({ id: x, label: x === "all" ? "All" : statusLabel[x] }))} />
        <label className="capsule flex h-11 min-w-[12rem] flex-1 items-center gap-2 rounded-full px-4 sm:max-w-xs"><Search className="h-4 w-4 shrink-0 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clients" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none" /></label>
      </div>
      <div key={filter} className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <AnimatePresence>{pageItems.map((c, i) => <ClientCard key={c.id} c={c} i={i} onOpen={(tab = "overview") => setOpen({ id: c.id, tab })} />)}</AnimatePresence>
        <motion.button layout="position" {...reveal(shown.length)} onClick={() => setAdding(true)} className="glass flex min-h-64 flex-col items-center justify-center gap-3 rounded-[32px] text-muted-foreground transition-colors hover:text-foreground">
          <span className="ink-ball grid h-12 w-12 place-items-center rounded-full text-ink-foreground"><Plus className="h-5 w-5" /></span><span className="text-[13px] font-medium">Add a new client</span>
        </motion.button>
      </div>
      <Pager page={at} pages={pages} onChange={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="mt-6" />
      {!shown.length && <p className="mt-6 text-center text-[13px] text-muted-foreground">No clients match. Try another filter.</p>}
      <AnimatePresence>
        {current && open && <Profile key="p" c={current} tab={open.tab} setTab={(tab) => setOpen({ id: current.id, tab })} onClose={() => setOpen(null)} onSend={send} />}
        {adding && <ClientForm key="a" onClose={() => setAdding(false)} onAdd={async (c) => { setAdding(false); if (await addClient(c)) { setToast(`${c.company} added`); setOpen({ id: c.id, tab: "overview" }); } }} />}
      </AnimatePresence>
      <Toast msg={toast} onDone={() => setToast(null)} />
    </>
  );
}
