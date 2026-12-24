import { playSound } from "@/lib/chime";
import { removeWithUndo } from "./UndoToast";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowDownToLine, ArrowUpRight, Bell, Building2, Check, CreditCard, Eye, EyeOff, Plus, QrCode, Smartphone, Sparkles, Zap, Hand } from "lucide-react";
import { Pager, SectionHead, Segmented } from "./Widgets";
import { Chips, GhostBtn, InkBtn, Label, Modal, Options, QuickPicks, fieldCls } from "./Forms";
import { CountUp, inr } from "./useCountUp";
import type { MethodKind, PayMethod, Withdrawal } from "@/data/money";
import { useWorkspaceData } from "@/data/workspace";
import { methodsStore, useSession } from "@/lib/session";
import { isOverdue, overdueDays, paginate, payVia as payViaList, shortDate, totalOf, type PayVia } from "@/data/pipeline";
import { docOpener, pipe, toast, useNow, usePipeline } from "@/lib/pipeline-store";
import { downloadCsv } from "@/lib/download";
import { intent } from "./Forms";
import { useSheet } from "./Sheet";
import { reveal, tabSwap } from "./reveal";
import { avatarEngine } from "@/components/avatar/engine";
import { useInvoiceMethods } from "./PayOptions";
import { DeleteButton } from "./DeleteButton";

const ease = [0.22, 1, 0.36, 1] as const;
const rise = reveal;
const kindTag: Record<MethodKind, { tag: string; label: string; Icon: typeof CreditCard }> = {
  card: { tag: "tag-lilac", label: "Card", Icon: CreditCard },
  upi: { tag: "tag-lime", label: "UPI", Icon: Smartphone },
  bank: { tag: "tag-sky", label: "Bank", Icon: Building2 },
  qr: { tag: "tag-peach", label: "QR", Icon: QrCode },
};

function Big({ n, className = "" }: { n: number; className?: string }) {
  return <span className={`display-num ${className}`}>₹<CountUp to={n} dimLast /></span>;
}

function Tag({ kind }: { kind: MethodKind }) {
  const t = kindTag[kind];
  return <span className={`tag ${t.tag} inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold`}><t.Icon className="h-3 w-3" strokeWidth={2.4} />{t.label}</span>;
}

