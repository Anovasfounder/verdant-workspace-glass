import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowDownToLine, ArrowUpRight, Bell, Building2, Check, CreditCard, Eye, EyeOff, Plus, QrCode, Smartphone, Sparkles, X, Zap, Hand } from "lucide-react";
import { useCountUp, inr } from "./useCountUp";
import { funds, methods as seedMethods, payments, requests as seedRequests, revenue, sent, withdrawals as seedW, type MethodKind, type PayMethod, type Withdrawal } from "@/data/money";

const ease = [0.22, 1, 0.36, 1] as const;
const rise = (i = 0) => ({ initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.04 * i, duration: 0.45, ease } });
const kindTag: Record<MethodKind, { tag: string; label: string; Icon: typeof CreditCard }> = {
  card: { tag: "tag-lilac", label: "Card", Icon: CreditCard },
  upi: { tag: "tag-lime", label: "UPI", Icon: Smartphone },
  bank: { tag: "tag-sky", label: "Bank", Icon: Building2 },
  qr: { tag: "tag-peach", label: "QR", Icon: QrCode },
};

function Big({ n, className = "" }: { n: number; className?: string }) {
  const v = useCountUp(n);
  const [a, b] = inr(v).split(/,(?=[^,]*$)/);
  return <span className={`display-num ${className}`}>₹{b ? <>{a},<span className="opacity-45">{b}</span></> : a}</span>;
}

function Tag({ kind }: { kind: MethodKind }) {
  const t = kindTag[kind];
  return <span className={`tag ${t.tag} inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold`}><t.Icon className="h-3 w-3" strokeWidth={2.4} />{t.label}</span>;
}

