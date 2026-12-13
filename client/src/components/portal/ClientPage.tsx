"use client";

// A client's own page. Opening a client from Clients fills the screen (no side drawer): a menu on
// the left (Overview, Projects, Payments, Documents, Chat, Activity, Portal) with a "Request a
// payment" card under it, the section in the middle, and the money at a glance on the right.
// Phones get the same sections as a strip under the header.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Activity, ArrowLeft, Building2, FileText, FolderKanban, IndianRupee, KeyRound, LayoutGrid, Mail, MapPin, MessageCircle, Phone, Plus, Send, StickyNote, X,
} from "lucide-react";
import { Layer, Segmented } from "./Widgets";
import { PortalLinkPanel } from "./ClientAccess";
import { PortalSettings } from "./ClientForm";
import { deleteClient, updateClient } from "@/lib/data-actions";
import { projectsStore, useSignedInMember, useSession } from "@/lib/session";
import { statusLabel, type ClientProfile } from "@/data/clients";
import { statusLabel as projectStatus } from "@/data/projects";
import { clientAction, docLabel, shortDate, totals, type PDoc } from "@/data/pipeline";
import { docOpener, useNow, usePipeline } from "@/lib/pipeline-store";
import { navigateSheet } from "@/lib/navigate-sheet";
import { reveal, tabSwap } from "./reveal";
import { DocSteps } from "./DocPaper";
import { quickPay } from "./QuickPayRequest";
import { useAccess } from "./Workspace";
import { Composer } from "./Composer";
import { Attachment } from "./Attachment";
import { inboxAction } from "@/app/actions/chat";
import { useLiveChat, asChat } from "@/lib/live-chat";
import { EncryptionNotice } from "./EncryptionNotice";
import { useHappenings } from "@/lib/activity-feed";
import { forClient } from "@/data/live-activity";
import { timeAgo } from "@/lib/dates";
import { usesServerData as cloudEnabled } from "@/lib/store";
import { DeleteButton } from "./DeleteButton";

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const initials = (s: string) => s.split(" ").map((w) => w[0]).slice(0, 2).join("");
const ease = [0.22, 1, 0.36, 1] as const;

export type ClientTab = "overview" | "projects" | "payments" | "documents" | "chat" | "updates" | "portal";

export function Avatar({ name, size = 36, ring = false }: { name: string; size?: number; ring?: boolean }) {
  return (
    <span style={{ width: size, height: size, fontSize: size * 0.36 }}
      className={`metal grid shrink-0 place-items-center rounded-full font-semibold text-foreground/80 ${ring ? "ring-2 ring-background" : ""}`}>{initials(name)}</span>
  );
}



function Node({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`capsule relative rounded-[20px] px-3.5 py-3 ${className}`}>{children}</div>;
}

function Overview({ c }: { c: ClientProfile }) {
  return (
    <div className="space-y-4">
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
        {c.details && (c.details.gstin || c.details.address.line) && <div className="capsule flex gap-2.5 rounded-[18px] px-3 py-2.5"><Building2 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /><span>{[c.details.gstin && `GSTIN ${c.details.gstin}`, [c.details.address.line, c.details.address.city, c.details.address.state, c.details.address.pin].filter(Boolean).join(", "), `${c.details.currency} · ${c.details.paymentTerms}`].filter(Boolean).join(" · ")}</span></div>}
        <div className="capsule flex gap-2.5 rounded-[18px] px-3 py-2.5"><StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /><span>{c.notes}</span></div>
      </div>
    </div>
  );
}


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

/* ---------- the client's documents, split into invoices and the rest ---------- */
function useClientDocs(c: ClientProfile) {
  const p = usePipeline();
  return useMemo(() => {
    const company = c.company.trim().toLowerCase();
    const mine = p.docs.filter((d) => d.stage !== "void" && (d.clientId ? d.clientId === c.id : d.client.trim().toLowerCase() === company));
    const invoices = mine.filter((d) => d.kind === "invoice");
    const sent = invoices.filter((d) => d.stage !== "draft");
    const paid = sent.filter((d) => d.stage === "paid").reduce((s, d) => s + totals(d).total, 0);
    const open = sent.filter((d) => clientAction(d) === "pay" || clientAction(d) === "waiting");
    const due = open.reduce((s, d) => s + totals(d).total, 0);
    return { invoices, others: mine.filter((d) => d.kind !== "invoice" && d.kind !== "receipt"), paid, due, open: open.length, billed: paid + due };
  }, [p.docs, c.id, c.company]);
}

