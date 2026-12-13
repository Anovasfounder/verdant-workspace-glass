import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { BadgeCheck, Building2, Check, ChevronDown, Copy, CreditCard, Download, IndianRupee, Landmark, MessageCircle, Printer, ShieldCheck, Smartphone } from "lucide-react";
import { gstSplit, markPaid, payOptions, planSummary, type ClientPayment, type Instalment, type PayVia } from "@/data/clientPayments";
import { useWorkspaceData } from "@/data/workspace";
import { daysUntil } from "@/lib/dates";
import { CountUp, inr } from "./useCountUp";
import { Pop } from "./Pop";
import { haptic, useSheet } from "./Sheet";
import { Thumb } from "./TopMenus";
import { EventRow, SectionHead, SlideToAct, Toast, WeekCalendar, Widget, ease } from "./Widgets";
import { Celebrate, type Celebration } from "./Gifts";
import { reveal } from "./reveal";
import { pipe, docOpener, pipelineStore, usePipeline } from "@/lib/pipeline-store";
const pipelineDocs = () => pipelineStore.get().docs;
import { downloadCsv } from "@/lib/download";

const viaMeta: Record<PayVia, { label: string; tag: string; Icon: typeof CreditCard; saved: string }> = {
  upi: { label: "UPI", tag: "tag-lime", Icon: Smartphone, saved: "UPI app" },
  card: { label: "Card", tag: "tag-lilac", Icon: CreditCard, saved: "Debit or credit card" },
  netbanking: { label: "Net banking", tag: "tag-sky", Icon: Landmark, saved: "Net banking" },
  bank: { label: "Bank transfer", tag: "tag-peach", Icon: Building2, saved: "NEFT / IMPS" },
};
type PayState = "idle" | "busy" | "done";
/** The receipt the paper trail issued for an invoice number, if any. */
function receiptFor(invoice: string) {
  const docs = pipelineDocs();
  const inv = docs.find((d) => d.kind === "invoice" && d.number === invoice);
  return inv ? docs.find((d) => d.kind === "receipt" && d.parentId === inv.id)?.id ?? null : null;
}

/** The open payment request and who it's paid to. Only used under PaymentView, which renders when both exist. */
function usePayment() {
  const d = useWorkspaceData();
  const { request, project, payee } = d.clientPayments;
  const studioProject = project!;
  return { req: request!, project: studioProject, payeeBank: payee ?? { name: studioProject.freelancer, bank: "", account: "", ifsc: "", upi: "" }, client: d.client, launch: d.clientProjects.project, studio: studioProject.payee.split(" ")[0] || studioProject.freelancer };
}

function Amount({ n, className = "" }: { n: number; className?: string }) {
  return <CountUp to={n} className={`display-num ${className}`} />;
}