function Chart({ series, labels, tone = "primary", h = 150 }: { series: number[]; labels?: string[]; tone?: "primary" | "ink"; h?: number }) {
  const w = 600, max = Math.max(...series) * 1.1, min = Math.min(...series) * 0.8;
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

function Card({ children, className = "", i = 0 }: { children: ReactNode; className?: string; i?: number }) {
  return <motion.section {...rise(i)} className={`glass rounded-[28px] p-5 sm:p-6 ${className}`}>{children}</motion.section>;
}
function Head({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><div className="min-w-0"><h2 className="truncate text-[15px]">{title}</h2>{sub && <p className="text-xs text-muted-foreground">{sub}</p>}</div>{right}</div>;
}

/* ---------- Payment methods ---------- */
function MethodCard({ m, onDefault }: { m: PayMethod; onDefault: () => void }) {
  const [hide, setHide] = useState(true);
  return (
    <motion.div layout whileHover={{ y: -4 }} transition={{ type: "spring", stiffness: 300, damping: 24 }} className="group relative h-[200px] w-[260px] shrink-0 snap-start">
      {/* item poking out of the wallet */}
      <motion.div className={`absolute inset-x-4 top-0 h-[120px] rounded-[18px] p-3.5 transition-transform duration-500 group-hover:-translate-y-3 ${m.kind === "card" ? "card-metal text-primary-foreground" : "card-silver text-foreground"}`}>
        <div className="flex items-start justify-between text-[11px] font-medium">
          <span className="truncate">{m.holder}</span>
          <span className="font-semibold tracking-wide">{m.kind === "card" ? "VISA" : m.kind === "upi" ? "UPI" : m.kind === "bank" ? "IMPS · NEFT" : "QR"}</span>
        </div>
        <div className="mt-1 font-mono text-[11px] opacity-80">{m.kind === "card" ? `•••• •••• •••• ${m.detail}` : m.detail}</div>
      </motion.div>
      {/* leather pocket */}
      <div className="leather absolute inset-x-0 bottom-0 h-[148px] overflow-hidden rounded-[26px] p-4 text-ink-foreground">
        <div className="stitch pointer-events-none absolute inset-2 rounded-[20px]" />
        <div className="relative flex h-full flex-col justify-between">
          <div className="flex items-center justify-between">
            <Tag kind={m.kind} />
            {m.isDefault ? <span className="capsule-done px-2 py-0.5 text-[10.5px] font-semibold">Default</span>
              : <button onClick={onDefault} className="chip-glass rounded-full px-2 py-0.5 text-[10.5px] font-medium opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100">Make default</button>}
          </div>
          {m.kind === "qr" ? (
            <div className="flex items-end justify-between">
              <div><div className="text-[13px] font-semibold">{m.label}</div><div className="text-[11px] opacity-60">{m.detail}</div></div>
              <div className="grid h-14 w-14 grid-cols-5 gap-[2px] rounded-lg bg-ink-foreground p-1.5">{Array.from({ length: 25 }, (_, i) => <span key={i} className={`rounded-[1px] ${[0, 1, 3, 5, 6, 8, 12, 14, 16, 18, 19, 20, 22, 24].includes(i) ? "bg-ink" : ""}`} />)}</div>
            </div>
          ) : (
            <div className="flex items-end justify-between gap-2">
              <div className="min-w-0"><div className="truncate text-[13px] font-semibold">{m.label}</div>
                <div className="truncate font-mono text-[11px] opacity-60">{m.kind === "card" ? `•••• ${m.detail}` : hide && m.kind === "bank" ? m.detail.replace(/\d(?=\d{2})/g, "•") : m.detail}</div></div>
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
  const [kind, setKind] = useState<MethodKind>("upi");
  const [label, setLabel] = useState("");
  const [detail, setDetail] = useState("");
  const ph: Record<MethodKind, [string, string]> = { card: ["Card name, e.g. Axis Ace", "Last 4 digits"], upi: ["UPI app, e.g. GPay", "yourname@okaxis"], bank: ["Bank name", "Account no. · IFSC"], qr: ["QR name", "PhonePe / Paytm / GPay"] };
  return (
    <motion.div className="fixed inset-0 z-50 grid place-items-end bg-foreground/20 p-3 backdrop-blur-sm sm:place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div onClick={(e) => e.stopPropagation()} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={{ type: "spring", stiffness: 320, damping: 30 }} className="w-full max-w-md rounded-[30px] bg-popover p-5 shadow-[var(--shadow-glass)]">
        <div className="mb-4 flex items-center justify-between"><h3 className="text-[15px]">Add payment method</h3><button onClick={onClose} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full gloss-btn"><X className="h-4 w-4" /></button></div>
        <div className="mb-4 grid grid-cols-4 gap-2">
          {(Object.keys(kindTag) as MethodKind[]).map((k) => { const t = kindTag[k]; return (
            <button key={k} onClick={() => setKind(k)} className={`tag ${t.tag} flex flex-col items-center gap-1 py-3 text-[11.5px] font-semibold transition-transform ${kind === k ? "scale-105 ring-2 ring-ring" : "opacity-70 hover:opacity-100"}`}><t.Icon className="h-4 w-4" />{t.label}</button>); })}
        </div>
        <div className="space-y-2">
          <input aria-label="Name" value={label} onChange={(e) => setLabel(e.target.value)} placeholder={ph[kind][0]} className="input-capsule" />
          <input aria-label="Details" value={detail} onChange={(e) => setDetail(e.target.value)} placeholder={ph[kind][1]} className="input-capsule" />
        </div>
        <p className="mt-3 text-[11.5px] text-muted-foreground">Clients see this on invoices when you use manual payments.</p>
        <button disabled={!label || !detail} onClick={() => { onAdd({ id: `m${Date.now()}`, kind, label, detail, holder: "Arjun Mehta" }); onClose(); }} className="mt-4 h-11 w-full rounded-full bg-success text-sm font-medium text-primary-foreground disabled:opacity-40">Save method</button>
      </motion.div>
    </motion.div>
  );
}

function Methods() {
  const [list, setList] = useState(seedMethods);
  const [adding, setAdding] = useState(false);
  return (
    <Card i={1} className="overflow-hidden">
      <Head title="Payment methods" sub="Needed for both manual and automatic payments" right={<button onClick={() => setAdding(true)} className="flex h-9 items-center gap-1.5 rounded-full bg-ink px-3.5 text-[13px] font-medium text-ink-foreground transition-transform active:scale-95"><Plus className="h-4 w-4" /> Add</button>} />
      <div className="-mx-5 flex snap-x gap-4 overflow-x-auto px-5 pb-2 pt-2 [scrollbar-width:none] sm:-mx-6 sm:px-6">
        {list.map((m) => <MethodCard key={m.id} m={m} onDefault={() => setList((l) => l.map((x) => ({ ...x, isDefault: x.id === m.id })))} />)}
        <button onClick={() => setAdding(true)} className="grid h-[200px] w-[160px] shrink-0 place-items-center rounded-[26px] bg-wall text-muted-foreground transition-colors hover:text-foreground">
          <span className="flex flex-col items-center gap-2 text-[12.5px]"><span className="grid h-11 w-11 place-items-center rounded-full gloss-btn"><Plus className="h-5 w-5" /></span>New method</span>
        </button>
      </div>
      <AnimatePresence>{adding && <AddMethodSheet onClose={() => setAdding(false)} onAdd={(m) => setList((l) => [...l, m])} />}</AnimatePresence>
    </Card>
  );
}

/* ---------- Hero panels ---------- */
function RevenueHero() {
  const [show, setShow] = useState(true);
  return (
    <Card i={2} className="lg:col-span-2">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">Total revenue · 2026</p>
          <div className="mt-1 flex items-center gap-3">
            {show ? <Big n={revenue.total} className="text-[44px] leading-none sm:text-[60px]" /> : <span className="display-num text-[44px] leading-none sm:text-[60px]">₹ ••••••</span>}
            <button onClick={() => setShow((v) => !v)} aria-label="Hide amount" className="grid h-10 w-10 shrink-0 place-items-center rounded-full gloss-btn">{show ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}</button>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px]"><span className="capsule-done inline-flex items-center gap-1 px-2.5 py-0.5 font-semibold"><ArrowUpRight className="h-3 w-3" /> {revenue.change}%</span><span className="text-muted-foreground">vs last 6 months</span></div>
        </div>
        <span className="capsule hidden px-3 py-1.5 text-[12px] font-medium sm:inline">Jun – Nov</span>
      </div>
      <div className="mt-5"><Chart series={revenue.series} labels={revenue.months} /></div>
    </Card>
  );
}

function FundsHero({ available, onWithdraw }: { available: number; onWithdraw: () => void }) {
  return (
    <motion.section {...rise(2)} className="flex flex-col overflow-hidden rounded-[32px] bg-ink p-2 text-ink-foreground shadow-[var(--shadow-glass)]">
      <div className="money-tile relative flex flex-1 flex-col justify-center overflow-hidden rounded-[26px] px-5 pb-6 pt-5 text-center">
        {["left-3 top-3", "right-3 top-3", "left-3 bottom-3", "right-3 bottom-3"].map((p) => <span key={p} className={`absolute h-1.5 w-1.5 rounded-full bg-[var(--money-ink)] ${p}`} />)}
        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] opacity-70">Available funds</p>
        <div className="mt-1 text-[46px] leading-none sm:text-[56px]"><Big n={available} /></div>
        <p className="mt-2 text-[12.5px] font-semibold">+ ₹{inr(funds.change)} today · ₹{inr(funds.incoming)} on the way</p>
        <div className="grain absolute inset-0" />
      </div>
      <div className="grid grid-cols-2 divide-x divide-ink-foreground/15 py-1">
        <button onClick={onWithdraw} className="flex h-12 items-center justify-center gap-2 text-[14px] font-medium transition-opacity hover:opacity-80"><ArrowDownToLine className="h-4 w-4" /> Withdraw</button>
        <button className="flex h-12 items-center justify-center gap-2 text-[14px] font-medium transition-opacity hover:opacity-80"><ArrowUpRight className="h-4 w-4" /> Statement</button>
      </div>
    </motion.section>
  );
}

function WithdrawSheet({ max, onClose, onDone }: { max: number; onClose: () => void; onDone: (w: Withdrawal) => void }) {
  const [amt, setAmt] = useState(String(Math.min(25000, max)));
  const [to, setTo] = useState(seedMethods.find((m) => m.kind === "bank")?.id ?? "");
  const [stage, setStage] = useState<"form" | "sending" | "done">("form");
  const n = Number(amt) || 0;
  const target = seedMethods.find((m) => m.id === to);
  const go = () => { setStage("sending"); setTimeout(() => { setStage("done"); onDone({ id: `w${Date.now()}`, amount: n, to: target ? `${target.label} ${target.detail.slice(0, 9)}` : "Bank", date: "Today", status: "processing" }); }, 1100); };
  return (
    <motion.div className="fixed inset-0 z-50 grid place-items-end bg-foreground/20 p-3 backdrop-blur-sm sm:place-items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div onClick={(e) => e.stopPropagation()} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={{ type: "spring", stiffness: 320, damping: 30 }} className="w-full max-w-md rounded-[30px] bg-popover p-5 shadow-[var(--shadow-glass)]">
        {stage === "done" ? (
          <div className="py-6 text-center">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 16 }} className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-success"><Check className="h-8 w-8 text-primary-foreground" strokeWidth={3} /></motion.div>
            <h3 className="mt-4 text-[17px]">₹{inr(n)} is on its way</h3>
            <p className="mt-1 text-[12.5px] text-muted-foreground">Usually reaches {target?.label ?? "your bank"} within a few hours.</p>
            <button onClick={onClose} className="mt-5 h-11 w-full rounded-full bg-ink text-sm font-medium text-ink-foreground">Done</button>
          </div>
        ) : (<>
          <div className="mb-3 flex items-center justify-between"><h3 className="text-[15px]">Request withdrawal</h3><button onClick={onClose} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full gloss-btn"><X className="h-4 w-4" /></button></div>
          <div className="rounded-[22px] bg-wall p-4 text-center">
            <div className="flex items-center justify-center text-[40px] display-num"><span>₹</span><input aria-label="Amount" inputMode="numeric" value={amt} onChange={(e) => setAmt(e.target.value.replace(/\D/g, ""))} className="w-[7ch] bg-transparent text-center outline-none" /></div>
            <p className={`text-[11.5px] ${n > max ? "text-destructive" : "text-muted-foreground"}`}>Available ₹{inr(max)}</p>
            <div className="mt-3 flex justify-center gap-1.5">{[0.25, 0.5, 1].map((f) => <button key={f} onClick={() => setAmt(String(Math.floor(max * f)))} className="capsule px-3 py-1 text-[12px] font-medium">{f === 1 ? "All" : `${f * 100}%`}</button>)}</div>
          </div>
          <p className="mb-2 mt-4 text-[12px] font-medium text-muted-foreground">Send to</p>
          <div className="space-y-2">{seedMethods.filter((m) => m.kind === "bank" || m.kind === "upi").map((m) => (
            <button key={m.id} onClick={() => setTo(m.id)} className={`capsule flex w-full items-center gap-3 px-3 py-2.5 text-left ${to === m.id ? "ring-2 ring-ring" : ""}`}>
              <Tag kind={m.kind} /><span className="min-w-0 flex-1 truncate text-[13px]">{m.label} · <span className="text-muted-foreground">{m.detail}</span></span>
              {to === m.id && <Check className="h-4 w-4 text-primary" />}
            </button>))}</div>
          <button disabled={!n || n > max || stage === "sending"} onClick={go} className="mt-5 h-11 w-full rounded-full bg-success text-sm font-medium text-primary-foreground disabled:opacity-40">{stage === "sending" ? "Sending…" : `Withdraw ₹${inr(n)}`}</button>
        </>)}
      </motion.div>
    </motion.div>
  );
}

/* ---------- Lists ---------- */
function Avatar({ name }: { name: string }) {
  return <span className="metal grid h-9 w-9 shrink-0 place-items-center rounded-full text-[12px] font-semibold">{name.split(" ").map((w) => w[0]).join("").slice(0, 2)}</span>;
}
function Row({ name, sub, amount, right, i }: { name: string; sub: ReactNode; amount: ReactNode; right?: ReactNode; i: number }) {
  return (
    <motion.li layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }} transition={{ delay: 0.03 * i, duration: 0.35, ease }} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[20px] px-2 py-2.5 transition-colors hover:bg-card">
      <Avatar name={name} />
      <div className="min-w-0"><div className="truncate text-[13px] font-medium">{name}</div><div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[11.5px] text-muted-foreground">{sub}</div></div>
      <div className="flex flex-col items-end gap-1"><div className="display-num text-[15px]">{amount}</div>{right}</div>
    </motion.li>
  );
}
const statusChip = (s: string) => {
  const map: Record<string, string> = { received: "capsule-done", done: "capsule-done", seen: "tag tag-sky", sent: "capsule text-muted-foreground", processing: "tag tag-peach", pending: "tag tag-peach", overdue: "bg-danger text-destructive-foreground rounded-full" };
  return <span className={`${map[s] ?? "capsule"} px-2 py-0.5 text-[10.5px] font-semibold capitalize`}>{s}</span>;
};

