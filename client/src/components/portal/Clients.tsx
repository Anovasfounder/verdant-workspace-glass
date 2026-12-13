import { AnimatePresence, motion } from "framer-motion";
import { SideStack, SideStat, Split } from "./PageKit";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowUpRight, ChevronRight, FolderKanban, KeyRound, Lightbulb, Mail, MessageCircle, Plus } from "lucide-react";
import { Pager, SectionHead, Segmented, Toast } from "./Widgets";
import { paginate } from "@/data/pipeline";
import { ClientForm } from "./ClientForm";
import { intent } from "./Forms";
import { addClient, updateClient } from "@/lib/data-actions";
import { useClientsWithProjects } from "@/lib/session";
import { useWorkspaceData } from "@/data/workspace";
import { statusLabel, type ClientProfile, type ClientStatus } from "@/data/clients";
import { reveal } from "./reveal";
import { Avatar, ClientPage, type ClientTab } from "./ClientPage";
import { SearchBox } from "./SearchBox";

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
const ease = [0.22, 1, 0.36, 1] as const;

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

function ClientCard({ c, i, onOpen }: { c: ClientProfile; i: number; onOpen: (tab?: ClientTab) => void }) {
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
          <button onClick={() => onOpen("payments")} className="gloss-btn h-10 flex-1 rounded-full text-[12.5px] font-medium">Payments</button>
          <button onClick={() => onOpen()} className="flex h-10 flex-1 items-center justify-center gap-1 rounded-full bg-ink text-[12.5px] font-medium text-ink-foreground">Open <ArrowUpRight className="h-3.5 w-3.5" /></button>
        </div>
      </div>
    </motion.article>
  );
}

export function ClientsPage({ top }: { top: ReactNode }) {
  const list = useClientsWithProjects();
  const [toast, setToast] = useState<string | null>(null);
  const want = intent.use();
  const [filter, setFilter] = useState<"all" | ClientStatus>("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<{ id: string; tab: ClientTab } | null>(null);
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
      <Split side={
        <SideStack>
          <SideStat i={0} tint="mint" label="Active clients" value={list.filter((c) => c.status === "active").length} note="Working with you now" />
          <SideStat i={1} tint="lime" label="Total billed" value={inr(list.reduce((s, c) => s + c.billed, 0))} note="Across every client" />
          <SideStat i={2} tint="peach" label="Still to come in" value={inr(list.reduce((s, c) => s + c.outstanding, 0))} note="Unpaid right now" />
          <SideStat i={3} tint="rose" label="Leads" value={list.filter((c) => c.status === "lead").length} note="Not clients yet" />
        </SideStack>
      }>
      <Insight clients={list} />
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Segmented id="clients" value={filter} onChange={setFilter} items={(["all", "active", "lead", "past"] as const).map((x) => ({ id: x, label: x === "all" ? "All" : statusLabel[x] }))} />
        <SearchBox className="min-w-[12rem] flex-1 sm:max-w-xs" value={q} onChange={setQ} placeholder="Search clients" suggestions={list.flatMap((c) => [{ label: c.company, hint: c.name }, { label: c.name, hint: c.company }])} />
      </div>
      <div key={filter} className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2 2xl:grid-cols-3">
        <AnimatePresence>{pageItems.map((c, i) => <ClientCard key={c.id} c={c} i={i} onOpen={(tab = "overview") => setOpen({ id: c.id, tab })} />)}</AnimatePresence>
        <motion.button layout="position" {...reveal(shown.length)} onClick={() => setAdding(true)} className="glass flex min-h-64 flex-col items-center justify-center gap-3 rounded-[32px] text-muted-foreground transition-colors hover:text-foreground">
          <span className="ink-ball grid h-12 w-12 place-items-center rounded-full text-ink-foreground"><Plus className="h-5 w-5" /></span><span className="text-[13px] font-medium">Add a new client</span>
        </motion.button>
      </div>
      <Pager page={at} pages={pages} onChange={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="mt-6" />
      {!shown.length && <p className="mt-6 text-center text-[13px] text-muted-foreground">No clients match. Try another filter.</p>}
      </Split>
      <AnimatePresence>
        {current && open && <ClientPage key="p" c={current} tab={open.tab} setTab={(tab) => setOpen({ id: current.id, tab })} onClose={() => setOpen(null)} onSend={send} />}
        {adding && <ClientForm key="a" onClose={() => setAdding(false)} onAdd={async (c) => { setAdding(false); if (await addClient(c)) { setToast(`${c.company} added`); setOpen({ id: c.id, tab: "overview" }); } }} />}
      </AnimatePresence>
      <Toast msg={toast} onDone={() => setToast(null)} />
    </>
  );
}
