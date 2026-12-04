import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, ChevronRight, FileText, FolderKanban, IndianRupee, Lightbulb, Mail, MapPin, MessageCircle, Phone, Plus, Search, Send, StickyNote, UserPlus, X } from "lucide-react";
import { Layer } from "./Widgets";
import { clientProfiles, statusLabel, type ClientProfile, type ClientStatus } from "@/data/clients";
import type { Tint } from "@/data/home";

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
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease }} className="relative pt-7">
      <div aria-hidden className="absolute inset-x-10 top-0 flex justify-center gap-3">
        {clients.slice(0, 4).map((c, i) => (
          <motion.div key={c.id} initial={{ y: 20, rotate: 0 }} animate={{ y: 0, rotate: (i - 1.5) * 5 }} transition={{ delay: 0.15 + i * 0.05, ease }}
            className="capsule h-16 w-28 rounded-[16px] px-3 py-2 text-[10px] text-muted-foreground sm:w-36">
            <b className="block text-[12px] text-foreground">{inr(c.billed)}</b>{c.company}
          </motion.div>
        ))}
      </div>
      <div className="glass relative flex items-center gap-4 rounded-[32px] p-4 sm:p-5">
        <span className="gloss-btn grid h-12 w-12 shrink-0 place-items-center rounded-full"><Lightbulb className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold">Client insights</p>
          <p className="text-[13px] text-muted-foreground"><span className="font-semibold text-primary">{inr(due)}</span> is still with clients. Asha's invoice is 5 days late — a gentle nudge works best today.</p>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
      </div>
    </motion.div>
  );
}