function PendingRequests() {
  const [list, setList] = useState(seedRequests);
  const [nudged, setNudged] = useState<string[]>([]);
  const total = list.reduce((a, r) => a + r.amount, 0);
  return (
    <Card i={3}>
      <Head title="Waiting from clients" sub={`₹${inr(total)} across ${list.length} invoices`} right={<span className="notif-badge relative grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[11px] font-semibold">{list.length}</span>} />
      <ul className="-mx-2"><AnimatePresence initial={false}>
        {list.map((r, i) => (
          <Row key={r.id} i={i} name={r.client} amount={`₹${inr(r.amount)}`}
            sub={<><span>{r.invoice} · due {r.due}</span><Tag kind={r.via} />{statusChip(r.status)}</>}
            right={<div className="flex gap-1">
              <button onClick={() => setNudged((n) => [...n, r.id])} disabled={nudged.includes(r.id)} className="capsule inline-flex h-7 items-center gap-1 px-2.5 text-[11px] font-medium disabled:opacity-60">{nudged.includes(r.id) ? <><Check className="h-3 w-3 text-primary" /> Reminded</> : <><Bell className="h-3 w-3" /> Remind</>}</button>
              <button onClick={() => setList((l) => l.filter((x) => x.id !== r.id))} aria-label="Mark received" title="Mark received" className="grid h-7 w-7 place-items-center rounded-full bg-success"><Check className="h-3.5 w-3.5 text-primary-foreground" strokeWidth={3} /></button>
            </div>} />
        ))}
      </AnimatePresence></ul>
      {!list.length && <p className="py-6 text-center text-[13px] text-muted-foreground">All caught up — nothing waiting.</p>}
    </Card>
  );
}

