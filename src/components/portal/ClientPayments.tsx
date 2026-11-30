import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { useState, type ReactNode } from "react";
import { BadgeCheck, Building2, Check, ChevronDown, Clock, Copy, CreditCard, Download, FileText, Landmark, Mail, MessageCircle, QrCode, Receipt, Send, ShieldCheck, Smartphone, X } from "lucide-react";
import { gstSplit, history as seedHistory, markPaid, payOptions, payeeBank, paymentRequest as req, plan as seedPlan, planSummary, project, type ClientPayment, type Instalment, type PayVia } from "@/data/clientPayments";
import { inr, useCountUp } from "./useCountUp";

const ease = [0.22, 1, 0.36, 1] as const;
const spring = { type: "spring", stiffness: 380, damping: 32 } as const;
const rise = (i = 0) => ({ initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.04 * i, duration: 0.45, ease } });

const viaMeta: Record<PayVia, { label: string; tag: string; Icon: typeof CreditCard }> = {
  upi: { label: "UPI", tag: "tag-lime", Icon: Smartphone },
  card: { label: "Card", tag: "tag-lilac", Icon: CreditCard },
  netbanking: { label: "Net banking", tag: "tag-sky", Icon: Landmark },
  bank: { label: "Bank transfer", tag: "tag-peach", Icon: Building2 },
};

type ReqState = "due" | "confirming" | "paid";
type PaidInfo = { via: PayVia; receipt: string; date: string };

function Via({ via }: { via: PayVia }) {
  const t = viaMeta[via];
  return <span className={`tag ${t.tag} inline-flex shrink-0 items-center gap-1 px-2 py-0.5 text-[11px] font-semibold`}><t.Icon className="h-3 w-3" strokeWidth={2.4} />{t.label}</span>;
}

function Amount({ n, className = "" }: { n: number; className?: string }) {
  const v = useCountUp(n);
  const [a, b] = inr(v).split(/,(?=[^,]*$)/);
  return <span className={`display-num ${className}`}><span className="align-top text-[0.45em] text-foreground/50">₹</span>{b ? <>{a},<span className="opacity-45">{b}</span></> : a}</span>;
}

function DownloadBtn({ label = "Download receipt" }: { label?: string }) {
  const [got, setGot] = useState(false);
  return (
    <motion.button whileTap={{ scale: 0.9 }} onClick={() => { setGot(true); setTimeout(() => setGot(false), 1600); }} aria-label={label} title={label} className="gloss-btn grid h-9 w-9 shrink-0 place-items-center rounded-full">
      <AnimatePresence mode="wait" initial={false}>
        {got ? <motion.span key="ok" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}><Check className="h-4 w-4 text-primary" strokeWidth={3} /></motion.span>
          : <motion.span key="dl" initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 6, opacity: 0 }}><Download className="h-4 w-4" /></motion.span>}
      </AnimatePresence>
    </motion.button>
  );
}