/* ---------- Pay widget (from / to + slide to pay) ---------- */
function PayWidget({ via, setVia, state, confirming, onPay }: { via: PayVia; setVia: (v: PayVia) => void; state: PayState; confirming: boolean; onPay: () => void }) {
  const [picking, setPicking] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const { req, project, payeeBank, client, studio } = usePayment();
  const m = viaMeta[via];
  const { gst } = gstSplit(req.amount, req.gstRate);
  const manual = via === "bank";
  const copy = (k: string, v: string) => { navigator.clipboard?.writeText(v).catch(() => {}); haptic(); setCopied(k); setTimeout(() => setCopied(null), 1300); };
  return (
    <Widget i={1} innerClassName="p-5 sm:p-7"
      footer={
        <div className="mt-2">
          {state === "done" ? (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex h-[76px] items-center gap-3 rounded-[26px] bg-success px-4 text-primary-foreground">
              <motion.span initial={{ scale: 0 }} animate={{ scale: [0, 1.25, 1] }} className="grid h-11 w-11 place-items-center rounded-full bg-white/25"><Check className="h-6 w-6" strokeWidth={3} /></motion.span>
              <div className="min-w-0 flex-1"><p className="text-[15px] font-semibold">₹{inr(req.amount)} paid</p><p className="truncate text-[12px] opacity-85">Your receipt is on its way to {client.user.email || "your email"}</p></div>
              <button aria-label="Open receipt" onClick={() => { const r = receiptFor(req.invoice); if (r) docOpener.open(r); }} className="grid h-10 w-10 place-items-center rounded-full bg-white/25"><Download className="h-4 w-4" /></button>
            </motion.div>
          ) : confirming ? (
            <div className="flex h-[76px] items-center gap-3 rounded-[26px] bg-[oklch(0.62_0.13_150/0.12)] px-5">
              <span className="anim-pulse h-3 w-3 rounded-full bg-primary" />
              <p className="text-[13px]">Transfer marked as sent. {studio} confirms once it lands, usually within a day.</p>
            </div>
          ) : (
            <SlideToAct label={manual ? "Slide once you've sent it" : `Slide to pay ₹${inr(req.amount)}`} busyLabel={manual ? `Telling ${studio}…` : `Paying via ${m.label}…`} doneLabel="Paid" state={state} onComplete={onPay} />
          )}
        </div>
      }>
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-[15px] text-muted-foreground">From <span className="font-medium text-foreground">{client.user.company || client.user.name || "You"}</span></p>
        <div className="relative">
          <motion.button whileTap={{ scale: 0.94 }} disabled={state !== "idle" || confirming} onClick={() => { haptic(); setPicking((v) => !v); }}
            className={`tag ${m.tag} flex h-9 items-center gap-1.5 px-3 text-[12.5px] font-semibold disabled:opacity-60`}>
            <m.Icon className="h-4 w-4" strokeWidth={2.2} />{m.label}<ChevronDown className={`h-3.5 w-3.5 transition-transform ${picking ? "rotate-180" : ""}`} />
          </motion.button>
          <Pop open={picking} onClose={() => setPicking(false)} width={300} label="Pay with">
            <p className="px-2 pb-2 pt-1 text-[13px] font-medium text-muted-foreground">Pay with</p>
            <ul className="flex flex-col gap-1">
              {payOptions.map((o) => { const t = viaMeta[o.id]; return (
                <li key={o.id}>
                  <button onClick={() => { setVia(o.id); setPicking(false); haptic(); }} className={`flex w-full items-center gap-3 rounded-[18px] px-2.5 py-2 text-left transition-colors hover:bg-muted/70 ${via === o.id ? "bg-muted/70" : ""}`}>
                    <span className={`tag ${t.tag} grid h-9 w-9 shrink-0 place-items-center rounded-full`}><t.Icon className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1"><span className="block text-[14px]">{o.label}</span><span className="block truncate text-[11.5px] text-muted-foreground">{o.id === "bank" ? o.hint : `Saved · ${t.saved}`}</span></span>
                    {via === o.id && <Check className="h-4 w-4 text-primary" strokeWidth={3} />}
                  </button>
                </li>); })}
            </ul>
          </Pop>
        </div>
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <p className="leading-none"><span className="align-top text-[22px] text-foreground/45">₹</span><Amount n={req.amount} className="text-[44px] leading-none sm:text-[64px]" /></p>
        <p className="shrink-0 whitespace-nowrap pb-2 text-right text-[12px] text-muted-foreground">Incl. ₹{inr(gst)} GST<br />No extra fees</p>
      </div>
      <div className="relative my-5 flex items-center">
        <span className="h-px flex-1 bg-border" />
        <span className="mx-2 rounded-full bg-muted px-4 py-1.5 text-[12.5px] text-muted-foreground">{req.invoice} · due {req.due}</span>
        <span className="h-px flex-1 bg-border" />
      </div>
      <p className="flex items-center gap-2 text-[15px] text-muted-foreground">To <span className="font-medium text-foreground">{project.freelancer}</span><BadgeCheck className="h-4 w-4 text-primary" /></p>
      <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em]">{req.title}</p>
      <p className="text-[13px] text-muted-foreground">{req.milestone} · {project.name} · via {m.label === "Bank transfer" ? "bank" : m.saved}</p>
      <AnimatePresence initial={false}>
        {manual && state === "idle" && !confirming && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease }} className="overflow-hidden">
            <div className="mt-4 rounded-[20px] bg-muted/60 px-4 py-2">
              {[["Name", payeeBank.name], ["Account", payeeBank.account], ["IFSC", payeeBank.ifsc], ["Reference", req.invoice]].map(([k, v]) => (
                <div key={k} className="flex items-center gap-2 py-1.5">
                  <span className="w-20 shrink-0 text-[12px] text-muted-foreground">{k}</span><span className="min-w-0 flex-1 truncate tabular-nums text-[12.5px]">{v}</span>
                  <motion.button whileTap={{ scale: 0.85 }} onClick={() => copy(k!, v!)} aria-label={`Copy ${k}`} className="gloss-btn grid h-8 w-8 place-items-center rounded-full">{copied === k ? <Check className="h-3.5 w-3.5 text-primary" strokeWidth={3} /> : <Copy className="h-3.5 w-3.5" />}</motion.button>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Widget>
  );
}

/* ---------- Calendar widget ---------- */
/** WeekCalendar's day key: month index * 100 + day. */
const dayKey = (d: Date) => d.getMonth() * 100 + d.getDate();
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
function DueCalendar({ paid }: { paid: boolean }) {
  const { req, client, launch } = usePayment();
  const today = client.today;
  const dueIn = daysUntil(req.due, today);
  const launchIn = launch ? daysUntil(launch.due, today) : null;
  const marks: Record<number, string> = {};
  if (dueIn !== null) marks[dayKey(addDays(today, dueIn))] = paid ? "oklch(0.68 0.15 150)" : "oklch(0.66 0.2 25)";
  if (launchIn !== null) marks[dayKey(addDays(today, launchIn))] = "oklch(0.62 0.13 150)";
  const left = dueIn === null ? "" : dueIn < 0 ? ` · ${-dueIn} day${dueIn === -1 ? "" : "s"} late` : dueIn === 0 ? " · today" : ` · ${dueIn} day${dueIn === 1 ? "" : "s"} left`;
  return (
    <Widget i={2} innerClassName="p-5">
      <p className="text-[24px] font-semibold tracking-[-0.02em]">Hello{client.user.name ? ` ${client.user.name.split(" ")[0]}` : ""}!</p>
      <p className="text-[15px] text-muted-foreground">{today.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</p>
      <div className="widget mt-4 p-1.5"><div className="widget-inner rounded-[22px] p-3">
        <WeekCalendar start={today} today={dayKey(today)} marks={marks} />
      </div></div>
      <div className="mt-3 flex flex-col gap-2">
        <EventRow color={paid ? "oklch(0.68 0.15 150)" : "oklch(0.66 0.2 25)"} title={paid ? `${req.invoice} paid` : `Pay ${req.invoice}`} sub={paid ? "Today · thank you!" : `${req.due}${left}`} done={paid} />
        {launch?.nextCall && <EventRow color="oklch(0.78 0.15 70)" title="Next call" sub={launch.nextCall} />}
        {launch && <EventRow color="oklch(0.62 0.13 150)" title="Launch" sub={launch.due} />}
      </div>
    </Widget>
  );
}

/* ---------- Plan ring ---------- */
function PlanRing({ items }: { items: Instalment[] }) {
  const s = planSummary(items);
  const [hover, setHover] = useState<string | null>(null);
  const r = 52, c = 2 * Math.PI * r, gap = 6;
  let acc = 0;
  return (
    <Widget i={3} innerClassName="p-5">
      <div className="flex items-center justify-between"><p className="text-[15px] font-semibold">Payment plan</p><span className="text-[12px] text-muted-foreground">Contract ₹{inr(s.total)}</span></div>
      <div className="mt-3 flex flex-col items-center gap-4 min-[400px]:flex-row min-[400px]:gap-5">
        <div className="relative h-[140px] w-[140px] shrink-0">
          <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
            <circle cx="70" cy="70" r={r} fill="none" style={{ stroke: "var(--skeleton-2)" }} strokeWidth="16" />
            {items.map((it, i) => {
              const len = (it.share / 100) * c - gap; const off = acc; acc += (it.share / 100) * c;
              const on = hover === it.id;
              return <motion.circle key={it.id} cx="70" cy="70" r={r} fill="none" strokeLinecap="round"
                stroke={it.status === "paid" ? "oklch(0.68 0.15 150)" : "oklch(0.8 0.13 65)"} strokeWidth={on ? 20 : 16}
                strokeDasharray={`${len} ${c}`} initial={{ strokeDashoffset: -off + len }} animate={{ strokeDashoffset: -off }} transition={{ duration: 0.9, delay: 0.2 + i * 0.15, ease }} />;
            })}
          </svg>
          <div className="absolute inset-0 grid place-items-center text-center"><div><p className="display-num text-[22px] leading-none">{s.pct}%</p><p className="text-[11px] text-muted-foreground">paid</p></div></div>
        </div>
        <ul className="w-full min-w-0 flex-1 space-y-1">
          {items.map((it) => (
            <li key={it.id}>
              <button onMouseEnter={() => setHover(it.id)} onMouseLeave={() => setHover(null)} onClick={() => setHover((h) => (h === it.id ? null : it.id))}
                className={`flex w-full items-center gap-2.5 rounded-[14px] px-2 py-1.5 text-left transition-colors ${hover === it.id ? "bg-muted/70" : ""}`}>
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${it.status === "paid" ? "bg-[oklch(0.68_0.15_150)]" : "bg-[oklch(0.8_0.13_65)]"}`} />
                <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{it.label}</span><span className="block text-[11px] text-muted-foreground">{it.status === "paid" ? `Paid ${it.date}` : `Due ${it.date}`}</span></span>
                <span className="display-num shrink-0 text-[13px]">₹{inr(it.amount)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Widget>
  );
}

/* ---------- Receipt printer ---------- */
function ReceiptPrinter() {
  const [open, setOpen] = useState(false);
  const { req, project } = usePayment();
  const { base, gst } = gstSplit(req.amount, req.gstRate);
  return (
    <Widget i={2} innerClassName="p-5">
      <div className="flex items-center justify-between gap-3">
        <div><p className="text-[15px] font-semibold">What you're paying for</p><p className="text-[12px] text-muted-foreground">{req.lines.length} items + {req.gstRate * 100}% GST</p></div>
        <motion.button whileTap={{ scale: 0.92 }} onClick={() => { haptic(); setOpen((v) => !v); }} className="gloss-btn flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium"><Printer className="h-4 w-4" />{open ? "Tear off" : "Print"}</motion.button>
      </div>
      <div className="relative mt-4">
        <div className="ink-fixed relative z-10 h-3 rounded-full bg-ink shadow-[inset_0_-2px_0_oklch(0.4_0_0)]" />
        <div className="-mt-1.5 overflow-hidden px-3">
          <AnimatePresence initial={false}>
            {open && (
              <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={{ duration: 0.9, ease: [0.3, 0.7, 0.2, 1] }}>
                <div className="paper-thumb receipt-edge rounded-none px-4 pb-6 pt-5 tabular-nums text-[12px]">
                  <p className="text-center text-[11px] uppercase tracking-[0.2em] text-muted-foreground">{project.freelancer}</p>
                  <p className="text-center text-[10.5px] text-muted-foreground">GSTIN {project.gstin}</p>
                  <div className="my-3 border-t border-dashed border-border" />
                  {req.lines.map((l) => <p key={l.label} className="flex gap-2 py-0.5"><span className="truncate">{l.label}</span><span className="min-w-4 flex-1 translate-y-[-3px] border-b border-dotted border-border" /><span>₹{inr(l.amount)}</span></p>)}
                  <div className="my-2 border-t border-dashed border-border" />
                  <p className="flex justify-between py-0.5 text-muted-foreground"><span>Subtotal</span><span>₹{inr(base)}</span></p>
                  <p className="flex justify-between py-0.5 text-muted-foreground"><span>GST {req.gstRate * 100}%</span><span>₹{inr(gst)}</span></p>
                  <p className="mt-1 flex justify-between text-[14px] font-bold"><span>TOTAL</span><span>₹{inr(req.amount)}</span></p>
                  <p className="mt-3 text-center text-[10.5px] text-muted-foreground">{req.invoice} · issued {req.issued}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        {!open && <p className="mt-3 text-center text-[12px] text-muted-foreground">Tap Print to see the itemised bill</p>}
      </div>
      <div className="mt-4 flex items-start gap-2.5">
        <span className="bg-success grid h-8 w-8 shrink-0 place-items-center rounded-full text-[12px] font-semibold text-primary-foreground">{project.payee[0]?.toUpperCase()}</span>
        <p className="rounded-[20px] rounded-tl-md bg-muted/70 px-4 py-2.5 text-[13px] leading-snug">{req.note}</p>
      </div>
    </Widget>
  );
}

/* ---------- History (Latest-style list with receipt thumbnails) ---------- */
function History({ items, gstRate }: { items: ClientPayment[]; gstRate: number }) {
  const [open, setOpen] = useState<string | null>(null);
  const trail = usePipeline();
  // The receipt is a real document in the paper trail when there is one; otherwise a one-line CSV.
  const receipt = (p: ClientPayment) => {
    const r = trail.docs.find((d) => d.kind === "receipt" && trail.docs.find((x) => x.id === d.parentId)?.number === p.invoice);
    if (r) docOpener.open(r.id);
    else downloadCsv(`${p.receipt}.csv`, [["Receipt", "Invoice", "Paid for", "Date", "Method", "Reference", "Amount (INR)"], [p.receipt, p.invoice, p.title, p.date, viaMeta[p.via].label, p.ref, p.amount]]);
  };
  const statement = () => downloadCsv(`payments-${new Date().toISOString().slice(0, 10)}.csv`, [["Date", "Invoice", "Paid for", "Method", "Reference", "Amount (INR)"], ...items.map((p) => [p.date, p.invoice, p.title, viaMeta[p.via].label, p.ref, p.amount])]);
  const total = items.reduce((a, p) => a + p.amount, 0);
  return (
    <Widget i={4} className="p-2" innerClassName="px-4 pb-1">
      <div className="flex items-center justify-between border-b border-border/70 py-3">
        <p className="text-[13px] text-muted-foreground">Payment history · ₹{inr(total)} paid</p>
        <button onClick={statement} className="flex items-center gap-1 text-[12.5px] font-medium text-primary"><Download className="h-3.5 w-3.5" />Statement</button>
      </div>
      <ul>
        <AnimatePresence initial={false}>
          {items.map((p, i) => (
            <motion.li key={p.id} layout="position" {...reveal(i)} className="border-b border-border/60 last:border-0">
              <motion.button whileTap={{ scale: 0.985 }} onClick={() => setOpen((o) => (o === p.id ? null : p.id))} aria-expanded={open === p.id} className="flex w-full items-center gap-3 py-3 text-left">
                <span className="grid h-9 w-9 shrink-0 place-items-center text-muted-foreground"><IndianRupee className="h-5 w-5" strokeWidth={1.7} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px]"><span className="font-medium">₹{inr(p.amount)}</span> <span className="text-muted-foreground">paid · {p.title}</span></span>
                  <span className="block truncate text-[12px] text-muted-foreground">{p.date} · {viaMeta[p.via].label} {p.viaDetail}</span>
                </span>
                <motion.span animate={{ rotate: open === p.id ? -6 : 0, y: open === p.id ? -2 : 0 }}><Thumb kind="receipt" /></motion.span>
              </motion.button>
              <AnimatePresence initial={false}>
                {open === p.id && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease }} className="overflow-hidden">
                    <div className="mb-3 ml-12 grid grid-cols-2 gap-x-4 gap-y-2 rounded-[18px] bg-muted/60 p-3 text-[12px] sm:grid-cols-4">
                      {[["Invoice", p.invoice], ["Reference", p.ref], ["Receipt", p.receipt], ["GST included", `₹${inr(gstSplit(p.amount, gstRate).gst)}`]].map(([k, v]) => (
                        <div key={k} className="min-w-0"><p className="text-muted-foreground">{k}</p><p className="truncate font-medium">{v}</p></div>
                      ))}
                      <button onClick={() => receipt(p)} className="col-span-2 mt-1 flex h-9 items-center justify-center gap-1.5 rounded-full bg-background text-[12.5px] font-medium shadow-soft sm:col-span-4"><Download className="h-3.5 w-3.5" />Download receipt</button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </Widget>
  );
}

function AskWidget({ onAsk }: { onAsk: (q: string) => void }) {
  const { open } = useSheet();
  const { project, studio } = usePayment();
  const qs = ["Can I pay in two parts?", "Send me a GST invoice copy", "Change the billing name"];
  return (
    <Widget i={5} innerClassName="p-5">
      <p className="text-[15px] font-semibold">Questions about this payment?</p>
      <p className="text-[12px] text-muted-foreground">{studio} usually replies within a few hours.</p>
      <div className="mt-3 flex flex-col gap-2">
        {qs.map((q) => <motion.button key={q} whileTap={{ scale: 0.97 }} onClick={() => onAsk(q)} className="flex h-11 items-center rounded-full px-4 text-left text-[13px] shadow-[inset_0_0_0_1px_var(--hairline)] transition-colors hover:bg-muted/60">{q}</motion.button>)}
      </div>
      <button onClick={() => open("messages")} className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink text-[13px] font-medium text-ink-foreground"><MessageCircle className="h-4 w-4" />Open chat with {studio}</button>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-[11.5px] text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5 text-primary" />Paid straight to {project.freelancer} · GSTIN {project.gstin}</p>
    </Widget>
  );
}

/* ---------- Page ---------- */
import { methodsStore, useSession as usePaymentSession } from "@/lib/session";
import { clientAction, totalOf, type PDoc } from "@/data/pipeline";
import { usePortalLive } from "./useMessages";

export function PaymentsPage() {
  const portal=usePaymentSession()?.accountId.startsWith("portal-");
  const trail=usePipeline();
  const { request, project, history } = useWorkspaceData().clientPayments;
  if (portal) return <PortalPayments docs={trail.docs.filter((d) => d.kind === "invoice" || d.kind === "receipt")} />;
  if (!request || !project) return (
    <>
      <SectionHead eyebrow="Payments" title="Nothing to pay" sub="When your studio sends a payment request, it will show up here." />
      {history.length > 0 && <History items={history} gstRate={0.18} />}
    </>
  );
  return <PaymentView />;
}

const stageText: Partial<Record<PDoc["stage"], string>> = { sent: "To pay", viewed: "To pay", paid: "Paid", void: "Cancelled", changes: "Changes asked", declined: "Declined" };
const planTag: Record<Instalment["status"], { text: string; cls: string }> = {
  paid: { text: "Paid", cls: "capsule-done" }, due: { text: "Due now", cls: "tag tag-peach" }, upcoming: { text: "Later", cls: "capsule" },
};

/**
 * Payments in a real client portal: the plan the studio shared (what's paid, what's due, what's
 * later) and how to pay. The studio's own UPI, bank and QR details are listed; the client pays
 * them directly and says so on the invoice, and the studio confirms it.
 */
function PortalPayments({ docs }: { docs: PDoc[] }) {
  const { open } = useSheet();
  const live = usePortalLive();
  const { plan } = useWorkspaceData().clientPayments;
  const studio = useWorkspaceData().client.user.freelancer || "your studio";
  const s = planSummary(plan);
  const due = plan.find((i) => i.status === "due");
  const canMessage = !!live?.permissions.includes("messages");
  const methods = methodsStore.use().filter((m) => m.kind !== "card");
  const toPay = docs.find((d) => clientAction(d) === "pay");
  if (!plan.length && !docs.length) return <SectionHead eyebrow="Payments" title="Nothing to pay yet" sub={`When ${studio} shares a payment plan or an invoice, it shows up here.`} />;
  return (
    <>
      <SectionHead eyebrow={`Paying ${studio}`} title={due ? `₹${inr(due.amount)} due` : s.total ? "All paid up" : "Payments"}
        sub={s.total ? `₹${inr(s.paid)} of ₹${inr(s.total)} paid${due?.date ? ` · next payment due ${due.date}` : ""}` : "Invoices and receipts from your studio"} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          {plan.length > 0 && <Widget i={0} innerClassName="p-5">
            <div className="flex items-baseline justify-between gap-3"><p className="type-headline">Payment plan</p><p className="type-footnote text-muted-foreground">{plan.length} part{plan.length === 1 ? "" : "s"}</p></div>
            <ul className="mt-3 flex flex-col">
              {plan.map((it, i) => (
                <motion.li key={it.id} {...reveal(i)} className="flex items-center gap-3 border-b border-border/60 py-3 last:border-0">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${it.status === "paid" ? "bg-success text-primary-foreground" : "metal"}`}>{it.status === "paid" ? <Check className="h-4 w-4" strokeWidth={3} /> : <IndianRupee className="h-4 w-4" />}</span>
                  <span className="min-w-0 flex-1"><span className="type-subhead block truncate font-medium">{it.label}</span><span className="type-footnote block text-muted-foreground">{it.share}% of the project{it.date ? ` · ${it.status === "paid" ? "paid" : "due"} ${it.date}` : ""}</span></span>
                  <span className="type-subhead shrink-0 font-semibold tabular-nums">₹{inr(it.amount)}</span>
                  <span className={`${planTag[it.status].cls} type-footnote hidden shrink-0 rounded-full px-2.5 py-1 font-medium sm:inline`}>{planTag[it.status].text}</span>
                </motion.li>
              ))}
            </ul>
          </Widget>}
          {docs.length > 0 && <Widget i={1} innerClassName="p-5">
            <p className="type-headline">Invoices and receipts</p>
            <ul className="mt-2 flex flex-col">
              {docs.map((d) => (
                <li key={d.id}><button type="button" onClick={() => docOpener.open(d.id)} className="flex w-full items-center gap-3 rounded-[16px] px-1 py-3 text-left transition-colors hover:bg-muted/50">
                  <span className="min-w-0 flex-1"><span className="type-subhead block truncate font-medium">{d.title}</span><span className="type-footnote block text-muted-foreground">{d.number}</span></span>
                  <span className="type-footnote shrink-0 text-muted-foreground">{d.claim && d.stage !== "paid" ? "Confirming" : stageText[d.stage] ?? ""}</span>
                  <span className="type-subhead shrink-0 font-semibold tabular-nums">₹{inr(totalOf(d))}</span>
                </button></li>
              ))}
            </ul>
          </Widget>}
        </div>
        <Widget i={2} innerClassName="p-5">
          <p className="type-headline">How to pay</p>
          {methods.length ? (
            <>
              <p className="type-subhead mt-1 text-muted-foreground">Pay {studio} directly, then open the invoice and tap “I've paid”.</p>
              <ul className="mt-3 flex flex-col divide-y divide-border">
                {methods.map((m) => (
                  <li key={m.id} className="py-2.5">
                    <p className="type-footnote text-muted-foreground">{m.kind === "bank" ? "Bank transfer" : m.kind === "qr" ? "QR" : "UPI"}{m.label ? ` · ${m.label}` : ""}</p>
                    <p className="type-subhead break-all tabular-nums">{m.detail}</p>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="type-subhead mt-1 text-muted-foreground">{studio} hasn't added UPI or bank details yet.</p>
          )}
          {toPay ? <button type="button" onClick={() => docOpener.open(toPay.id)} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink text-[13px] font-medium text-ink-foreground">Pay {toPay.number} · ₹{inr(totalOf(toPay))}</button>
            : !methods.length && canMessage && <button type="button" onClick={() => open("messages")} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full border border-border text-[13px] font-medium"><MessageCircle className="h-4 w-4" />Ask {studio} for payment details</button>}
        </Widget>
      </div>
    </>
  );
}

function PaymentView() {
  const { req, project, studio, launch } = usePayment();
  const { plan: seedPlan, history: seedHistory } = useWorkspaceData().clientPayments;
  const [via, setVia] = useState<PayVia>("upi");
  const [state, setState] = useState<PayState>("idle");
  const [confirming, setConfirming] = useState(false);
  const [plan, setPlan] = useState(seedPlan);
  const [items, setItems] = useState(seedHistory);
  const [toast, setToast] = useState<string | null>(null);
  const [cele, setCele] = useState<Celebration | null>(null);
  const s = planSummary(plan);
  const company = useWorkspaceData().client.user.company;
  const trail = usePipeline();
  const invoice = trail.docs.find((d) => d.kind === "invoice" && d.number === req.invoice && d.client.toLowerCase() === company.toLowerCase());
  // Paid somewhere else (the Documents viewer, or the studio recorded it): show it as paid here too.
  useEffect(() => { if (invoice?.stage === "paid" && state !== "done") { setState("done"); setConfirming(false); setPlan((p) => markPaid(p, req.invoice, "Paid")); } }, [invoice?.stage]); // eslint-disable-line react-hooks/exhaustive-deps

  const pay = () => {
    setState("busy");
    setTimeout(() => {
      if (via === "bank") { setState("idle"); setConfirming(true); setToast(`${studio} will confirm your transfer`); return; }
      setState("done");
      if (invoice) pipe.pay(invoice.id, via);
      setPlan((p) => markPaid(p, req.invoice, "Today"));
      setItems((l) => [{ id: `pay-${Date.now()}`, invoice: req.invoice, title: req.title, amount: req.amount, via, viaDetail: viaMeta[via].saved, date: "Today", ref: via === "upi" ? "UPI 433510298841" : "TXN 90417736", receipt: `RCPT-${req.invoice.replace(/\D/g, "")}` }, ...l]);
      const after = planSummary(markPaid(plan, req.invoice, "Today"));
      setCele({ kind: "paid", title: after.due === 0 ? `${req.milestone} · all paid up` : `${req.milestone} · paid`, body: after.due === 0 ? `Thank you! Your receipt is on its way and ${launch ? `launch is locked in for ${launch.due}` : "you're all set"}.` : `Thank you! ₹${inr(req.amount)} reached ${project.freelancer}. Receipt on its way.` });
    }, 1300);
  };

  return (
    <>
      <SectionHead eyebrow={`Paying ${project.freelancer}`} title="Payments"
        sub={state === "done" ? `All paid up · ₹${inr(s.paid)} of ₹${inr(s.total)}` : confirming ? "Bank transfer waiting for confirmation" : `₹${inr(req.amount)} due ${req.due} · ₹${inr(s.paid)} paid so far`} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <div data-tour="pay-widget"><PayWidget via={via} setVia={setVia} state={state} confirming={confirming} onPay={pay} /></div>
          <ReceiptPrinter />
          <div data-tour="pay-history"><History items={items} gstRate={req.gstRate} /></div>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <div data-tour="pay-due"><DueCalendar paid={state === "done"} /></div>
          <div data-tour="pay-plan"><PlanRing items={plan} /></div>
          <AskWidget onAsk={(q) => setToast(`Asked ${studio}: “${q}”`)} />
        </div>
      </div>
      <Toast msg={toast} onDone={() => setToast(null)} />
      <Celebrate c={cele} onDone={() => setCele(null)} />
    </>
  );
}