function SentHistory() {
  return (
    <Card i={4}>
      <Head title="Sent requests" sub="Payment requests you sent to clients" />
      <ul className="-mx-2">{sent.map((s, i) => <Row key={s.id} i={i} name={s.client} amount={`₹${inr(s.amount)}`} sub={<><span>{s.invoice} · {s.date}</span><Tag kind={s.via} /></>} right={statusChip(s.status)} />)}</ul>
    </Card>
  );
}

function PaymentHistory() {
  return (
    <Card i={4}>
      <Head title="Payment history" sub="Paid by clients through your checkout" />
      <ul className="-mx-2">{payments.map((p, i) => <Row key={p.id} i={i} name={p.client} amount={<span className="text-primary">+₹{inr(p.amount)}</span>} sub={<><span>{p.invoice} · {p.date}</span><Tag kind={p.via} /></>} right={<span className="text-[10.5px] text-muted-foreground">fee ₹{inr(p.fee)}</span>} />)}</ul>
    </Card>
  );
}

function WithdrawalHistory({ items }: { items: Withdrawal[] }) {
  return (
    <Card i={5}>
      <Head title="Withdrawals" sub="Money moved to your bank or UPI" />
      <ul className="-mx-2"><AnimatePresence initial={false}>{items.map((w, i) => (
        <motion.li layout key={w.id} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.03 * i, ease }} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[20px] px-2 py-2.5 hover:bg-card">
          <span className="metal grid h-9 w-9 place-items-center rounded-full"><ArrowDownToLine className="h-4 w-4" /></span>
          <div className="min-w-0"><div className="truncate text-[13px] font-medium">To {w.to}</div><div className="text-[11.5px] text-muted-foreground">{w.date}</div></div>
          <div className="flex flex-col items-end gap-1"><span className="display-num text-[15px]">−₹{inr(w.amount)}</span>{statusChip(w.status)}</div>
        </motion.li>))}</AnimatePresence></ul>
    </Card>
  );
}