function Chart({ series, labels, tone = "primary", h = 150 }: { series: number[]; labels?: string[]; tone?: "primary" | "ink"; h?: number }) {
  if (series.length < 2) return <p className="grid h-[150px] place-items-center text-[13px] text-muted-foreground">Not enough data for a chart yet.</p>;
  const w = 600, max = Math.max(...series) * 1.1 || 1, min = Math.min(...series) * 0.8;
  const pts = series.map((v, i) => [(i / (series.length - 1)) * w, h - ((v - min) / (max - min)) * h] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  const id = `g-${tone}`;
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-[150px] w-full overflow-visible">
        <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--primary)" stopOpacity="0.28" /><stop offset="1" stopColor="var(--primary)" stopOpacity="0" /></linearGradient></defs>
        {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="0" x2={w} y1={h * f} y2={h * f} stroke="var(--border)" strokeDasharray="3 5" />)}
        <motion.path d={`${d} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5, duration: 0.6 }} />
        <motion.path d={d} fill="none" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, ease }} />
        {last && <motion.circle cx={last[0]} cy={last[1]} r="5" fill="var(--primary)" stroke="white" strokeWidth="3" vectorEffect="non-scaling-stroke" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.1 }} />}
      </svg>
      {labels && <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">{labels.map((l) => <span key={l}>{l}</span>)}</div>}
    </div>
  );
}

function Card({ children, className = "", i = 0, tour }: { children: ReactNode; className?: string; i?: number; /** Product tour anchor (data/tours.ts). */ tour?: string }) {
  return <motion.section {...rise(i)} data-tour={tour} className={`glass rounded-[28px] p-5 sm:p-6 ${className}`}>{children}</motion.section>;
}
function Head({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><div className="min-w-0"><h2 className="truncate text-[15px]">{title}</h2>{sub && <p className="text-xs text-muted-foreground">{sub}</p>}</div>{right}</div>;
}

/* ---------- Payment methods ---------- */
function MethodCard({ m, onDefault, onRemove }: { m: PayMethod; onDefault: () => void; onRemove: () => void }) {
  const [hide, setHide] = useState(true);
  return (
    <motion.div layout="position" whileHover={{ y: -4 }} transition={{ type: "spring", stiffness: 300, damping: 24 }} className="cursor-pointer group relative h-[200px] w-full min-w-0">
      {/* item poking out of the wallet */}
      <motion.div className={`absolute inset-x-4 top-0 h-[120px] rounded-[18px] p-3.5 transition-transform duration-500 group-hover:-translate-y-3 ${m.kind === "card" ? "card-metal text-primary-foreground" : "card-silver text-foreground"}`}>
        <div className="flex items-start justify-between text-[11px] font-medium">
          <span className="truncate">{m.holder}</span>
          <span className="font-semibold tracking-wide">{m.kind === "card" ? "VISA" : m.kind === "upi" ? "UPI" : m.kind === "bank" ? "IMPS · NEFT" : "QR"}</span>
        </div>
        <div className="mt-1 tabular-nums text-[11px] opacity-80">{m.kind === "card" ? `•••• •••• •••• ${m.detail}` : m.detail}</div>
      </motion.div>
      {/* leather pocket */}
      <div className="leather absolute inset-x-0 bottom-0 h-[148px] overflow-hidden rounded-[26px] p-4 text-ink-foreground">
        <div className="stitch pointer-events-none absolute inset-2 rounded-[20px]" />
        <div className="relative flex h-full flex-col justify-between">
          <div className="flex items-center justify-between">
            <Tag kind={m.kind} />
            <span className="flex items-center gap-1.5">
              <DeleteButton size="xs" className="opacity-0 focus:opacity-100 group-hover:opacity-100" onClick={onRemove}>Remove</DeleteButton>
              {m.isDefault ? <span className="capsule-done px-2 py-0.5 text-[10.5px] font-semibold">Default</span>
                : <button onClick={onDefault} className="chip-glass rounded-full px-2 py-0.5 text-[10.5px] font-medium opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100">Make default</button>}
            </span>
          </div>
          {m.kind === "qr" ? (
            <div className="flex items-end justify-between">
              <div><div className="text-[13px] font-semibold">{m.label}</div><div className="text-[11px] opacity-60">{m.detail}</div></div>
              <div className="grid h-14 w-14 grid-cols-5 gap-[2px] rounded-lg bg-ink-foreground p-1.5">{Array.from({ length: 25 }, (_, i) => <span key={i} className={`rounded-[1px] ${[0, 1, 3, 5, 6, 8, 12, 14, 16, 18, 19, 20, 22, 24].includes(i) ? "bg-ink" : ""}`} />)}</div>
            </div>
          ) : (
            <div className="flex items-end justify-between gap-2">
              <div className="min-w-0"><div className="truncate text-[13px] font-semibold">{m.label}</div>
                <div className="truncate tabular-nums text-[11px] opacity-60">{m.kind === "card" ? `•••• ${m.detail}` : hide && m.kind === "bank" ? m.detail.replace(/\d(?=\d{2})/g, "•") : m.detail}</div></div>
              <button onClick={() => setHide((v) => !v)} aria-label={hide ? "Show details" : "Hide details"} className="chip-glass grid h-8 w-8 shrink-0 place-items-center rounded-full">{hide ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}</button>
            </div>
          )}
        </div>
        <div className="grain absolute inset-0" />
      </div>
    </motion.div>
  );
}

function AddMethodSheet({ onClose, onAdd }: { onClose: () => void; onAdd: (m: PayMethod) => void }) {
  const holder = useSession()?.name ?? "";
  const [kind, setKind] = useState<MethodKind>("upi");
  const [label, setLabel] = useState("");
  const [detail, setDetail] = useState("");
  const ph: Record<MethodKind, [string, string]> = { card: ["Card name, e.g. Axis Ace", "Last 4 digits"], upi: ["UPI app, e.g. GPay", "yourname@okaxis"], bank: ["Bank name", "Account no. · IFSC"], qr: ["QR name, e.g. PhonePe QR", "yourname@ybl"] };
  const lbl: Record<MethodKind, [string, string]> = { card: ["Card name", "Last 4 digits"], upi: ["UPI app", "UPI ID"], bank: ["Bank name", "Account no. · IFSC"], qr: ["QR name", "UPI ID behind the QR"] };
  const ok = !!(label.trim() && detail.trim());
  const save = () => { if (!ok) return; onAdd({ id: `m${Date.now()}`, kind, label: label.trim(), detail: detail.trim(), holder }); onClose(); };
  return (
    <Modal label="Add payment method" title="Add payment method" sub={kind === "card" ? "For your own records. Clients never see cards." : "Clients see this on their invoices, with a QR for UPI"} icon={<Plus />} onClose={onClose}
      footer={<><GhostBtn onClick={onClose}>Cancel</GhostBtn><span className="flex-1" /><InkBtn type="submit" form="add-method" disabled={!ok}>Save method</InkBtn></>}>
      <form id="add-method" className="space-y-6" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Label group label="Type"><Chips items={(Object.keys(kindTag) as MethodKind[]).map((k) => { const t = kindTag[k]; return { id: k, label: <><t.Icon className="h-4 w-4" />{t.label}</> }; })} value={kind} onChange={setKind} /></Label>
        <Label label={lbl[kind][0]}><input autoFocus value={label} onChange={(e) => setLabel(e.target.value)} placeholder={ph[kind][0]} className={fieldCls} /></Label>
        <Label label={lbl[kind][1]}><input value={detail} onChange={(e) => setDetail(e.target.value)} placeholder={ph[kind][1]} className={fieldCls} /></Label>
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

function Methods() {
  const list = methodsStore.use();
  const setList = methodsStore.set;
  const [adding, setAdding] = useState(false);
  const p = usePipeline();
  const openUsing = (id: string) => p.docs.filter((d) => d.kind === "invoice" && (d.stage === "sent" || d.stage === "viewed" || d.stage === "draft") && d.payTo?.includes(id)).length;
  return (
    <Card i={3} tour="money-methods">
      <Head title="Where you get paid" sub={list.length ? "Clients see your UPI, bank and QR details on their invoices." : "Add UPI or bank details so clients can pay your invoices."} right={<button onClick={() => setAdding(true)} className="flex h-9 items-center gap-1.5 rounded-full bg-ink px-3.5 text-[13px] font-medium text-ink-foreground transition-transform active:scale-95"><Plus className="h-4 w-4" /> Add</button>} />
      <div className="grid grid-cols-1 gap-4 pt-2 min-[520px]:grid-cols-2 xl:grid-cols-3 min-[1700px]:grid-cols-5">
        {list.map((m) => <MethodCard key={m.id} m={m} onDefault={() => setList((l) => l.map((x) => ({ ...x, isDefault: x.id === m.id })))}
          onRemove={() => {
            const n = openUsing(m.id), before = methodsStore.get(), at = before.findIndex((x) => x.id === m.id), wasDefault = before.find((x) => x.isDefault)?.id;
            void removeWithUndo({ title: `Remove ${m.label}?`, body: n ? `${n} open invoice${n === 1 ? "" : "s"} list it; clients will see your other methods.` : "Clients won't see it on new invoices.", confirm: "Remove", done: `${m.label} removed`,
              remove: () => setList((l) => { const rest = l.filter((x) => x.id !== m.id); return m.isDefault && rest[0] ? [{ ...rest[0], isDefault: true }, ...rest.slice(1)] : rest; }),
              undo: () => setList((l) => {
                if (l.some((x) => x.id === m.id)) return l;
                const back = [...l.slice(0, at), m, ...l.slice(at)];
                return wasDefault ? back.map((x) => ({ ...x, isDefault: x.id === wasDefault })) : back;
              }) });
          }} />)}
        <button onClick={() => setAdding(true)} className="grid h-[200px] w-full place-items-center rounded-[26px] border border-dashed border-foreground/10 bg-wall text-muted-foreground transition-colors hover:text-foreground">
          <span className="flex flex-col items-center gap-2 text-[12.5px]"><span className="grid h-11 w-11 place-items-center rounded-full gloss-btn"><Plus className="h-5 w-5" /></span>New method</span>
        </button>
      </div>
      <AnimatePresence>{adding && <AddMethodSheet onClose={() => setAdding(false)} onAdd={(m) => setList((l) => [...l, { ...m, ...(l.some((x) => x.isDefault) ? {} : { isDefault: true }) }])} />}</AnimatePresence>
    </Card>
  );
}

/* ---------- Hero panels ---------- */
/** Revenue from invoices paid (the paper trail), by month for the last 6 months. */
function useRevenue() {
  const p = usePipeline();
  const now = new Date();
  const keys = Array.from({ length: 6 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1); return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: d.toLocaleString("en-IN", { month: "short" }) }; });
  const byMonth = (k: string) => p.payments.filter((x) => x.at.slice(0, 7) === k).reduce((a, x) => a + x.amount, 0);
  const series = keys.map((k) => byMonth(k.key));
  const year = String(now.getFullYear());
  const total = p.payments.filter((x) => x.at.slice(0, 4) === year).reduce((a, x) => a + x.amount, 0);
  const last3 = series.slice(3).reduce((a, b) => a + b, 0), prev3 = series.slice(0, 3).reduce((a, b) => a + b, 0);
  const change = prev3 ? Math.round(((last3 - prev3) / prev3) * 100) : 0;
  return { total, change, months: keys.map((k) => k.label), series: p.payments.length ? series : [], range: `${keys[0]!.label} – ${keys[5]!.label}`, label: `Paid invoices · ${year}` };
}

function RevenueHero() {
  const [show, setShow] = useState(true);
  const revenue = useRevenue();
  return (
    <Card i={2} className="lg:col-span-2" tour="money-hero">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">{revenue.label}</p>
          <div className="mt-1 flex items-center gap-3">
            {show ? <Big n={revenue.total} className="text-[44px] leading-none sm:text-[60px]" /> : <span className="display-num text-[44px] leading-none sm:text-[60px]">₹ ••••••</span>}
            <button onClick={() => setShow((v) => !v)} aria-label="Hide amount" className="grid h-10 w-10 shrink-0 place-items-center rounded-full gloss-btn">{show ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}</button>
          </div>
          {revenue.series.length > 0 ? <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px]"><span className="capsule-done inline-flex items-center gap-1 px-2.5 py-0.5 font-semibold"><ArrowUpRight className="h-3 w-3" /> {revenue.change}%</span><span className="text-muted-foreground">vs the 3 months before</span></div>
            : <p className="mt-2 text-[12px] text-muted-foreground">Counts every invoice you mark paid.</p>}
        </div>
        <span className="capsule hidden px-3 py-1.5 text-[12px] font-medium sm:inline">{revenue.range}</span>
      </div>
      <div className="mt-5"><Chart series={revenue.series} labels={revenue.months} /></div>
    </Card>
  );
}

function FundsHero({ available, onWithdraw }: { available: number; onWithdraw: () => void }) {
  const { funds } = useWorkspaceData().money;
  const ledger = usePaymentsLedger();
  return (
    <motion.section {...rise(2)} data-tour="money-hero" className="ink-fixed flex flex-col overflow-hidden rounded-[32px] bg-ink p-2 text-ink-foreground shadow-[var(--shadow-glass)]">
      <div className="money-tile relative flex flex-1 flex-col justify-center overflow-hidden rounded-[26px] px-5 pb-6 pt-5 text-center">
        {["left-3 top-3", "right-3 top-3", "left-3 bottom-3", "right-3 bottom-3"].map((p) => <span key={p} className={`absolute h-1.5 w-1.5 rounded-full bg-[var(--money-ink)] ${p}`} />)}
        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] opacity-70">Available funds</p>
        <div className="mt-1 text-[46px] leading-none sm:text-[56px]"><Big n={available} /></div>
        <p className="mt-2 text-[12.5px] font-semibold">+ ₹{inr(funds.change)} today · ₹{inr(funds.incoming)} on the way</p>
        <div className="grain absolute inset-0" />
      </div>
      <div className="grid grid-cols-2 divide-x divide-ink-foreground/15 py-1">
        <button onClick={onWithdraw} className="flex h-12 items-center justify-center gap-2 text-[14px] font-medium transition-opacity hover:opacity-80"><ArrowDownToLine className="h-4 w-4" /> Withdraw</button>
        <button onClick={() => downloadStatement(ledger)} className="flex h-12 items-center justify-center gap-2 text-[14px] font-medium transition-opacity hover:opacity-80"><ArrowUpRight className="h-4 w-4" /> Statement</button>
      </div>
    </motion.section>
  );
}

function WithdrawSheet({ max, onClose, onDone }: { max: number; onClose: () => void; onDone: (w: Withdrawal) => void }) {
  const [amt, setAmt] = useState(String(Math.min(25000, max)));
  const seedMethods = methodsStore.use();
  const [to, setTo] = useState(seedMethods.find((m) => m.kind === "bank")?.id ?? "");
  const [stage, setStage] = useState<"form" | "sending" | "done">("form");
  const n = Number(amt) || 0;
  const target = seedMethods.find((m) => m.id === to);
  const go = () => { setStage("sending"); setTimeout(() => { setStage("done"); avatarEngine.pulse("celebrate", 3400); onDone({ id: `w${Date.now()}`, amount: n, to: target ? `${target.label} ${target.detail.slice(0, 9)}` : "Bank", date: "Today", status: "processing" }); }, 1100); };
  const ok = n > 0 && n <= max && !!target && stage === "form";
  const dests = seedMethods.filter((m) => m.kind === "bank" || m.kind === "upi");
  return (
    <Modal label="Request withdrawal" title="Request withdrawal" sub={`Available ₹${inr(max)}`} icon={<ArrowDownToLine />} onClose={onClose}
      footer={stage === "done"
        ? <InkBtn full onClick={onClose}>Done</InkBtn>
        : <><GhostBtn onClick={onClose}>Cancel</GhostBtn><span className="flex-1" /><InkBtn onClick={go} disabled={!ok}>{stage === "sending" ? "Sending…" : `Withdraw ₹${inr(n)}`}</InkBtn></>}>
      {stage === "done" ? (
        <div className="py-6 text-center">
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 16 }} className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-success"><Check className="h-8 w-8 text-primary-foreground" strokeWidth={3} /></motion.div>
          <h3 className="type-title-2 mt-4">Demo withdrawal recorded</h3>
          <p className="type-subhead mt-1.5 text-muted-foreground">No money was transferred.</p>
        </div>
      ) : (
        <div className="space-y-6">
          <Label label="Amount" hint={n > max ? <span className="text-destructive">More than available</span> : `Up to ₹${inr(max)}`}>
            <span className="form-field flex h-16 items-center gap-1 px-4">
              <span className="type-title-2 text-muted-foreground">₹</span>
              <input autoFocus inputMode="numeric" value={amt} onChange={(e) => setAmt(e.target.value.replace(/\D/g, ""))} onKeyDown={(e) => e.key === "Enter" && ok && go()} className="display-num min-w-0 flex-1 bg-transparent text-[30px] outline-none" />
            </span>
          </Label>
          <QuickPicks<number> items={[0.25, 0.5, 1]} value={[0.25, 0.5, 1].find((f) => Math.floor(max * f) === n)} onPick={(f) => setAmt(String(Math.floor(max * f)))} format={(f) => (f === 1 ? "All" : `${f * 100}%`)} />
          <Label group label="Send to"><Options items={dests.map((m) => ({ id: m.id, label: m.label, hint: m.detail, icon: (() => { const I = kindTag[m.kind].Icon; return <I />; })() }))} value={to} onChange={setTo} /></Label>
        </div>
      )}
    </Modal>
  );
}

/* ---------- Lists ---------- */
function Avatar({ name }: { name: string }) {
  return <span className="metal grid h-9 w-9 shrink-0 place-items-center rounded-full text-[12px] font-semibold">{name.split(" ").map((w) => w[0]).join("").slice(0, 2)}</span>;
}

/** Pipeline payment methods shown with the Money page's tags. */
const viaTag = (v: PayVia): MethodKind => (v === "upi" ? "upi" : v === "card" ? "card" : "bank");

/** Every payment received, newest first: from the paper trail, then older ones on record. */
function usePaymentsLedger() {
  const p = usePipeline();
  const { payments } = useWorkspaceData().money;
  const known = new Set(p.payments.map((x) => x.number));
  return [
    ...p.payments.map((x) => ({ id: x.id, client: x.client, invoice: x.number, amount: x.amount, date: shortDate(x.at), via: viaTag(x.via), docId: x.docId as string | undefined, fee: 0 })),
    ...payments.filter((x) => !known.has(x.invoice)).map((x) => ({ ...x, docId: undefined as string | undefined })),
  ];
}
function downloadStatement(rows: { date: string; client: string; invoice: string; via: string; amount: number }[]) {
  downloadCsv(`statement-${new Date().toISOString().slice(0, 10)}.csv`, [["Date", "Client", "Invoice", "Method", "Amount (INR)"], ...rows.map((r) => [r.date, r.client, r.invoice, r.via.toUpperCase(), r.amount])]);
  toast.show("Statement downloaded");
}

function Row({ name, sub, amount, right, i, onOpen }: { name: string; sub: ReactNode; amount: ReactNode; right?: ReactNode; i: number; onOpen?: () => void }) {
  return (
    <motion.li layout="position" {...reveal(i)} className="cursor-pointer grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[20px] px-2 py-2.5 transition-colors hover:bg-card">
      <Avatar name={name} />
      {onOpen ? <button type="button" onClick={onOpen} className="min-w-0 text-left"><div className="truncate text-[13px] font-medium">{name}</div><div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[11.5px] text-muted-foreground">{sub}</div></button>
        : <div className="min-w-0"><div className="truncate text-[13px] font-medium">{name}</div><div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[11.5px] text-muted-foreground">{sub}</div></div>}
      <div className="flex flex-col items-end gap-1"><div className="display-num text-[15px]">{amount}</div>{right}</div>
    </motion.li>
  );
}
const statusChip = (s: string) => {
  const map: Record<string, string> = { received: "capsule-done", done: "capsule-done", seen: "tag tag-sky", sent: "capsule text-muted-foreground", processing: "tag tag-peach", pending: "tag tag-peach", overdue: "bg-danger text-destructive-foreground rounded-full" };
  return <span className={`${map[s] ?? "capsule"} px-2 py-0.5 text-[10.5px] font-semibold capitalize`}>{s}</span>;
};

/** " · UPI, Bank": the ways the client was offered on this invoice. */
function payNames(d: { payTo?: string[] }, methods: PayMethod[]) {
  const chosen = d.payTo?.length ? methods.filter((m) => d.payTo!.includes(m.id)) : [];
  return chosen.length ? ` · ${chosen.map((m) => m.label).join(", ")}` : "";
}

function PendingRequests() {
  const p = usePipeline();
  const now = useNow();
  const { open } = useSheet();
  const [paying, setPaying] = useState<string | null>(null);
  // Every invoice sent and not yet paid, most overdue first.
  const list = p.docs.filter((d) => d.kind === "invoice" && (d.stage === "sent" || d.stage === "viewed")).sort((a, b) => overdueDays(b, now) - overdueDays(a, now));
  const total = list.reduce((a, d) => a + totalOf(d), 0);
  const methods = useInvoiceMethods();
  // The ways this invoice can be paid (what you chose when you made it), plus cash.
  const waysFor = (d: (typeof list)[number]): PayVia[] => {
    const chosen = d.payTo?.length ? methods.filter((m) => d.payTo!.includes(m.id)) : methods;
    const set = new Set<PayVia>(chosen.map((m) => (m.kind === "bank" ? "bank" : "upi")));
    if (!set.size) { set.add("upi"); set.add("bank"); }
    set.add("cash");
    return payViaList.map((v) => v.id).filter((v) => set.has(v));
  };
  const record = (invoice: (typeof list)[number], via: PayVia) => {
    pipe.pay(invoice.id, via, "you");
    setPaying(null);
    toast.show("Payment recorded · receipt issued", undefined, totalOf(invoice));
  };
  return (
    <Card i={3}>
      <Head title="Waiting from clients" sub={`₹${inr(total)} across ${list.length} invoice${list.length === 1 ? "" : "s"}`}
        right={<button type="button" onClick={() => { intent.set("new-invoice"); open("documents"); }} className="capsule inline-flex h-8 items-center gap-1 px-3 text-[12px] font-medium"><Plus className="h-3.5 w-3.5" />Invoice</button>} />
      <ul className="-mx-2"><AnimatePresence initial={false}>
        {list.map((d, i) => (
          <Row key={d.id} i={i} name={d.client} amount={`₹${inr(totalOf(d))}`} onOpen={() => docOpener.open(d.id)}
            sub={<><span>{d.number}{d.due ? ` · due ${shortDate(d.due)}` : ""}{payNames(d, methods)}</span>{statusChip(isOverdue(d, now) ? "overdue" : d.stage === "viewed" ? "seen" : "pending")}</>}
            right={d.claim ? (
              <button type="button" onClick={() => docOpener.open(d.id)} className="capsule h-8 px-3 text-xs font-medium">Review payment</button>
            ) : paying === d.id ? (
              <div className="flex flex-wrap justify-end gap-1">{waysFor(d).map((v) => <button key={v} type="button" onClick={() => record(d, v)} className="capsule h-7 px-2.5 text-[11px] font-medium">{payViaList.find((x) => x.id === v)?.label ?? v}</button>)}</div>
            ) : (
              <div className="flex gap-1">
                <button type="button" onClick={() => toast.show(pipe.remind([d.id]))} className="capsule inline-flex h-7 items-center gap-1 px-2.5 text-[11px] font-medium"><Bell className="h-3 w-3" />Remind</button>
                <button type="button" onClick={() => setPaying(d.id)} aria-label="Mark received" title="Mark received" className="grid h-7 w-7 place-items-center rounded-full bg-success"><Check className="h-3.5 w-3.5 text-primary-foreground" strokeWidth={3} /></button>
              </div>
            )} />
        ))}
      </AnimatePresence></ul>
      {!list.length && <p className="py-6 text-center text-[13px] text-muted-foreground">All caught up — nothing waiting.</p>}
    </Card>
  );
}

function SentHistory() {
  const p = usePipeline();
  const { open } = useSheet();
  const sent = p.docs.filter((d) => d.kind === "invoice" && d.stage !== "draft" && d.stage !== "void").slice(0, 6);
  return (
    <Card i={4}>
      <Head title="Sent requests" sub="Invoices you sent to clients" />
      <ul className="-mx-2">{sent.map((d, i) => <Row key={d.id} i={i} name={d.client} amount={`₹${inr(totalOf(d))}`} onOpen={() => docOpener.open(d.id)} sub={<span>{d.number} · {shortDate(d.created)}</span>} right={statusChip(d.stage === "paid" ? "received" : d.stage === "viewed" ? "seen" : "sent")} />)}</ul>
      {!sent.length && (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <p className="text-[13px] text-muted-foreground">No invoices sent yet. Clients pay by UPI straight from the invoice link.</p>
          <button type="button" onClick={() => { intent.set("new-invoice"); open("documents"); }} className="gloss-btn inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium"><Plus className="h-3.5 w-3.5" />New invoice</button>
        </div>
      )}
    </Card>
  );
}

function PaymentHistory() {
  const all = usePaymentsLedger();
  const [page, setPage] = useState(1);
  const { items: payments, page: at, pages } = paginate(all, page, 8);
  return (
    <Card i={4}>
      <Head title="Payment history" sub="Confirmed payments from clients"
        right={<button type="button" className="capsule h-8 px-3 text-xs font-medium" disabled={!all.length} onClick={() => downloadStatement(all)}>Download CSV</button>} />
      {!all.length && <p className="py-5 text-sm text-muted-foreground">Confirmed payments and receipts will appear here.</p>}
      <ul className="-mx-2">{payments.map((p, i) => <Row key={p.id} i={i} name={p.client} {...(p.docId ? { onOpen: () => docOpener.open(p.docId!) } : {})} amount={<span className="text-primary">+₹{inr(p.amount)}</span>} sub={<><span>{p.invoice} · {p.date}</span><Tag kind={p.via} /></>} right={<span className="text-[10.5px] text-muted-foreground">fee ₹{inr(p.fee)}</span>} />)}</ul>
      <Pager page={at} pages={pages} onChange={setPage} className="mt-3" />
    </Card>
  );
}

function WithdrawalHistory({ items }: { items: Withdrawal[] }) {
  return (
    <Card i={5}>
      <Head title="Withdrawals" sub="Money moved to your bank or UPI" />
      <ul className="-mx-2"><AnimatePresence initial={false}>{items.map((w, i) => (
        <motion.li layout="position" key={w.id} {...reveal(i)} className="cursor-pointer grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[20px] px-2 py-2.5 hover:bg-card">
          <span className="metal grid h-9 w-9 place-items-center rounded-full"><ArrowDownToLine className="h-4 w-4" /></span>
          <div className="min-w-0"><div className="truncate text-[13px] font-medium">To {w.to}</div><div className="text-[11.5px] text-muted-foreground">{w.date}</div></div>
          <div className="flex flex-col items-end gap-1"><span className="display-num text-[15px]">−₹{inr(w.amount)}</span>{statusChip(w.status)}</div>
        </motion.li>))}</AnimatePresence></ul>
    </Card>
  );
}

function SourceStack() {
  const payments = usePaymentsLedger();
  const total = payments.reduce((a, p) => a + p.amount, 0);
  const items = (["upi", "bank", "card", "qr"] as const)
    .map((k) => ({ k, v: total ? Math.round((payments.filter((p) => p.via === k).reduce((a, p) => a + p.amount, 0) / total) * 100) : 0 }))
    .filter((it) => it.v > 0).sort((a, b) => b.v - a.v);
  return (
    <Card i={3}>
      <Head title="Where money comes from" sub="Share of payments received" />
      {!items.length && <p className="text-[13px] text-muted-foreground">No payments received yet. Each one shows here by how the client paid.</p>}
      <div className="flex flex-col items-start gap-0">
        {items.map((it, i) => { const t = kindTag[it.k]; return (
          <motion.div key={it.k} initial={{ opacity: 0, x: -20, rotate: 0 }} animate={{ opacity: 1, x: 0, rotate: i % 2 ? 2.5 : -2.5 }} whileHover={{ rotate: 0, scale: 1.04 }} transition={{ delay: 0.3 + i * 0.08, type: "spring", stiffness: 260, damping: 18 }}
            style={{ marginLeft: `${(i % 2) * 14 + i * 4}%`, zIndex: i }} className={`cursor-pointer tag ${t.tag} -mt-1.5 flex items-center gap-2 px-4 py-2.5 text-[22px] font-semibold tracking-tight first:mt-0`}>
            <t.Icon className="h-5 w-5" strokeWidth={2.4} />{t.label}<span className="text-[13px] opacity-70">{it.v}%</span>
          </motion.div>); })}
      </div>
    </Card>
  );
}

/* ---------- Page ---------- */
type Mode = "manual" | "auto";
export function MoneyPage({ top }: { top: ReactNode }) {
  const money = useWorkspaceData().money;
  const { funds, revenue } = money;
  // Open on the invoice view until online payments have something to show.
  const [mode, setMode] = useState<Mode>("manual");
  const [available, setAvailable] = useState(funds.available);
  const [wds, setWds] = useState(money.withdrawals);
  const [withdrawing, setWithdrawing] = useState(false);
  return (
    <div>
      {top}
      <SectionHead eyebrow="Earnings" title="Money"
        sub={<motion.span key={mode} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="inline-flex items-start gap-2"><Sparkles className="mt-[0.25em] h-[1em] w-[1em] shrink-0 text-primary" />{mode === "manual" ? "Clients pay you directly using UPI, bank transfer or QR on your invoices." : "Coming soon: clients pay online through your own Razorpay account, straight to your bank. Quicklee never holds your money."}</motion.span>}
        right={
          <div data-tour="money-mode"><Segmented id="money-mode" value={mode} onChange={setMode}
            items={([["manual", "Manual", Hand], ["auto", "Automatic", Zap]] as const).map(([id, label, Icon]) => ({ id, label: <><Icon className="h-3.5 w-3.5" />{label}</> }))} /></div>} />

      <div className="flex flex-col gap-6">
        <AnimatePresence mode="wait">
          <motion.div key={mode} {...tabSwap} className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-3">
            {mode === "manual" ? (<>
              <RevenueHero />
              <SourceStack />
              <div className="lg:col-span-2"><PendingRequests /></div>
              <SentHistory />
              <div className="lg:col-span-3"><PaymentHistory /></div>
            </>) : !funds.series.length ? (
              <Card i={1} className="lg:col-span-3">
                <span className="metal grid h-11 w-11 place-items-center rounded-[14px]"><Zap className="h-5 w-5" /></span>
                <p className="type-title-2 mt-4">Online payments are coming</p>
                <p className="type-subhead mt-2 max-w-[62ch] text-muted-foreground">You'll connect your own Razorpay account, and clients will pay invoices online from their portal. The money goes straight to your bank; Quicklee never holds it. Until then, use Manual: clients pay to the UPI, bank or QR on your invoices and you mark them paid.</p>
                <button type="button" onClick={() => setMode("manual")} className="type-subhead mt-5 flex h-11 items-center gap-2 rounded-full bg-ink px-5 font-medium text-ink-foreground"><Hand className="h-4 w-4" />Use Manual</button>
              </Card>
            ) : (<>
              <FundsHero available={available} onWithdraw={() => setWithdrawing(true)} />
              <Card i={3} className="lg:col-span-2">
                <Head title="Funds growth" sub="Balance over the last 6 months" right={<span className="capsule-done px-2.5 py-0.5 text-[11.5px] font-semibold">+₹{inr(funds.change)} today</span>} />
                <Chart series={funds.series} labels={revenue.months} />
              </Card>
              <div className="lg:col-span-2"><PaymentHistory /></div>
              <WithdrawalHistory items={wds} />
            </>)}
          </motion.div>
        </AnimatePresence>
        <Methods />
      </div>
      <AnimatePresence>{withdrawing && <WithdrawSheet max={available} onClose={() => setWithdrawing(false)} onDone={(w) => { setAvailable((a) => a - w.amount); setWds((l) => [w, ...l]); }} />}</AnimatePresence>
    </div>
  );
}