/* ---------- Payment request ---------- */
function RequestCard({ state, paid, onPay }: { state: ReqState; paid: PaidInfo | null; onPay: () => void }) {
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [asked, setAsked] = useState(false);
  const { base, gst } = gstSplit(req.amount, req.gstRate);
  const chip = state === "paid" ? <span className="capsule-done px-2.5 py-1 text-[11px] font-semibold">Paid</span>
    : state === "confirming" ? <span className="tag tag-sky shrink-0 whitespace-nowrap px-2.5 py-1 text-[11px] font-semibold">Confirming transfer</span>
    : <span className="tag tag-peach inline-flex shrink-0 items-center gap-1 whitespace-nowrap px-2.5 py-1 text-[11px] font-semibold"><Clock className="h-3 w-3" strokeWidth={2.4} /> Due {req.due}</span>;

  return (
    <motion.section {...rise(1)} className="glass relative overflow-hidden rounded-[32px] bg-glass-strong p-5 sm:rounded-[40px] sm:p-7">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="metal grid h-11 w-11 shrink-0 place-items-center rounded-full"><Receipt className="h-[18px] w-[18px] text-primary" /></span>
          <div className="min-w-0">
            <p className="text-[13px] font-medium uppercase tracking-[0.06em] text-muted-foreground">Payment request</p>
            <p className="truncate text-[13px] text-muted-foreground">From {project.freelancer} · Issued {req.issued}</p>
          </div>
        </div>
        {chip}
      </div>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="truncate text-[20px] font-semibold tracking-[-0.02em] sm:text-[22px]">{req.title}</h2>
          <p className="text-[13px] text-muted-foreground">{req.invoice} · {req.milestone} · {project.name}</p>
        </div>
        <Amount n={req.amount} className="text-[40px] leading-none sm:text-[52px]" />
      </div>

      <div className="mt-5 flex items-start gap-2.5">
        <span className="bg-success grid h-8 w-8 shrink-0 place-items-center rounded-full text-[12px] font-semibold text-primary-foreground">{project.payee[0]}</span>
        <p className="gloss-btn rounded-[20px] rounded-tl-md px-4 py-2.5 text-[13px] leading-snug">{req.note}</p>
      </div>

      <div className="mt-5 rounded-[24px] bg-muted/60">
        <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left">
          <span className="text-[13px] font-medium">What this covers</span>
          <span className="flex items-center gap-2 text-[12px] text-muted-foreground">Incl. {req.gstRate * 100}% GST <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} /></span>
        </button>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease }} className="overflow-hidden">
              <dl className="space-y-2 px-4 pb-4 text-[13px]">
                {req.lines.map((l) => <div key={l.label} className="flex justify-between gap-3"><dt className="text-muted-foreground">{l.label}</dt><dd className="display-num">₹{inr(l.amount)}</dd></div>)}
                <div className="flex justify-between gap-3 border-t border-border/70 pt-2"><dt className="text-muted-foreground">Subtotal</dt><dd className="display-num">₹{inr(base)}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">GST {req.gstRate * 100}%</dt><dd className="display-num">₹{inr(gst)}</dd></div>
                <div className="flex justify-between gap-3 font-semibold"><dt>Total</dt><dd className="display-num">₹{inr(req.amount)}</dd></div>
              </dl>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {state === "paid" && paid ? (
          <motion.div key="paid" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="mt-5 flex items-center gap-3 rounded-[24px] bg-accent/60 p-3 pl-4">
            <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={spring} className="bg-success grid h-10 w-10 shrink-0 place-items-center rounded-full text-primary-foreground"><Check className="h-5 w-5" strokeWidth={3} /></motion.span>
            <div className="min-w-0 flex-1"><p className="text-[14px] font-medium">Paid {paid.date} via {viaMeta[paid.via].label}</p><p className="truncate text-[12px] text-muted-foreground">Receipt {paid.receipt} sent to asha@ashafoods.in</p></div>
            <DownloadBtn />
          </motion.div>
        ) : state === "confirming" ? (
          <motion.div key="confirming" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-5 flex items-center gap-3 rounded-[24px] bg-muted/60 p-3 pl-4">
            <motion.span className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary" animate={{ scale: [1, 1.5, 1] }} transition={{ duration: 1.4, repeat: Infinity }} />
            <p className="min-w-0 flex-1 text-[13px]">You marked the bank transfer as sent. {project.payee.split(" ")[0]} will confirm once it lands, usually within a day.</p>
          </motion.div>
        ) : (
          <motion.div key="due" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-5 flex flex-col gap-2 sm:flex-row">
            <motion.button whileTap={{ scale: 0.97 }} onClick={onPay} className="bg-success flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-primary-foreground sm:w-auto sm:flex-1">Pay ₹{inr(req.amount)}</motion.button>
            <div className="flex gap-2">
              <Link to="/client/documents" className="gloss-btn flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-medium sm:flex-none"><FileText className="h-4 w-4" /> Invoice</Link>
              <button onClick={() => setAsking((v) => !v)} className="gloss-btn flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-medium sm:flex-none"><MessageCircle className="h-4 w-4" /> {asked ? "Asked" : "Ask"}</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {asking && state === "due" && (
          <motion.form initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease }}
            onSubmit={(e) => { e.preventDefault(); setAsked(true); setAsking(false); }} className="overflow-hidden">
            <div className="mt-3 flex items-end gap-2">
              <textarea required rows={2} placeholder={`Ask ${project.payee.split(" ")[0]} about this payment, e.g. can I pay in two parts?`} className="gloss-btn min-w-0 flex-1 resize-none rounded-[18px] p-3 text-[13px] outline-none" />
              <button aria-label="Send question" className="bg-success grid h-11 w-11 shrink-0 place-items-center rounded-full text-primary-foreground"><Send className="h-4 w-4" /></button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
      {asked && state === "due" && <p className="mt-3 text-[12.5px] text-muted-foreground">Question sent. {project.payee.split(" ")[0]} usually replies within a few hours.</p>}
    </motion.section>
  );
}