function Empty({ title, sub, action }: { title: string; sub: string; action?: ReactNode }) {
  return (
    <div className="flex min-h-[180px] flex-col items-center justify-center rounded-[20px] border border-dashed border-border px-6 py-10 text-center">
      <p className="type-callout">{title}</p>
      <p className="type-subhead mt-1 max-w-[46ch] text-muted-foreground">{sub}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

function DocRows({ docs }: { docs: PDoc[] }) {
  const now = useNow();
  return (
    <ul className="flex flex-col">
      {docs.map((d, i) => (
        <motion.li key={d.id} {...reveal(i)} className="border-b border-border last:border-0">
          <button type="button" onClick={() => docOpener.open(d.id)} className="flex w-full items-center gap-3 rounded-[14px] px-2 py-3 text-left transition-colors hover:bg-foreground/[0.03]">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-foreground/[0.05]">{d.kind === "invoice" ? <IndianRupee className="h-4 w-4" /> : <FileText className="h-4 w-4" />}</span>
            <span className="min-w-0 flex-1">
              <span className="type-callout block truncate">{d.title}</span>
              <span className="type-footnote block text-muted-foreground">{docLabel(d)} · {d.number}{d.due && d.stage !== "paid" ? ` · due ${shortDate(d.due)}` : ""}</span>
            </span>
            <span className="hidden sm:block"><DocSteps d={d} now={now} /></span>
            {d.lines.length > 0 && <span className="type-callout w-24 shrink-0 text-right tabular-nums">{inr(totals(d).total)}</span>}
          </button>
        </motion.li>
      ))}
    </ul>
  );
}

function Payments({ c }: { c: ClientProfile }) {
  const m = useClientDocs(c);
  const { can } = useAccess();
  const bill = can("documents") || can("money");
  const ask = bill ? <button type="button" onClick={() => quickPay.open(c.id)} className="type-callout flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 font-medium text-ink-foreground"><Plus className="h-4 w-4" />Request a payment</button> : null;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="type-subhead text-muted-foreground">{m.invoices.length ? `${inr(m.paid)} paid · ${inr(m.due)} open` : `Nothing billed to ${c.company} yet.`}</p>
        {ask}
      </div>
      {m.invoices.length ? <DocRows docs={m.invoices} /> : <Empty title="No invoices yet" sub={`Bill ${c.name.split(" ")[0] || c.company} for a milestone or for extra work. They pay from their portal with the ways you pick.`} />}
    </div>
  );
}

function Documents({ c }: { c: ClientProfile }) {
  const m = useClientDocs(c);
  return m.others.length ? <DocRows docs={m.others} />
    : <Empty title="No documents yet" sub={`Proposals, contracts and NDAs for ${c.company} show up here.`}
        action={<button type="button" onClick={() => navigateSheet("documents", { replace: false })} className="type-callout gloss-btn flex h-10 items-center gap-1.5 rounded-full px-4 font-medium"><Plus className="h-4 w-4" />New document</button>} />;
}

function Projects({ c }: { c: ClientProfile }) {
  const all = projectsStore.use();
  const list = all.filter((p) => p.clientId === c.id && !p.archived);
  if (!list.length) return c.project ? (
    <div className="rounded-[20px] border border-border p-4">
      <p className="type-callout">{c.project.name}</p>
      <p className="type-footnote text-muted-foreground">{c.project.stage} · due {c.project.due}</p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="bg-progress h-full rounded-full" style={{ width: `${c.project.progress}%` }} /></div>
    </div>
  ) : <Empty title="No projects yet" sub={`Start a project for ${c.company} to track its stages, files and payments.`}
      action={<button type="button" onClick={() => navigateSheet("projects", { replace: false })} className="type-callout gloss-btn flex h-10 items-center gap-1.5 rounded-full px-4 font-medium"><Plus className="h-4 w-4" />New project</button>} />;
  return (
    <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
      {list.map((p, i) => (
        <motion.li key={p.id} {...reveal(i)}>
          <button type="button" onClick={() => navigateSheet("projects", { replace: false })} className="flex w-full flex-col rounded-[20px] border border-border p-4 text-left transition-colors hover:border-foreground/20">
            <span className="flex items-start justify-between gap-3">
              <span className="min-w-0"><span className="type-callout block truncate">{p.name}</span><span className="type-footnote block text-muted-foreground">{p.stage}{p.dueDate ? ` · due ${shortDate(p.dueDate)}` : ""}</span></span>
              <span className={`type-footnote shrink-0 rounded-full px-2.5 py-1 font-medium ${p.status === "completed" ? "capsule-done" : "capsule"}`}>{projectStatus[p.status]}</span>
            </span>
            <span className="mt-4 flex items-center gap-3">
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><motion.span className="bg-progress block h-full rounded-full" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} style={{ width: `${p.progress}%`, originX: 0 }} transition={{ duration: 0.8, ease }} /></span>
              <span className="type-footnote w-10 text-right tabular-nums text-muted-foreground">{p.progress}%</span>
            </span>
          </button>
        </motion.li>
      ))}
    </ul>
  );
}

