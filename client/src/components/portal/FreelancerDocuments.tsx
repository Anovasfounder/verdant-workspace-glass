import { AnimatePresence, motion, useReducedMotion, type PanInfo } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { Bell, Building2, ChevronRight, QrCode, Smartphone, FilePlus2, FileSignature, FileText, Handshake, Plus, Receipt, Send, ShieldCheck, Sparkles, Wallet, Wand2 } from "lucide-react";
import { ago, docLabel, draftLines, kindName, kindPlural, money, isOverdue, paginate, signedKind, totals, type PDoc, type PKind } from "@/data/pipeline";
import { docOpener, pipe, toast, useNow, usePipeline } from "@/lib/pipeline-store";
import { clientsStore, methodsStore, useSession } from "@/lib/session";
import { useWorkspaceData } from "@/data/workspace";
import type { MethodKind, PayMethod } from "@/data/money";
import { Lee } from "@/components/brand/Brand";
import { inr } from "./useCountUp";
import { haptic, useSheet } from "./Sheet";
import { Thumb } from "./TopMenus";
import type { ActivityThumb } from "@/data/activity";
import { Pager, SectionHead, Segmented, Widget } from "./Widgets";
import { Chips, GhostBtn, InkBtn, Label, Modal, fieldCls, intent } from "./Forms";
import { DocSteps } from "./DocPaper";
import { reveal } from "./reveal";
import { Pop } from "./Pop";
import { PaperStack } from "./PaperStack";
import { SearchBox } from "./SearchBox";

type Status = "all" | "action" | "waiting" | "overdue" | "done";
const PAGE = 8;
const kindIcon: Record<PKind, typeof FileText> = { proposal: FileText, contract: Handshake, nda: ShieldCheck, invoice: Receipt, receipt: Wallet };
const thumbFor = (d: PDoc): ActivityThumb => (d.kind === "invoice" || d.kind === "receipt" ? "receipt" : d.stage === "signed" ? "signed" : "doc");
const statusOf = (d: PDoc, now: string): Exclude<Status, "all"> =>
  isOverdue(d, now) ? "overdue" : d.stage === "draft" || d.stage === "changes" ? "action" : d.stage === "sent" || d.stage === "viewed" ? "waiting" : "done";

/** The one thing to do with a row, for the button and the swipe. */
function primary(d: PDoc): { label: string; icon: typeof Send; run: () => void } | null {
  if (d.stage === "draft") return { label: "Send", icon: Send, run: () => { pipe.send(d.id); toast.show(`${d.number} sent to ${d.contact.split(" ")[0]}`); } };
  if (d.stage === "sent" || d.stage === "viewed") return { label: "Remind", icon: Bell, run: () => toast.show(pipe.remind([d.id])) };
  return null;
}