/* ---------- Payment plan ---------- */
function PlanCard({ items }: { items: Instalment[] }) {
  const s = planSummary(items);
  return (
    <motion.section {...rise(2)} className="glass glass-thin tint-lime flex flex-col gap-5 rounded-[32px] p-5 sm:rounded-[40px] sm:p-7">
      <div>
        <p className="text-[13px] font-medium uppercase tracking-[0.06em] text-muted-foreground">Payment plan</p>
        <p className="text-[13px] text-muted-foreground">{project.name} · Contract ₹{inr(s.total)}</p>
      </div>
      <div>
        <p className="text-[13px] text-muted-foreground">Paid so far</p>
        <Amount n={s.paid} className="text-[32px] leading-none sm:text-[38px]" />
      </div>
      <div>
        <div className="flex h-2.5 gap-1">
          {items.map((it, i) => (
            <div key={it.id} className="h-full overflow-hidden rounded-full bg-glass-strong" style={{ width: `${it.share}%` }}>
              <motion.div className={`h-full rounded-full ${it.status === "paid" ? "bg-progress" : "bg-transparent"}`} initial={{ width: 0 }} animate={{ width: it.status === "paid" ? "100%" : 0 }} transition={{ duration: 0.8, ease, delay: 0.2 + i * 0.15 }} />
            </div>
          ))}
        </div>
        <p className="mt-2 text-[13px] text-muted-foreground">{s.pct}% paid · {s.due ? `₹${inr(s.due)} left` : "All settled 🎉"}</p>
      </div>
      <ol className="flex flex-col gap-2">
        {items.map((it) => (
          <motion.li layout key={it.id} className="flex items-center gap-3 rounded-[20px] bg-glass-strong px-3 py-2.5">
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${it.status === "paid" ? "bg-success text-primary-foreground" : "gloss-btn ring-4 ring-accent"}`}>
              {it.status === "paid" ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <motion.span className="h-2 w-2 rounded-full bg-primary" animate={{ scale: [1, 1.5, 1] }} transition={{ duration: 1.4, repeat: Infinity }} />}
            </span>
            <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-medium">{it.label} <span className="text-muted-foreground">· {it.share}%</span></p><p className="text-[11.5px] text-muted-foreground">{it.invoice} · {it.status === "paid" ? `Paid ${it.date}` : `Due ${it.date}`}</p></div>
            <span className="display-num text-[14px]">₹{inr(it.amount)}</span>
          </motion.li>
        ))}
      </ol>
    </motion.section>
  );
}

/* ---------- History ---------- */
function HistoryRow({ p, i }: { p: ClientPayment; i: number }) {
  const [open, setOpen] = useState(false);
  return (
    <motion.li layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04, duration: 0.35, ease } }} className="glass rounded-[24px] p-2.5 pr-3">
      <div className="flex items-center gap-3 sm:gap-4">
        <span className="metal grid h-11 w-11 shrink-0 place-items-center rounded-full"><Receipt className="h-[18px] w-[18px] text-primary" /></span>
        <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="min-w-0 flex-1 text-left">
          <p className="truncate text-[13.5px] font-medium">{p.title} <span className="text-muted-foreground">· {p.invoice}</span></p>
          <p className="flex min-w-0 items-center gap-1.5 text-[12px] text-muted-foreground"><span className="shrink-0">{p.date}</span><span className="hidden sm:inline"><Via via={p.via} /></span><span className="truncate">{p.viaDetail}</span></p>
        </button>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="display-num text-[15px]">₹{inr(p.amount)}</span>
          <span className="capsule-done px-2 py-0.5 text-[10.5px] font-semibold">Paid</span>
        </div>
        <DownloadBtn />
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.dl initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease }}
            className="grid grid-cols-2 gap-x-4 gap-y-2 overflow-hidden px-2 text-[12px] sm:grid-cols-4 sm:pl-[60px]">
            {[["Paid with", `${viaMeta[p.via].label} · ${p.viaDetail}`], ["Reference", p.ref], ["Receipt", p.receipt], ["GST included", `₹${inr(gstSplit(p.amount, req.gstRate).gst)}`]].map(([k, v]) => (
              <div key={k} className="min-w-0 pt-3"><dt className="text-muted-foreground">{k}</dt><dd className="truncate font-medium">{v}</dd></div>
            ))}
          </motion.dl>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

function History({ items }: { items: ClientPayment[] }) {
  const total = items.reduce((a, p) => a + p.amount, 0);
  return (
    <motion.section {...rise(4)} className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-3 px-1">
        <div><h2 className="text-[14px] font-semibold tracking-[-0.02em] sm:text-[15px]">Payment history</h2><p className="text-[12px] text-muted-foreground">₹{inr(total)} paid across {items.length} payment{items.length === 1 ? "" : "s"} · tap a row for details</p></div>
        <button className="gloss-btn flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium"><Download className="h-3.5 w-3.5" /> Statement</button>
      </div>
      <motion.ul layout className="flex flex-col gap-2.5">
        <AnimatePresence initial={false}>{items.map((p, i) => <HistoryRow key={p.id} p={p} i={i} />)}</AnimatePresence>
      </motion.ul>
    </motion.section>
  );
}

function Trust() {
  const items: [typeof ShieldCheck, string, string][] = [
    [ShieldCheck, "Secure checkout", "Payments are encrypted end to end"],
    [Mail, "Receipt by email", "GST invoice & receipt to asha@ashafoods.in"],
    [BadgeCheck, `Paying ${project.freelancer}`, `GSTIN ${project.gstin}`],
  ];
  return (
    <motion.section {...rise(5)} className="grid gap-3 sm:grid-cols-3">
      {items.map(([Icon, t, s]) => (
        <div key={t} className="glass glass-thin flex items-center gap-3 rounded-[24px] bg-glass-strong p-3.5">
          <span className="gloss-btn grid h-9 w-9 shrink-0 place-items-center rounded-2xl"><Icon className="h-[18px] w-[18px] text-primary" /></span>
          <div className="min-w-0"><p className="truncate text-[13px] font-semibold">{t}</p><p className="truncate text-[12px] text-muted-foreground">{s}</p></div>
        </div>
      ))}
    </motion.section>
  );
}

/* ---------- Pay sheet ---------- */
function CopyRow({ k, v }: { k: string; v: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="flex items-center gap-2 py-1.5">
      <span className="w-20 shrink-0 text-[12px] text-muted-foreground">{k}</span>
      <span className="min-w-0 flex-1 truncate font-mono text-[12.5px]">{v}</span>
      <button onClick={() => { navigator.clipboard?.writeText(v).catch(() => {}); setOk(true); setTimeout(() => setOk(false), 1400); }} aria-label={`Copy ${k}`} className="gloss-btn grid h-8 w-8 shrink-0 place-items-center rounded-full">
        {ok ? <Check className="h-3.5 w-3.5 text-primary" strokeWidth={3} /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

function PaySheet({ onClose, onDone }: { onClose: () => void; onDone: (via: PayVia) => void }) {
  const [via, setVia] = useState<PayVia>("upi");
  const [upi, setUpi] = useState("asha@okicici");
  const [bank, setBank] = useState("HDFC");
  const [stage, setStage] = useState<"choose" | "paying" | "done">("choose");
  const manual = via === "bank";
  const ready = via !== "upi" || /^[\w.-]+@[\w]+$/.test(upi);
  const go = () => { setStage("paying"); setTimeout(() => { setStage("done"); onDone(via); }, manual ? 500 : 1300); };

  const detail: Record<PayVia, ReactNode> = {
    upi: (
      <div className="flex items-center gap-3">
        <input aria-label="Your UPI ID" value={upi} onChange={(e) => setUpi(e.target.value.trim())} placeholder="yourname@bank" className="capsule h-11 min-w-0 flex-1 px-4 text-[13px] outline-none" />
        <span className="text-[12px] text-muted-foreground">or</span>
        <span className="gloss-btn flex h-11 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium"><QrCode className="h-4 w-4" /> Scan QR</span>
      </div>
    ),
    card: (
      <div className="capsule flex items-center gap-3 px-4 py-2.5">
        <CreditCard className="h-4 w-4 text-muted-foreground" />
        <span className="min-w-0 flex-1 text-[13px]">HDFC Visa <span className="font-mono text-muted-foreground">•••• 2291</span></span>
        <span className="text-[11.5px] text-muted-foreground">Saved</span>
      </div>
    ),
    netbanking: (
      <div className="flex flex-wrap gap-2">
        {["HDFC", "ICICI", "SBI", "Axis", "Kotak"].map((b) => (
          <button key={b} onClick={() => setBank(b)} className={`capsule h-9 px-4 text-[12.5px] font-medium ${bank === b ? "ring-2 ring-ring" : ""}`}>{b}</button>
        ))}
      </div>
    ),
    bank: (
      <div className="rounded-[20px] bg-wall px-4 py-2">
        <CopyRow k="Name" v={payeeBank.name} />
        <CopyRow k="Account" v={payeeBank.account} />
        <CopyRow k="IFSC" v={payeeBank.ifsc} />
        <CopyRow k="Reference" v={req.invoice} />
      </div>
    ),
  };

  return (
    <motion.div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="absolute inset-0 bg-foreground/20 backdrop-blur-sm" onClick={stage === "paying" ? undefined : onClose} />
      <motion.div role="dialog" aria-label="Pay invoice" initial={{ y: 40, scale: 0.97 }} animate={{ y: 0, scale: 1 }} exit={{ y: 30, scale: 0.98, opacity: 0 }} transition={spring}
        className="glass relative max-h-[92vh] w-full max-w-[520px] overflow-y-auto rounded-[32px] bg-glass-strong">
        <AnimatePresence mode="wait" initial={false}>
          {stage === "done" ? (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="p-6 text-center">
              <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 300, damping: 16 }} className="bg-success mx-auto grid h-16 w-16 place-items-center rounded-full text-primary-foreground"><Check className="h-8 w-8" strokeWidth={3} /></motion.div>
              <h3 className="mt-4 text-[18px]">{manual ? "Transfer marked as sent" : `₹${inr(req.amount)} paid`}</h3>
              <p className="mx-auto mt-1 max-w-[340px] text-[13px] text-muted-foreground">
                {manual ? `${project.payee.split(" ")[0]} will confirm once the money lands. We'll send your receipt then.` : `Receipt and GST invoice for ${req.invoice} are on their way to asha@ashafoods.in.`}
              </p>
              <button onClick={onClose} className="mt-6 h-11 w-full rounded-full bg-ink text-[14px] font-medium text-ink-foreground">Done</button>
            </motion.div>
          ) : (
            <motion.div key="choose" exit={{ opacity: 0, x: -20 }}>
              <div className="flex items-start justify-between gap-3 p-5 pb-3">
                <div className="min-w-0">
                  <p className="text-[12px] text-muted-foreground">{req.invoice} · {req.title}</p>
                  <h3 className="text-[18px]">Pay {project.freelancer}</h3>
                </div>
                <button onClick={onClose} disabled={stage === "paying"} aria-label="Close" className="capsule grid h-8 w-8 shrink-0 place-items-center text-muted-foreground"><X className="h-3.5 w-3.5" /></button>
              </div>
              <div className="mx-5 rounded-[22px] bg-popover p-4 text-center shadow-soft">
                <p className="display-num text-[34px] leading-none">₹{inr(req.amount)}</p>
                <p className="mt-1 text-[12px] text-muted-foreground">Incl. ₹{inr(gstSplit(req.amount, req.gstRate).gst)} GST · No extra fees</p>
              </div>
              <div className="p-5">
                <p className="mb-2 text-[12px] font-medium text-muted-foreground">Pay with</p>
                <div className="grid grid-cols-2 gap-2">
                  {payOptions.map((o) => { const t = viaMeta[o.id]; const on = via === o.id; return (
                    <button key={o.id} onClick={() => setVia(o.id)} className={`capsule flex items-center gap-2.5 p-2.5 text-left transition-shadow ${on ? "ring-2 ring-ring" : ""}`}>
                      <span className={`tag ${t.tag} grid h-8 w-8 shrink-0 place-items-center rounded-full`}><t.Icon className="h-4 w-4" strokeWidth={2.2} /></span>
                      <span className="min-w-0"><span className="block text-[13px] font-medium">{o.label}</span><span className="block truncate text-[11px] text-muted-foreground">{o.hint}</span></span>
                    </button>); })}
                </div>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={via} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.2 }} className="mt-4">{detail[via]}</motion.div>
                </AnimatePresence>
                <motion.button whileTap={{ scale: 0.97 }} disabled={!ready || stage === "paying"} onClick={go}
                  className="bg-success mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-primary-foreground disabled:opacity-50">
                  {stage === "paying" ? <motion.span className="h-4 w-4 rounded-full border-2 border-primary-foreground border-t-transparent" animate={{ rotate: 360 }} transition={{ duration: 0.7, repeat: Infinity, ease: "linear" }} />
                    : manual ? "I've sent the transfer" : via === "netbanking" ? `Continue to ${bank} · ₹${inr(req.amount)}` : `Pay ₹${inr(req.amount)}`}
                </motion.button>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-[11.5px] text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5 text-primary" /> Goes straight to {project.freelancer}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}

/* ---------- Page ---------- */
export function PaymentsPage({ top }: { top: ReactNode }) {
  const [state, setState] = useState<ReqState>("due");
  const [plan, setPlan] = useState(seedPlan);
  const [items, setItems] = useState(seedHistory);
  const [paid, setPaid] = useState<PaidInfo | null>(null);
  const [paying, setPaying] = useState(false);
  const s = planSummary(plan);

  const done = (via: PayVia) => {
    if (via === "bank") { setState("confirming"); return; }
    const info: PaidInfo = { via, receipt: "RCPT-0015", date: "Today" };
    setPaid(info);
    setState("paid");
    setPlan((p) => markPaid(p, req.invoice, "Today"));
    setItems((l) => [{ id: "h3", invoice: req.invoice, title: req.title, amount: req.amount, via, viaDetail: via === "upi" ? "asha@okicici" : via === "card" ? "HDFC •••• 2291" : "Net banking", date: "Today", ref: via === "upi" ? "UPI 433510298841" : "TXN 90417736", receipt: info.receipt }, ...l]);
  };

  return (
    <>
      <div className="flex flex-col-reverse gap-4">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, ease }}>
          <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-muted-foreground">Paying {project.freelancer}</p>
          <h1 className="mt-1 text-[26px] sm:text-[30px]">Payments</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">{state === "due" ? `1 request open · ₹${inr(req.amount)} due ${req.due}` : state === "confirming" ? "Bank transfer waiting for confirmation" : "You're all paid up"} · ₹{inr(s.paid)} paid so far</p>
        </motion.div>
        <div className="sticky-top">{top}</div>
      </div>

      <div className="mt-7 flex flex-col gap-8 sm:gap-10">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <RequestCard state={state} paid={paid} onPay={() => setPaying(true)} />
          <PlanCard items={plan} />
        </div>
        <History items={items} />
        <Trust />
      </div>

      <AnimatePresence>{paying && <PaySheet onClose={() => setPaying(false)} onDone={done} />}</AnimatePresence>
    </>
  );
}