/* ---------- right rail: the money and how to reach them ---------- */
function Rail({ c }: { c: ClientProfile }) {
  const m = useClientDocs(c);
  // Saved accounts count from the paper trail; older browser-only clients keep their own totals.
  const billed = m.invoices.length ? m.billed : c.billed;
  const due = m.invoices.length ? m.due : c.outstanding;
  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-[24px] border border-border p-5">
        {[[inr(billed), "billed"], [inr(due), due ? "still to come in" : "due"], [c.since, "client since"]].map(([v, k]) => (
          <p key={k} className="flex items-baseline gap-2 py-1.5"><span className="display-num text-[30px] leading-none">{v}</span><span className="type-subhead text-muted-foreground">{k}</span></p>
        ))}
      </section>
      <section className="rounded-[24px] border border-border p-5">
        <p className="type-headline">Contact</p>
        <ul className="mt-3 flex flex-col gap-2.5">
          {([[Mail, c.email, c.email ? `mailto:${c.email}` : ""], [Phone, c.phone, c.phone ? `tel:${c.phone.replace(/\s/g, "")}` : ""], [MapPin, c.city, ""]] as const).filter(([, v]) => v).map(([I, v, href]) => (
            <li key={v} className="type-subhead flex items-center gap-2.5"><I className="h-4 w-4 shrink-0 text-muted-foreground" />{href ? <a href={href} className="min-w-0 truncate hover:underline">{v}</a> : <span className="min-w-0 truncate">{v}</span>}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/* ---------- the page ---------- */
const menu: { id: ClientTab; label: string; Icon: typeof LayoutGrid }[] = [
  { id: "overview", label: "Overview", Icon: LayoutGrid },
  { id: "projects", label: "Projects", Icon: FolderKanban },
  { id: "payments", label: "Payments", Icon: IndianRupee },
  { id: "documents", label: "Documents", Icon: FileText },
  { id: "chat", label: "Chat", Icon: MessageCircle },
  { id: "updates", label: "Activity", Icon: Activity },
  { id: "portal", label: "Portal", Icon: KeyRound },
];
const heading: Record<ClientTab, (c: ClientProfile) => string> = {
  overview: (c) => c.company, projects: () => "Projects", payments: () => "Payments", documents: () => "Documents",
  chat: (c) => `Chat with ${c.name.split(" ")[0] || c.company}`, updates: () => "Activity", portal: () => "Client portal",
};

export function ClientPage({ c, tab, setTab, onClose, onSend }: { c: ClientProfile; tab: ClientTab; setTab: (t: ClientTab) => void; onClose: () => void; onSend: (t: string) => void }) {
  const member = useSignedInMember();
  const solo = useSession()?.kind === "freelancer";
  const { can } = useAccess();
  const bill = can("documents") || can("money");
  const m = useClientDocs(c);
  const main = useRef<HTMLDivElement>(null);
  useEffect(() => { main.current?.scrollTo({ top: 0 }); }, [tab]);
  const canDelete = cloudEnabled() && (solo || member?.role === "admin" || member?.role === "owner");
  const badge = (t: ClientTab) => (t === "payments" && m.open ? m.open : 0);
  const rail = tab !== "chat";

  return (
    <Layer onClose={onClose}>
      <motion.div role="dialog" aria-modal="true" aria-label={c.company} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.28, ease }}
        className="fixed inset-0 z-[85] flex bg-background">
        {/* Menu (tablet and up) */}
        <aside className="hidden w-[260px] shrink-0 flex-col gap-6 overflow-y-auto px-4 py-5 [scrollbar-width:none] md:flex">
          <button type="button" onClick={onClose} className="type-subhead -ml-1 flex w-fit items-center gap-1.5 rounded-full px-2 py-1.5 text-muted-foreground transition-colors hover:text-foreground"><ArrowLeft className="h-4 w-4" />All clients</button>
          <div className="flex items-center gap-3 px-1">
            <Avatar name={c.company} size={44} />
            <div className="min-w-0"><p className="type-headline truncate">{c.company}</p><p className="type-footnote truncate text-muted-foreground">{c.name} · {statusLabel[c.status]}</p></div>
          </div>
          <nav aria-label={`${c.company} sections`}>
            <ul className="flex flex-col gap-1">
              {menu.map(({ id, label, Icon }) => (
                <li key={id}>
                  <button type="button" onClick={() => setTab(id)} aria-current={tab === id ? "page" : undefined}
                    className={`type-callout flex h-11 w-full items-center gap-3 rounded-[12px] px-3 text-left transition-colors ${tab === id ? "bg-foreground/[0.07] font-medium text-foreground" : "text-foreground/75 hover:bg-foreground/[0.04] hover:text-foreground"}`}>
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    <span className="flex-1">{label}</span>
                    {badge(id) > 0 && <span className="type-footnote grid h-5 min-w-5 place-items-center rounded-full bg-foreground/[0.08] px-1.5 font-medium tabular-nums">{badge(id)}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex-1" />
          {bill && (
            <section className="rounded-[20px] border border-border bg-surface p-4">
              <p className="type-callout font-medium">Extra work?</p>
              <p className="type-footnote mt-1 text-muted-foreground">Bill {c.name.split(" ")[0] || c.company} in one step. They pay from their portal.</p>
              <button type="button" onClick={() => quickPay.open(c.id)} className="type-callout mt-3 flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-ink font-medium text-ink-foreground"><IndianRupee className="h-4 w-4" />Request a payment</button>
            </section>
          )}
          {canDelete && (
            <DeleteButton size="sm" onClick={() => {
              if (confirm("Delete this client, their portal access and chat history? Linked projects must be removed first.")) void deleteClient(c.id).then((ok) => { if (ok) onClose(); });
            }}>Delete client</DeleteButton>
          )}
        </aside>

        {/* Section */}
        <div className="flex min-w-0 flex-1 flex-col md:py-3 md:pr-3">
          <div ref={main} className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-surface [scrollbar-width:none] md:rounded-[28px] md:border md:border-border">
            {/* Phones: back, name, and the sections as a strip */}
            <div className="sticky top-0 z-[1] border-b border-border bg-surface/95 px-3 pb-3 pt-3 backdrop-blur md:hidden">
              <div className="flex items-center gap-2">
                <button type="button" onClick={onClose} aria-label="All clients" className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-muted"><ArrowLeft className="h-5 w-5" /></button>
                <Avatar name={c.company} size={32} />
                <p className="type-headline min-w-0 flex-1 truncate">{c.company}</p>
                {bill && <button type="button" onClick={() => quickPay.open(c.id)} aria-label="Request a payment" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-ink-foreground"><IndianRupee className="h-4 w-4" /></button>}
              </div>
              <Segmented id="client-page" size="sm" className="mt-3" value={tab} onChange={setTab} items={menu.map((x) => ({ id: x.id, label: x.label }))} />
            </div>
            <div className="flex min-h-0 flex-1 flex-col px-4 py-5 sm:px-8 sm:py-7">
              <header className="mb-6 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="type-title-2 truncate">{heading[tab](c)}</h2>
                  {tab === "overview" && <p className="type-subhead mt-1 text-muted-foreground">{c.name}{c.city ? ` · ${c.city}` : ""} · {statusLabel[c.status]} client since {c.since}</p>}
                </div>
                <button type="button" onClick={onClose} aria-label="Close" className="gloss-btn hidden h-10 w-10 shrink-0 place-items-center rounded-full md:grid"><X className="h-4 w-4" /></button>
              </header>
              <div className={`grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] gap-6 ${rail ? "xl:grid-cols-[minmax(0,1fr)_320px]" : ""}`}>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={tab} {...tabSwap} className={`min-w-0 ${tab === "chat" ? "flex h-[calc(100dvh-220px)] min-h-[420px] flex-col" : ""}`}>
                    {tab === "overview" ? <Overview c={c} />
                      : tab === "projects" ? <Projects c={c} />
                      : tab === "payments" ? <Payments c={c} />
                      : tab === "documents" ? <Documents c={c} />
                      : tab === "chat" ? <Chat c={c} onSend={onSend} />
                      : tab === "updates" ? <Updates c={c} />
                      : <PortalTab c={c} />}
                  </motion.div>
                </AnimatePresence>
                {rail && <aside className="min-w-0"><Rail c={c} /></aside>}
              </div>
              {canDelete && <div className="mt-8 flex justify-center md:hidden"><DeleteButton size="sm" onClick={() => {
                if (confirm("Delete this client, their portal access and chat history? Linked projects must be removed first.")) void deleteClient(c.id).then((ok) => { if (ok) onClose(); });
              }}>Delete client</DeleteButton></div>}
            </div>
          </div>
        </div>
      </motion.div>
    </Layer>
  );
}