function ClientCard({ c, i, onOpen }: { c: ClientProfile; i: number; onOpen: (tab?: Tab) => void }) {
  return (
    <motion.article layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ delay: i * 0.04, duration: 0.4, ease }}
      whileHover={{ y: -4 }} className="glass group relative flex flex-col rounded-[32px] p-2.5">
      <button onClick={() => onOpen()} className={`stat-card stat-${c.tint} relative overflow-hidden rounded-[24px] p-4 text-left`}>
        <div className="flex items-center gap-2.5">
          <Avatar name={c.company} size={34} />
          <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-semibold">{c.company}</p><p className="truncate text-[11px] text-muted-foreground">{c.name} · {c.city}</p></div>
          <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-medium ${c.status === "active" ? "capsule-done" : "capsule"}`}>{statusLabel[c.status]}</span>
        </div>
        <p className="mx-auto mt-5 w-fit rounded-full bg-background/60 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Total billed</p>
        <p className="display-num mt-1 text-center text-[30px] leading-none">{inr(c.billed)}</p>
        <div className="mt-4 flex justify-center -space-x-2">
          {c.contacts.map((p, k) => (
            <motion.span key={p.name} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.2 + k * 0.06, type: "spring", stiffness: 400, damping: 20 }} title={`${p.name} · ${p.role}`}>
              <Avatar name={p.name} size={34} ring />
            </motion.span>
          ))}
        </div>
      </button>
      <div className="px-2 pb-1 pt-3">
        <div className="flex items-center justify-between text-[11px] text-muted-foreground"><span>Latest</span><span>{c.updates[0]?.time}</span></div>
        <div className="mt-1.5 flex items-center gap-2.5">
          <span className="gloss-btn grid h-8 w-8 shrink-0 place-items-center rounded-full"><FolderKanban className="h-4 w-4" /></span>
          <p className="min-w-0 flex-1 truncate text-[12.5px] font-medium">{c.project ? `${c.project.name} · ${c.project.stage}` : "No project yet"}</p>
          <span className={`text-[12.5px] font-semibold ${c.outstanding ? "text-foreground" : "text-primary"}`}>{c.outstanding ? `${inr(c.outstanding)} due` : "All paid"}</span>
        </div>
        {c.project && <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted"><motion.div className="bg-progress h-full rounded-full" initial={{ width: 0 }} animate={{ width: `${c.project.progress}%` }} transition={{ delay: 0.3, duration: 0.8, ease }} /></div>}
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

type Tab = "overview" | "chat" | "updates";

function Node({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`capsule relative rounded-[20px] px-3.5 py-3 ${className}`}>{children}</div>;
}

function Overview({ c }: { c: ClientProfile }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        {[["Billed", inr(c.billed)], ["Due", inr(c.outstanding)], ["Since", c.since]].map(([k, v]) => (
          <div key={k} className="capsule rounded-[18px] px-3 py-2.5"><p className="text-[10.5px] text-muted-foreground">{k}</p><p className="display-num text-[16px]">{v}</p></div>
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
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted"><motion.div className="bg-progress h-full" initial={{ width: 0 }} animate={{ width: `${c.project.progress}%` }} transition={{ duration: 0.8, ease }} /></div>
          </Node>
        ) : <Node><p className="text-[12.5px] text-muted-foreground">No project yet — send a proposal from Tools.</p></Node>}
        <div className="mx-auto h-5 w-px bg-primary/50" />
        <p className="mx-auto w-fit rounded-full bg-background px-2.5 py-0.5 text-[10.5px] text-muted-foreground">People</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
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
        <div className="capsule flex gap-2.5 rounded-[18px] px-3 py-2.5"><StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /><span>{c.notes}</span></div>
      </div>
    </div>
  );
}

function Chat({ c, onSend }: { c: ClientProfile; onSend: (t: string) => void }) {
  const [v, setV] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const send = () => { if (!v.trim()) return; onSend(v.trim()); setV(""); setTimeout(() => end.current?.scrollIntoView({ behavior: "smooth" }), 40); };
  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-2.5 overflow-y-auto pb-3">
        <p className="mx-auto w-fit rounded-full bg-muted px-2.5 py-0.5 text-[10.5px] text-muted-foreground">Chat with {c.name.split(" ")[0]}</p>
        {c.chat.map((m) => (
          <motion.div key={m.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`flex ${m.from === "me" ? "justify-end" : ""}`}>
            <div className={`max-w-[80%] rounded-[20px] px-3.5 py-2 text-[13px] ${m.from === "me" ? "bg-ink text-ink-foreground" : "capsule"}`}>
              {m.text}<span className={`ml-2 text-[10px] ${m.from === "me" ? "text-ink-foreground/60" : "text-muted-foreground"}`}>{m.time}</span>
            </div>
          </motion.div>
        ))}
        <div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="capsule flex items-center gap-2 rounded-full p-1.5 pl-4">
        <input value={v} onChange={(e) => setV(e.target.value)} placeholder="Write a message…" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none" />
        <button aria-label="Send" className="bg-success grid h-9 w-9 place-items-center rounded-full text-primary-foreground"><Send className="h-4 w-4" /></button>
      </form>
    </div>
  );
}

const kindIcon = { payment: IndianRupee, doc: FileText, project: FolderKanban, message: MessageCircle };

function Updates({ c }: { c: ClientProfile }) {
  return (
    <ol className="relative space-y-3 pl-5 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-border">
      {c.updates.map((u, k) => {
        const I = kindIcon[u.kind];
        return (
          <motion.li key={u.id} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: k * 0.05 }} className="relative">
            <span className="bg-success absolute -left-5 top-4 h-3.5 w-3.5 rounded-full ring-4 ring-background" />
            <div className="capsule flex items-center gap-3 rounded-[20px] px-3 py-2.5">
              <span className="metal grid h-8 w-8 place-items-center rounded-[10px]"><I className="h-4 w-4" /></span>
              <p className="min-w-0 flex-1 text-[13px]">{u.text}</p><span className="text-[11px] text-muted-foreground">{u.time}</span>
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}

function Profile({ c, tab, setTab, onClose, onSend }: { c: ClientProfile; tab: Tab; setTab: (t: Tab) => void; onClose: () => void; onSend: (t: string) => void }) {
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
        <div className="mx-4 flex gap-1 rounded-full bg-muted/70 p-1">
          {(["overview", "chat", "updates"] as Tab[]).map((t) => (
            <button key={t} onClick={() => setTab(t)} className="relative h-9 flex-1 rounded-full text-[12.5px] font-medium capitalize">
              {tab === t && <motion.span layoutId="profile-tab" className="gloss-btn absolute inset-0 rounded-full" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span className="relative">{t}{t === "chat" ? ` · ${c.chat.length}` : ""}</span>
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <AnimatePresence mode="wait">
            <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }} className="h-full">
              {tab === "overview" ? <Overview c={c} /> : tab === "chat" ? <Chat c={c} onSend={onSend} /> : <Updates c={c} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.aside>
    </motion.div>
    </Layer>
  );
}

const tints: Tint[] = ["mint", "lime", "peach", "rose"];

function AddClient({ onClose, onAdd }: { onClose: () => void; onAdd: (c: ClientProfile) => void }) {
  const [f, setF] = useState({ name: "", company: "", email: "", phone: "", city: "", status: "lead" as ClientStatus });
  const ok = f.name.trim() && f.company.trim();
  const field = (k: keyof typeof f, label: string, type = "text") => (
    <label className="block"><span className="text-[11px] text-muted-foreground">{label}</span>
      <input type={type} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="capsule mt-1 h-10 w-full rounded-full px-4 text-[13px] outline-none" /></label>
  );
  return (
    <Layer onClose={onClose}>
    <motion.div className="modal-scrim fixed inset-0 z-[85] grid place-items-end p-3 sm:place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.form role="dialog" aria-modal="true" aria-label="Add a client" onClick={(e) => e.stopPropagation()} initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 10, opacity: 0 }} transition={{ type: "spring", stiffness: 380, damping: 32 }}
        onSubmit={(e) => { e.preventDefault(); if (!ok) return; onAdd({ id: crypto.randomUUID(), ...f, tint: tints[Math.floor(Math.random() * 4)]!, since: "Nov 2026", billed: 0, outstanding: 0, contacts: [{ name: f.name, role: "Primary contact" }], tags: [statusLabel[f.status]], notes: "Added just now.", chat: [], updates: [{ id: "n", text: "Client profile created", time: "Just now", kind: "project" }] }); }}
        className="modal-card max-h-[90dvh] w-full max-w-[460px] space-y-3 overflow-y-auto rounded-[32px] p-5 [scrollbar-width:none]">
        <div className="flex items-center gap-3"><span className="ink-ball grid h-10 w-10 place-items-center rounded-full text-ink-foreground"><UserPlus className="h-4 w-4" /></span>
          <div className="flex-1"><p className="text-[15px] font-semibold">Add a client</p><p className="text-[12px] text-muted-foreground">You can invite them to their portal later.</p></div>
          <button type="button" onClick={onClose} aria-label="Close" className="gloss-btn grid h-9 w-9 place-items-center rounded-full"><X className="h-4 w-4" /></button></div>
        <div className="grid gap-3 sm:grid-cols-2">{field("name", "Contact name")}{field("company", "Company")}{field("email", "Email", "email")}{field("phone", "Phone")}</div>
        {field("city", "City")}
        <div className="flex gap-1 rounded-full bg-muted/70 p-1">
          {(["lead", "active"] as ClientStatus[]).map((s) => (
            <button type="button" key={s} onClick={() => setF({ ...f, status: s })} className="relative h-8 flex-1 rounded-full text-[12px] font-medium">
              {f.status === s && <motion.span layoutId="add-status" className="gloss-btn absolute inset-0 rounded-full" />}<span className="relative">{statusLabel[s]}</span></button>
          ))}
        </div>
        <button disabled={!ok} className="bg-success h-11 w-full rounded-full text-[13px] font-medium text-primary-foreground disabled:opacity-50">Save client</button>
      </motion.form>
    </motion.div>
    </Layer>
  );
}

export function ClientsPage({ top }: { top: ReactNode }) {
  const [list, setList] = useState(clientProfiles);
  const [filter, setFilter] = useState<"all" | ClientStatus>("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<{ id: string; tab: Tab } | null>(null);
  const [adding, setAdding] = useState(false);
  const shown = useMemo(() => list.filter((c) => (filter === "all" || c.status === filter) && `${c.name} ${c.company}`.toLowerCase().includes(q.toLowerCase())), [list, filter, q]);
  const current = list.find((c) => c.id === open?.id);
  const send = (text: string) => current && setList((l) => l.map((c) => c.id === current.id ? { ...c, chat: [...c.chat, { id: crypto.randomUUID(), from: "me", text, time: "Now" }] } : c));

  return (
    <>
      <div className="sticky-top">{top}</div>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-[12px] text-muted-foreground">{list.length} clients · {list.filter((c) => c.status === "lead").length} leads</p><h1 className="text-[26px] tracking-tight">Clients</h1></div>
        <button onClick={() => setAdding(true)} className="flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-[13px] font-medium text-ink-foreground transition-transform hover:scale-[1.03] active:scale-95"><Plus className="h-4 w-4" /> Add client</button>
      </div>
      <div className="mt-5"><Insight clients={list} /></div>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <div className="glass glass-thin flex gap-1 rounded-full p-1">
          {(["all", "active", "lead", "past"] as const).map((s) => (
            <button key={s} onClick={() => setFilter(s)} className={`relative h-9 rounded-full px-4 text-[12.5px] font-medium ${filter === s ? "text-ink-foreground" : ""}`}>
              {filter === s && <motion.span layoutId="client-filter" className="ink-ball absolute inset-0 rounded-full" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span className="relative">{s === "all" ? "All" : statusLabel[s]}</span>
            </button>
          ))}
        </div>
        <label className="capsule flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full px-4 sm:max-w-xs"><Search className="h-4 w-4 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clients" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none" /></label>
      </div>
      <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <AnimatePresence>{shown.map((c, i) => <ClientCard key={c.id} c={c} i={i} onOpen={(tab = "overview") => setOpen({ id: c.id, tab })} />)}</AnimatePresence>
        <motion.button layout onClick={() => setAdding(true)} className="glass flex min-h-64 flex-col items-center justify-center gap-3 rounded-[32px] text-muted-foreground transition-colors hover:text-foreground">
          <span className="ink-ball grid h-12 w-12 place-items-center rounded-full text-ink-foreground"><Plus className="h-5 w-5" /></span><span className="text-[13px] font-medium">Add a new client</span>
        </motion.button>
      </div>
      {!shown.length && <p className="mt-6 text-center text-[13px] text-muted-foreground">No clients match. Try another filter.</p>}
      <AnimatePresence>
        {current && open && <Profile key="p" c={current} tab={open.tab} setTab={(tab) => setOpen({ id: current.id, tab })} onClose={() => setOpen(null)} onSend={send} />}
        {adding && <AddClient key="a" onClose={() => setAdding(false)} onAdd={(c) => { setList((l) => [c, ...l]); setAdding(false); setOpen({ id: c.id, tab: "overview" }); }} />}
      </AnimatePresence>
    </>
  );
}