function SourceStack() {
  const items = [{ k: "upi" as const, v: 46 }, { k: "bank" as const, v: 28 }, { k: "card" as const, v: 18 }, { k: "qr" as const, v: 8 }];
  return (
    <Card i={3}>
      <Head title="Where money comes from" sub="Share of this year's revenue" />
      <div className="flex flex-col items-start gap-0">
        {items.map((it, i) => { const t = kindTag[it.k]; return (
          <motion.div key={it.k} initial={{ opacity: 0, x: -20, rotate: 0 }} animate={{ opacity: 1, x: 0, rotate: i % 2 ? 2.5 : -2.5 }} whileHover={{ rotate: 0, scale: 1.04 }} transition={{ delay: 0.3 + i * 0.08, type: "spring", stiffness: 260, damping: 18 }}
            style={{ marginLeft: `${(i % 2) * 14 + i * 4}%`, zIndex: i }} className={`tag ${t.tag} -mt-1.5 flex items-center gap-2 px-4 py-2.5 text-[22px] font-semibold tracking-tight first:mt-0`}>
            <t.Icon className="h-5 w-5" strokeWidth={2.4} />{t.label}<span className="text-[13px] opacity-70">{it.v}%</span>
          </motion.div>); })}
      </div>
    </Card>
  );
}