function DocRow({ d, i, now }: { d: PDoc; i: number; now: string }) {
  const [hint, setHint] = useState(false);
  const act = primary(d);
  const end = (_: unknown, info: PanInfo) => { setHint(false); if (info.offset.x > 90 && act) { haptic(14); act.run(); } };
  return (
    <motion.li layout="position" {...reveal(i)} className="relative">
      {/* Swipe right on a phone to do the row's main action */}
      {act && <span className={`absolute inset-y-1 left-0 flex items-center gap-1.5 pl-3 text-[12px] font-medium text-primary transition-opacity ${hint ? "opacity-100" : "opacity-0"}`}><act.icon className="h-4 w-4" />{act.label}</span>}
      <motion.div drag={act ? "x" : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={{ left: 0, right: 0.5 }} dragSnapToOrigin
        onDrag={(_, info) => setHint(info.offset.x > 40)} onDragEnd={end} className="relative flex touch-pan-y items-center gap-3 border-b border-border/60 bg-[var(--widget-inner,transparent)] py-3 last:border-0">
        <button type="button" onClick={() => docOpener.open(d.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <Thumb kind={thumbFor(d)} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-medium">{d.title} <span className="font-normal text-muted-foreground">· {d.number}</span></span>
            <span className="block truncate text-[12px] text-muted-foreground">{d.client} · {docLabel(d)}{d.lines.length || d.kind === "invoice" ? ` · ₹${inr(totals(d).total)}` : ""}{d.needsSignature && d.stage !== "signed" ? " · signature" : ""}</span>
            <span className="mt-1.5 block"><DocSteps d={d} now={now} /></span>
          </span>
        </button>
        {act ? (
          <motion.button whileTap={{ scale: 0.92 }} onClick={() => { haptic(); act.run(); }} aria-label={act.label}
            className={`flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-full text-[12.5px] font-medium sm:h-9 sm:w-auto sm:px-3.5 ${d.stage === "draft" ? "bg-success text-primary-foreground" : "bg-ink text-ink-foreground"}`}>
            <act.icon className="h-4 w-4 sm:h-3.5 sm:w-3.5" /><span className="hidden sm:inline">{act.label}</span>
          </motion.button>
        ) : <button type="button" onClick={() => docOpener.open(d.id)} aria-label="Open" className="gloss-btn grid h-9 w-9 shrink-0 place-items-center rounded-full"><ChevronRight className="h-4 w-4" /></button>}
      </motion.div>
    </motion.li>
  );
}

/* ---------- how the client pays an invoice ---------- */
/** The studio's payment methods clients can use (cards are for the studio's own records). */
export function useInvoiceMethods(): PayMethod[] {
  const stored = methodsStore.use();
  const sample = useWorkspaceData().money.methods;
  return (stored.length ? stored : sample).filter((m) => m.kind !== "card").sort((a, b) => Number(!!b.isDefault) - Number(!!a.isDefault));
}
const methodIcon: Record<Exclude<MethodKind, "card">, typeof Smartphone> = { upi: Smartphone, bank: Building2, qr: QrCode };
const methodName = (m: PayMethod) => (m.kind === "bank" ? "Bank" : m.kind === "qr" ? "QR" : "UPI");

/** Pick which of your UPI / bank / QR details go on the invoice; add one here if there are none yet. */
export function PayOptions({ methods, value, onChange }: { methods: PayMethod[]; value: string[]; onChange: (ids: string[]) => void }) {
  const holder = useSession()?.name ?? "";
  const [kind, setKind] = useState<"upi" | "bank" | "qr">("upi");
  const [label, setLabel] = useState("");
  const [detail, setDetail] = useState("");
  const [adding, setAdding] = useState(methods.length === 0);
  const canSave = !!(label.trim() && detail.trim());
  const save = () => {
    if (!canSave) return;
    const m: PayMethod = { id: `m${Date.now()}`, kind, label: label.trim(), detail: detail.trim(), holder };
    methodsStore.set((l) => [...l, l.some((x) => x.isDefault) ? m : { ...m, isDefault: true }]);
    onChange([...value, m.id]);
    setLabel(""); setDetail(""); setAdding(false);
    toast.show("Saved to Money · Where you get paid");
  };
  const ph = { upi: ["UPI app, e.g. GPay", "yourname@okaxis"], bank: ["Bank name", "Account no. · IFSC"], qr: ["QR name, e.g. PhonePe QR", "yourname@ybl"] }[kind];
  return (
    <Label group label="How can they pay?" hint={methods.length ? "Only these show on the invoice" : "Add where you get paid. It's saved to Money for next time."}>
      {methods.length > 0 && (
        <Chips multi items={methods.map((m) => { const I = methodIcon[m.kind as "upi"]; return { id: m.id, label: <><I className="h-4 w-4" />{methodName(m)} · {m.label}</> }; })}
          value={value} onChange={(id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])} />
      )}
      {adding ? (
        <div className="mt-3 space-y-3 rounded-[18px] border border-border p-3.5">
          <Chips items={[{ id: "upi" as const, label: "UPI" }, { id: "bank" as const, label: "Bank" }, { id: "qr" as const, label: "QR" }]} value={kind} onChange={setKind} />
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
            <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={ph[0]} aria-label="Name" className={fieldCls} />
            <input value={detail} onChange={(e) => setDetail(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(); } }} placeholder={ph[1]} aria-label="Details" className={fieldCls} />
          </div>
          <div className="flex gap-2">
            {methods.length > 0 && <GhostBtn onClick={() => setAdding(false)}>Cancel</GhostBtn>}
            <span className="flex-1" />
            <button type="button" onClick={save} disabled={!canSave} className="h-9 rounded-full bg-ink px-4 text-[13px] font-medium text-ink-foreground disabled:opacity-40">Save method</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-medium text-muted-foreground hover:text-foreground"><Plus className="h-3.5 w-3.5" />Add another way to pay</button>
      )}
    </Label>
  );
}

/* ---------- new document: Lee prices it, you check it ---------- */
const kinds: { id: PKind; label: string }[] = [{ id: "proposal", label: "Proposal" }, { id: "contract", label: "Contract" }, { id: "invoice", label: "Invoice" }, { id: "nda", label: "NDA" }];
export function NewDoc({ start, onClose }: { start: PKind; onClose: () => void }) {
  const p = usePipeline();
  const clients = clientsStore.use();
  const [kind, setKind] = useState<PKind>(start);
  const [recipient,setRecipient]=useState("");
  const [client, setClient] = useState("");
  const [contact, setContact] = useState("");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [due, setDue] = useState(7);
  const [sign, setSign] = useState(true);
  const methods = useInvoiceMethods();
  // Start with the default method ticked (or every method when none is the default).
  const [payTo, setPayTo] = useState<string[]>(() => []);
  const [touchedPay, setTouchedPay] = useState(false);
  const picked = touchedPay ? payTo.filter((id) => methods.some((m) => m.id === id)) : (methods.find((m) => m.isDefault) ? [methods.find((m) => m.isDefault)!.id] : methods.map((m) => m.id));
  // Everyone the studio already knows: clients, plus companies from leads and past documents.
  const known = useMemo(() => {
    const m = new Map<string, string>();
    clients.forEach((c) => m.set(c.company, c.name));
    p.leads.forEach((l) => { if (l.company && l.company !== "—" && !m.has(l.company)) m.set(l.company, l.name); });
    p.docs.forEach((d) => { if (!m.has(d.client)) m.set(d.client, d.contact); });
    return [...m.entries()];
  }, [clients, p.leads, p.docs]);
  // Typing a known client's company also puts the document in their portal.
  const pickClient = (v: string) => {
    setClient(v);
    setRecipient(clients.find((c) => c.company.trim().toLowerCase() === v.trim().toLowerCase())?.id ?? "");
    const hit = known.find(([c]) => c.toLowerCase() === v.toLowerCase()); if (hit && !contact) setContact(hit[1]);
  };
  const ok = !!client.trim() && (kind === "nda" || Number(amount) > 0) && (kind !== "invoice" || picked.length > 0);
  const create = () => {
    if (!ok) return;
    const value = Number(amount) || 0;
    const d = pipe.create({
      ...(recipient?{clientId:recipient}:{}),kind, client, contact: contact || client, title: title || (kind === "nda" ? "Mutual NDA" : kindName[kind]),
      lines: kind === "nda" ? [] : kind === "invoice" ? [{ label: title || "Work completed", amount: value }] : draftLines(title || "project", value),
      needsSignature: signedKind(kind) && sign,
      ...(kind === "invoice" ? { payTo: picked } : {}),
      ...(kind === "invoice" ? { due: new Date(Date.now() + due * 86_400_000).toISOString() } : kind === "proposal" ? { due: new Date(Date.now() + 14 * 86_400_000).toISOString() } : {}),
    }, kind === "proposal" || kind === "contract" ? "lee" : "you");
    onClose();
    docOpener.open(d.id);
  };
  return (
    <Modal label="New document" title={`New ${kindName[kind].toLowerCase()}`} sub="Lee lays it out; you check it and send" icon={<FilePlus2 />} onClose={onClose}
      footer={<><GhostBtn onClick={onClose}>Cancel</GhostBtn><span className="flex-1" /><InkBtn type="submit" form="new-doc" disabled={!ok}><Sparkles className="h-4 w-4" />Create & review</InkBtn></>}>
      <form id="new-doc" className="space-y-6" onSubmit={(e) => { e.preventDefault(); create(); }}>
        <Label label="Portal recipient"><select className={fieldCls} value={recipient} onChange={e=>{
          const c=clients.find(x=>x.id===e.target.value);
          setRecipient(c?.id??"");
          if(c){setClient(c.company);setContact(c.name);}
        }}><option value="">Not in a client portal</option>{clients.map(c=><option key={c.id} value={c.id}>{c.company} · {c.name} · {c.email}</option>)}</select></Label>
        <Label group label="What is it?"><Chips items={kinds} value={kind} onChange={setKind} /></Label>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
          <Label label="Client"><input autoFocus list="known-clients" value={client} onChange={(e) => pickClient(e.target.value)} placeholder="Company or person" className={fieldCls} />
            <datalist id="known-clients">{known.map(([c]) => <option key={c} value={c} />)}</datalist></Label>
          <Label label="Contact" hint="Who signs or pays"><input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Full name" className={fieldCls} /></Label>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
          <Label label={kind === "invoice" ? "For" : "Project"}><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === "invoice" ? "Design milestone" : "Online store"} className={fieldCls} /></Label>
          {kind !== "nda" && <Label label="Amount" hint="Before GST · Lee splits it into phases"><input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} placeholder="50000" className={fieldCls} /></Label>}
        </div>
        {kind === "invoice" && <Label group label="Due in"><Chips items={[{ id: "0", label: "On receipt" }, { id: "7", label: "7 days" }, { id: "15", label: "15 days" }, { id: "30", label: "30 days" }]} value={String(due)} onChange={(v) => setDue(Number(v))} /></Label>}
        {signedKind(kind) ? (
          <label className="capsule flex items-center gap-3 rounded-[18px] px-4 py-3 text-[13px]">
            <input type="checkbox" checked={sign} onChange={(e) => setSign(e.target.checked)} className="h-4 w-4 accent-[oklch(0.6_0.15_150)]" />
            <span>Client signs it<span className="block text-[11.5px] text-muted-foreground">With a one-time code. Turn off for a read-only document.</span></span>
          </label>
        ) : kind === "invoice" ? <PayOptions methods={methods} value={picked} onChange={(ids) => { setTouchedPay(true); setPayTo(ids); }} /> : null}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

/* ---------- page ---------- */
function ClientStack({ docs, now }: { docs: PDoc[]; now: string }) {
  const [expanded, setExpanded] = useState(false);
  const reduce = useReducedMotion();
  const first = docs[0]!;
  const late = docs.filter((d) => isOverdue(d, now)).length;
  const action = docs.filter((d) => statusOf(d, now) === "action").length;
  const labels = [...new Set(docs.map(docLabel))].join(" · ");
  return (
    <li className="border-b border-border/60 last:border-0">
      <button type="button" aria-expanded={expanded} onClick={() => { haptic(); setExpanded(!expanded); }}
        className="flex w-full items-center gap-2 rounded-2xl py-2 pr-2 text-left transition-colors hover:bg-muted/40 sm:gap-4">
        <PaperStack bound={!expanded} label={first.number} count={docs.length} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{first.client || first.contact}</span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">{docs.length} {docs.length === 1 ? "file" : "files"} · {labels}</span>
          {(late > 0 || action > 0) && <span className="block text-xs font-medium">{[late && `${late} overdue`, action && `${action} ${action === 1 ? "needs" : "need"} you`].filter(Boolean).join(" · ")}</span>}
        </span>
        <ChevronRight size={16} className={`shrink-0 motion-safe:transition-transform ${expanded ? "rotate-90" : ""}`} />
      </button>
      <AnimatePresence initial={false}>
        {expanded && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.26, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
          <ul className="pl-1 sm:pl-12">{docs.map((d, i) => <DocRow key={d.id} d={d} i={Math.min(i, 3)} now={now} />)}</ul>
        </motion.div>}
      </AnimatePresence>
    </li>
  );
}

export function FreelancerDocumentsPage() {
  const p = usePipeline();
  const now = useNow();
  const { open } = useSheet();
  const [kind, setKind] = useState<PKind | "all">("all");
  const [status, setStatus] = useState<Status>("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState<PKind | null>(null);
  const [menu, setMenu] = useState(false);
  const want = intent.use();
  useEffect(() => {
    if (want === "new-invoice" && intent.take("new-invoice")) setCreating("invoice");
    if (want === "new-proposal" && intent.take("new-proposal")) setCreating("proposal");
  }, [want]);
  useEffect(() => setPage(1), [kind, status, q]);

  const m = money(p, now);
  const docs = p.docs;
  const awaitingSig = docs.filter((d) => d.needsSignature && (d.stage === "sent" || d.stage === "viewed")).length;
  const list = useMemo(() => docs.filter((d) => (kind === "all" || d.kind === kind) && (status === "all" || statusOf(d, now) === status) && d.stage !== "void"
    && `${d.title} ${d.number} ${d.client} ${d.contact}`.toLowerCase().includes(q.toLowerCase())), [docs, kind, status, q, now]);
  const [grouped, setGrouped] = useState(false);
  const groups = useMemo(() => {
    const byClient = new Map<string, PDoc[]>();
    if (grouped) for (const d of list) {
      const key = d.clientId ? `id:${d.clientId}` : `name:${d.client || d.contact}`;
      const group = byClient.get(key);
      if (group) group.push(d);
      else byClient.set(key, [d]);
    }
    // Put multi-file clients first, retaining document order within each stack.
    return Array.from(byClient).sort((a, b) => b[1].length - a[1].length);
  }, [grouped, list]);
  const rows = paginate(list, page, PAGE);
  const stacks = paginate(groups, page, PAGE);
  const { page: at, pages } = grouped ? stacks : rows;
  const late = docs.filter((d) => isOverdue(d, now));
  const latest = useMemo(() => docs.flatMap((d) => d.history.map((h) => ({ ...h, d }))).filter((h) => h.who === "client").sort((a, b) => b.at.localeCompare(a.at)).slice(0, 3), [docs]);
  const count = (s: Status) => docs.filter((d) => d.stage !== "void" && (s === "all" || statusOf(d, now) === s)).length;

  const tiles: { id: Status; label: string; value: string; note: string; tone: string }[] = [
    { id: "waiting", label: "Waiting on clients", value: String(count("waiting")), note: `${awaitingSig} need a signature`, tone: "stat-card stat-mint" },
    { id: "overdue", label: "Overdue", value: `₹${inr(m.overdue)}`, note: `${m.overdueCount} invoice${m.overdueCount === 1 ? "" : "s"}`, tone: m.overdueCount ? "stat-card stat-rose" : "stat-card stat-lime" },
    { id: "action", label: "Your move", value: String(count("action")), note: "Drafts & change requests", tone: "stat-card stat-peach" },
    { id: "done", label: "Collected this month", value: `₹${inr(m.collectedThisMonth)}`, note: `₹${inr(m.outstanding)} still out`, tone: "stat-card stat-lime" },
  ];

  return (
    <>
      <SectionHead eyebrow="Proposals · contracts · invoices" title="Documents" sub={`${count("waiting")} waiting on clients · ${count("action")} need you`}
        right={
          <div className="relative">
            <motion.button whileTap={{ scale: 0.95 }} onClick={() => { haptic(); setMenu((v) => !v); }} aria-expanded={menu} className="flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[13px] font-medium text-ink-foreground"><Plus className="h-4 w-4" />New</motion.button>
            <Pop open={menu} onClose={() => setMenu(false)} width={280} label="New document">
              <ul className="menu-rows flex flex-col gap-0.5">
                {kinds.map(({ id, label }) => { const I = kindIcon[id]; return (
                  <li key={id}><button type="button" onClick={() => { setMenu(false); setCreating(id); }} className="flex w-full items-center gap-3 rounded-[16px] px-3 py-2.5 text-left hover:bg-muted/70">
                    <span className="gloss-btn grid h-9 w-9 place-items-center rounded-[12px]"><I className="h-4 w-4" /></span>
                    <span><span className="block text-[14px]">{label}</span><span className="block text-[11.5px] text-muted-foreground">{signedKind(id) ? "Client signs it" : "Client pays it"}</span></span>
                  </button></li>); })}
              </ul>
              <button type="button" onClick={() => { setMenu(false); open("tools"); }} className="mt-2 flex h-12 w-full items-center justify-between rounded-[18px] bg-ink px-4 text-[13px] font-semibold text-ink-foreground">More generators<Wand2 className="h-4 w-4" /></button>
            </Pop>
          </div>
        } />

      <div className="flex min-w-0 flex-col gap-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {tiles.map((t, i) => (
            <motion.button key={t.id} {...reveal(i)} whileTap={{ scale: 0.97 }} onClick={() => setStatus(status === t.id ? "all" : t.id)} aria-pressed={status === t.id}
              className={`${t.tone} relative rounded-[26px] p-4 text-left transition-shadow ${status === t.id ? "ring-2 ring-foreground/25" : ""}`}>
              <p className="text-[12px] opacity-70">{t.label}</p><p className="display-num mt-1 text-[24px] leading-none sm:text-[28px]">{t.value}</p><p className="mt-1.5 truncate text-[11.5px] opacity-70">{t.note}</p>
            </motion.button>
          ))}
        </div>

        {late.length > 0 && (
          <div className="capsule flex items-center gap-3 rounded-full py-1.5 pl-2 pr-1.5">
            <Lee mood="searching" size={30} flat />
            <p className="min-w-0 flex-1 truncate text-[12.5px]"><b className="font-semibold">{late.length} overdue</b> <span className="text-muted-foreground">· Lee has a polite reminder ready for each</span></p>
            <button type="button" onClick={() => { haptic(14); toast.show(pipe.remind(late.map((d) => d.id))); }} className="h-9 shrink-0 rounded-full bg-ink px-4 text-[12.5px] font-medium text-ink-foreground">Remind {late.length > 1 ? "all" : ""}</button>
          </div>
        )}

        {latest.length > 0 && (
          <Widget i={1} className="p-2" innerClassName="px-3 pb-1">
            <p className="border-b border-border/70 px-1 py-3 text-[13px] text-muted-foreground">Latest from clients</p>
            <ul className="grid grid-cols-1 divide-y divide-border/60 md:grid-cols-3 md:divide-x md:divide-y-0">{latest.map((h) => (
              <li key={h.d.id + h.at}><button type="button" onClick={() => docOpener.open(h.d.id)} className="flex w-full items-center gap-3 px-1 py-3 text-left md:px-4">
                <span className="min-w-0 flex-1"><span className="block truncate text-[14px]"><span className="font-medium">{h.d.number}</span> <span className="text-muted-foreground">{h.text.replace(" by client", "").toLowerCase()}</span></span><span className="block text-[12px] text-muted-foreground">{h.d.client} · {ago(h.at, now)}</span></span>
                <Thumb kind={thumbFor(h.d)} />
              </button></li>))}
            </ul>
          </Widget>
        )}

        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <Segmented id="doc-kind" value={kind} onChange={setKind} className="w-full md:w-auto"
            items={[{ id: "all", label: `All · ${docs.filter((d) => d.stage !== "void").length}` }, ...(["proposal", "contract", "nda", "invoice", "receipt"] as PKind[]).map((k) => ({ id: k, label: <>{kindPlural[k]}<span className="opacity-60">{docs.filter((d) => d.kind === k && d.stage !== "void").length}</span></> }))]} />
          <SearchBox className="flex-1 md:ml-auto md:max-w-xs" value={q} onChange={setQ} placeholder="Search number, client…" suggestions={docs.filter((d) => d.stage !== "void").flatMap((d) => [{ label: d.client, hint: "Client" }, { label: d.title, hint: d.number }])} />
        </div>

        <Widget i={2} className="p-2" innerClassName="px-4 pb-1">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 py-2">
            <p className="text-[13px] text-muted-foreground">{status === "all" ? (kind === "all" ? "All documents" : kindPlural[kind]) : tiles.find((t) => t.id === status)?.label} · {list.length}</p>
            <div className="ml-auto flex items-center gap-3">
              {(status !== "all" || kind !== "all" || q) && <button type="button" onClick={() => { setStatus("all"); setKind("all"); setQ(""); }} className="text-[12.5px] font-medium text-primary">Show all</button>}
            <button type="button" aria-pressed={grouped} onClick={() => { haptic(); setPage(1); setGrouped(!grouped); }}
              className="capsule flex min-h-10 items-center gap-1 pl-2 pr-4 text-[12.5px] font-medium">
              <PaperStack bound={grouped} />{grouped ? "Show list" : "Stack by client"}
            </button>
            </div>
          </div>
          <ul key={`${kind}-${status}-${at}-${grouped}`}>
            {grouped ? stacks.items.map(([id, group]) => <ClientStack key={id} docs={group} now={now} />)
              : <AnimatePresence>{rows.items.map((d, i) => <DocRow key={d.id} d={d} i={i} now={now} />)}</AnimatePresence>}
          </ul>
          {!list.length && (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <Lee mood="snoozing" size={56} flat />
              <p className="text-[13px] text-muted-foreground">{docs.length ? "Nothing matches." : "No documents yet. Start with a proposal — Lee will price it from a one-line brief."}</p>
              {!docs.length && <InkBtn onClick={() => setCreating("proposal")}><FileSignature className="h-4 w-4" />New proposal</InkBtn>}
            </div>
          )}
          <p className="hidden pb-2 pt-1 text-center text-[11px] text-muted-foreground max-sm:block">Swipe a row right to send or remind</p>
        </Widget>
        <Pager page={at} pages={pages} onChange={setPage} />
      </div>

      <AnimatePresence>{creating && <NewDoc key="new" start={creating} onClose={() => setCreating(null)} />}</AnimatePresence>
    </>
  );
}