/* ---------- Top notch ---------- */
const notchFeed = [
  { top: "Asha Foods · INV-013", main: "Paid ₹36,000 via UPI" },
  { top: "Withdrawal · ICICI 3390", main: "₹15,000 processing" },
  { top: "Kite Labs · INV-014", main: "Overdue by 5 days" },
  { top: "Nimbus Co. · INV-016", main: "Viewed your invoice" },
  { top: "This month", main: "₹87,900 earned · +44%" },
];
function Notch() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % notchFeed.length), 3200);
    return () => clearInterval(t);
  }, [paused]);
  const item = notchFeed[i] ?? notchFeed[0]!;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center md:pl-[100px]">
      <motion.button layout onClick={() => setPaused((p) => !p)} aria-label={paused ? "Resume live updates" : "Pause live updates"} title={paused ? "Paused · click to resume" : "Live · click to pause"}
        transition={{ type: "spring", stiffness: 380, damping: 32 }} className="notch pointer-events-auto flex min-w-[220px] flex-col items-center px-6 pb-2.5 pt-2 text-center">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={i} initial={{ opacity: 0, y: 6, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -6, filter: "blur(4px)" }} transition={{ duration: 0.35, ease }} className="whitespace-nowrap">
            <div className="text-[10.5px] text-ink-foreground/55">{item.top}</div>
            <div className="flex items-center justify-center gap-2 text-[13px] font-medium">
              <span className="pix grid grid-cols-3 gap-[1.5px]">{Array.from({ length: 9 }, (_, k) => <span key={k} style={{ animationDelay: `${(k * 137) % 900}ms` }} />)}</span>
              {item.main}
              {paused && <span className="rounded-full bg-ink-foreground/15 px-1.5 text-[9.5px]">Paused</span>}
            </div>
          </motion.div>
        </AnimatePresence>
      </motion.button>
    </div>
  );
}

/* ---------- Page ---------- */
type Mode = "manual" | "auto";
export function MoneyPage({ top }: { top: ReactNode }) {
  const [mode, setMode] = useState<Mode>("auto");
  const [available, setAvailable] = useState(funds.available);
  const [wds, setWds] = useState(seedW);
  const [withdrawing, setWithdrawing] = useState(false);
  return (
    <div>
      <Notch />
      <motion.header {...rise(0)} className="grid grid-cols-1 items-center gap-4 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0 pt-1">
          <p className="text-[12px] text-muted-foreground">Your earnings, methods and payouts</p>
          <h1 className="text-[26px] leading-tight sm:text-[32px]">Money</h1>
        </div>
        <div className="min-w-0">{top}</div>
      </motion.header>
      <div className="mt-5 grid grid-cols-1 items-center gap-3 md:grid-cols-[auto_minmax(0,1fr)]">
        <div role="tablist" aria-label="Payment mode" className="glass glass-thin relative flex w-full rounded-full p-1 md:w-auto">
          {([["manual", "Manual", Hand], ["auto", "Automatic", Zap]] as const).map(([id, label, Icon]) => (
            <button key={id} role="tab" aria-selected={mode === id} onClick={() => setMode(id)} className={`relative flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-5 text-[13px] font-medium transition-colors md:flex-none ${mode === id ? "text-ink-foreground" : "text-muted-foreground hover:text-foreground"}`}>
              {mode === id && <motion.span layoutId="money-mode" className="ink-ball absolute inset-0 rounded-full" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <Icon className="relative h-3.5 w-3.5" /> <span className="relative">{label}</span>
            </button>))}
        </div>
        <motion.p key={mode} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex min-w-0 items-center gap-1.5 text-[12px] text-muted-foreground md:justify-end">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary" />
          {mode === "manual" ? "Clients pay you directly to your UPI, bank, QR or card shown on invoices." : "Clients pay through our checkout. Money collects here and you withdraw any time."}
        </motion.p>
      </div>

      <div className="mt-6 flex flex-col gap-6">
        <Methods />
        <AnimatePresence mode="wait">
          <motion.div key={mode} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.3, ease }} className="grid gap-6 lg:grid-cols-3">
            {mode === "manual" ? (<>
              <RevenueHero />
              <SourceStack />
              <div className="lg:col-span-2"><PendingRequests /></div>
              <SentHistory />
            </>) : (<>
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
      </div>
      <AnimatePresence>{withdrawing && <WithdrawSheet max={available} onClose={() => setWithdrawing(false)} onDone={(w) => { setAvailable((a) => a - w.amount); setWds((l) => [w, ...l]); }} />}</AnimatePresence>
    </div>
  );
}
