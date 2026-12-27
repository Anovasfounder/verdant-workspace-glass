"use client";

// A document the client opened, as a plain page inside Documents (not a popup):
// the paper on the left, and on the right one card with the step they're on —
// read → sign (or pay) → done. Payments use the studio's own UPI, bank or QR details, and the
// client tells the studio they paid, with an optional reference and screenshot as proof.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import QRCode from "qrcode";
import { ArrowLeft, ArrowUpRight, Check, ChevronDown, Copy, Download, Landmark, Paperclip, QrCode, Smartphone, X } from "lucide-react";
import { clientAction, docLabel, isOverdue, overdueDays, shortDate, totals, type PayClaim, type PDoc } from "@/data/pipeline";
import type { PayMethod } from "@/data/money";
import { docOpener, pipe, pipelineStore, useNow, usePipeline } from "@/lib/pipeline-store";
import { methodsStore, useSession } from "@/lib/session";
import { currentGeneration, isDemo } from "@/lib/store";
import { pingChat } from "@/lib/live-chat";
import { sendPortalFile } from "@/lib/portal-proof";
import { respondToDocument, portalTopic, type ClaimInput, type DocOp } from "@/app/actions/documents";
import { Paper, printDoc, useJustSigned } from "./DocPaper";
import { usePortalLive } from "./useMessages";
import { SlideToAct } from "./SlideToAct";
import { useSheet } from "./Sheet";
import { copyText } from "@/lib/copy";

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const fade = { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -4 }, transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] } } as const;

/** Saves the client's answer: on the server in a real portal, in this browser on /demo. */
export function useRespond(d: PDoc) {
  const s = useSession();
  const device = !!s?.accountId.startsWith("portal-");
  const clientId = s?.clientId ?? null;
  return async (op: DocOp, note: string | ClaimInput = ""): Promise<boolean> => {
    if (!device) {
      if (op === "sign") pipe.sign(d.id, note as string);
      else if (op === "changes") pipe.changes(d.id, note as string);
      else if (op === "decline") pipe.decline(d.id, note as string);
      else if (op === "view") pipe.view(d.id);
      else if (op === "paid") pipe.claimPaid(d.id, note as Omit<PayClaim, "at">);
      return true;
    }
    const scope = currentGeneration();
    const docs = await respondToDocument(d.id, op, note).catch(() => null);
    if (!docs) return false;
    if (currentGeneration() === scope) pipelineStore.set((p) => ({ ...p, docs }));
    // Let the studio know straight away (their bell listens on this conversation).
    if (op !== "view" && clientId) void portalTopic(clientId).then((t) => t && pingChat(t));
    return true;
  };
}

export function ClientDocView({ id, studio, signer }: { id: string; studio: string; signer: string }) {
  const d = usePipeline().docs.find((x) => x.id === id);
  const now = useNow();
  const respond = useRespond(d ?? ({ id } as PDoc));
  const viewed = useRef(false);
  useEffect(() => {
    if (d && !viewed.current && d.stage === "sent") { viewed.current = true; void respond("view"); }
  }, [d, respond]);
  useEffect(() => { window.scrollTo?.({ top: 0 }); }, [id]);
  if (!d) {
    return (
      <div className="py-16 text-center">
        <p className="type-callout">This document isn't available any more.</p>
        <button type="button" onClick={docOpener.close} className="type-subhead mt-3 text-muted-foreground underline-offset-4 hover:underline">Back to documents</button>
      </div>
    );
  }
  return <View d={d} now={now} studio={studio} signer={signer} respond={respond} />;
}

export type Respond = ReturnType<typeof useRespond>;

function View({ d, now, studio, signer, respond }: { d: PDoc; now: string; studio: string; signer: string; respond: Respond }) {
  const act = clientAction(d);
  const t = totals(d);
  const justSigned = useJustSigned(d);
  const isInvoice = d.kind === "invoice";
  const hasSteps = isInvoice || d.needsSignature;
  const finished = d.stage === "signed" || d.stage === "paid" || d.stage === "declined" || d.stage === "changes" || !!d.claim;
  const [step, setStep] = useState<0 | 1>(finished ? 1 : 0);
  // Asked for changes: it is back with the studio, so nothing is signed or paid yet.
  const at = d.stage === "changes" ? 0 : finished ? 2 : step;
  const steps = ["Review", isInvoice ? "Pay" : "Sign", isInvoice ? "Confirmed" : "Done"];
  const sub = [
    d.number,
    t.total > 0 ? inr(t.total) : "",
    d.due && act === "pay" ? (isOverdue(d, now) ? `${overdueDays(d, now)} days overdue` : `Due ${shortDate(d.due)}`) : "",
  ].filter(Boolean).join(" · ");

  return (
    <div>
      <button type="button" onClick={docOpener.close} className="type-subhead -ml-1 flex items-center gap-1.5 rounded-full px-1 py-1 text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />Documents
      </button>

      <header className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="type-footnote text-muted-foreground">{kindLabel(d)} from {studio || "your studio"}</p>
          <h2 className="type-title-2 mt-1 truncate">{d.title}</h2>
          <p className="type-subhead mt-1 text-muted-foreground">{sub}</p>
        </div>
        <button type="button" onClick={printDoc} className="type-subhead flex h-10 items-center gap-2 rounded-full border border-border px-4 font-medium transition-colors hover:bg-muted/60">
          <Download className="h-4 w-4" />PDF
        </button>
      </header>

      {hasSteps && <Steps names={steps} at={at} />}

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className={at > 0 ? "hidden lg:block" : ""}><Paper d={d} studio={studio} editing={false} /></div>
        <aside className="lg:sticky lg:top-6">
          <div className="rounded-[24px] border border-border bg-background/70 p-5">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={`${d.stage}-${at}-${d.claim?.at ?? ""}`} {...fade}>
                {!hasSteps ? <ReadOnly d={d} />
                  : at === 0 ? <Review d={d} onNext={() => setStep(1)} respond={respond} />
                  : at === 1 ? (isInvoice ? <Pay d={d} studio={studio} respond={respond} onBack={() => setStep(0)} /> : <Sign d={d} signer={signer} respond={respond} onBack={() => setStep(0)} />)
                  : <Outcome d={d} studio={studio} justSigned={justSigned} onPayAgain={() => setStep(1)} />}
              </motion.div>
            </AnimatePresence>
          </div>
          {d.history.some((h) => h.who !== "lee") && <Activity d={d} />}
        </aside>
      </div>
    </div>
  );
}

const kindLabel = (d: PDoc) => docLabel(d);
/** Inside a sentence: "the handover note", but still "the NDA". */
const kindWord = (d: PDoc) => (d.kind === "nda" ? "NDA" : docLabel(d).toLowerCase());

function Steps({ names, at }: { names: string[]; at: number }) {
  return (
    <ol className="mt-6 flex items-center gap-3" aria-label="Steps">
      {names.map((n, i) => (
        <li key={n} className="flex min-w-0 flex-1 items-center gap-3" aria-current={i === at ? "step" : undefined}>
          <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11.5px] font-semibold transition-colors ${i < at ? "bg-foreground text-background" : i === at ? "border-[1.5px] border-foreground text-foreground" : "border border-border text-muted-foreground"}`}>
            {i < at ? <Check className="h-3 w-3" strokeWidth={3} /> : i + 1}
          </span>
          <span className={`type-subhead truncate ${i === at ? "font-medium" : "text-muted-foreground"}`}>{n}</span>
          {i < names.length - 1 && <span className={`h-px min-w-4 flex-1 ${i < at ? "bg-foreground/40" : "bg-border"}`} />}
        </li>
      ))}
    </ol>
  );
}

/* ---------- small parts ---------- */
function Primary({ children, onClick, disabled, type = "button" }: { children: ReactNode; onClick?: () => void; disabled?: boolean; type?: "button" | "submit" }) {
  return <button type={type} onClick={onClick} disabled={disabled} className="type-callout flex h-11 w-full items-center justify-center gap-2 rounded-full bg-foreground text-background transition-opacity disabled:opacity-35">{children}</button>;
}
function Quiet({ children, onClick, danger }: { children: ReactNode; onClick: () => void; danger?: boolean }) {
  return <button type="button" onClick={onClick} className={`type-subhead rounded-full px-3 py-1.5 transition-colors hover:bg-muted/60 ${danger ? "text-destructive" : "text-muted-foreground hover:text-foreground"}`}>{children}</button>;
}
function Title({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return <div className="mb-4"><p className="type-headline">{children}</p>{sub && <p className="type-subhead mt-1 text-muted-foreground">{sub}</p>}</div>;
}
const field = "w-full rounded-[14px] border border-border bg-background px-3.5 py-2.5 text-[15px] outline-none transition-colors focus:border-foreground/40";
function ErrorLine({ text }: { text: string }) {
  return text ? <p role="alert" className="type-footnote mt-3 text-destructive">{text}</p> : null;
}

/* ---------- step 1: read it ---------- */
function Review({ d, onNext, respond }: { d: PDoc; onNext: () => void; respond: Respond }) {
  const [asking, setAsking] = useState<null | "changes" | "decline">(null);
  if (asking) return <Note d={d} kind={asking} respond={respond} onBack={() => setAsking(null)} />;
  const invoice = d.kind === "invoice";
  // They asked for changes and this is the answer: say so, with their own words to check it against.
  const revised = !!d.note && d.history.some((h) => h.text.startsWith("Revised and resent"));
  return (
    <>
      {revised && <p className="type-subhead mb-4 rounded-[14px] bg-foreground/[0.05] px-3.5 py-2.5"><span className="font-medium">New version.</span> <span className="text-muted-foreground">You asked: “{d.note}”</span></p>}
      <Title sub={invoice ? "Check the items and the total. Next, you'll see how to pay." : "Read it through. Next, you'll sign it with your name."}>Review the {kindWord(d)}</Title>
      <Primary onClick={onNext}>{invoice ? "Continue to payment" : "Continue to sign"}</Primary>
      {!invoice && <div className="mt-3 flex justify-center gap-1"><Quiet onClick={() => setAsking("changes")}>Ask for changes</Quiet><Quiet danger onClick={() => setAsking("decline")}>Decline</Quiet></div>}
    </>
  );
}

function Note({ kind, respond, onBack }: { d: PDoc; kind: "changes" | "decline"; respond: Respond; onBack: () => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const send = async () => {
    if (!note.trim() || busy) return;
    setBusy(true); setError("");
    if (!(await respond(kind, note.trim()))) { setBusy(false); setError("Couldn't send that. Check your connection and try again."); }
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <Title sub={kind === "changes" ? "Your studio gets this and sends a new version here." : "Your studio will see your reason."}>{kind === "changes" ? "What should change?" : "Decline this document"}</Title>
      <textarea autoFocus rows={4} maxLength={3000} value={note} onChange={(e) => setNote(e.target.value)} placeholder={kind === "changes" ? "For example: split the payment into three parts" : "For example: we went with another option"} className={`${field} resize-none`} />
      <div className="mt-3 flex items-center gap-2">
        <Quiet onClick={onBack}>Back</Quiet><span className="flex-1" />
        <button type="submit" disabled={!note.trim() || busy} className={`type-callout h-10 rounded-full px-5 disabled:opacity-35 ${kind === "decline" ? "bg-destructive text-white" : "bg-foreground text-background"}`}>{busy ? "Sending…" : kind === "changes" ? "Send request" : "Decline"}</button>
      </div>
      <ErrorLine text={error} />
    </form>
  );
}

/* ---------- step 2: sign ---------- */
function Sign({ d, signer, respond, onBack }: { d: PDoc; signer: string; respond: Respond; onBack: () => void }) {
  const [name, setName] = useState(signer);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ok = agree && name.trim().length >= 2 && !busy;
  const sign = async () => {
    if (!ok) return;
    setBusy(true); setError("");
    if (!(await respond("sign", name.trim()))) { setBusy(false); setError("Couldn't save your signature. Check your connection and try again."); }
  };
  return (
    <div>
      <Title sub="Type your full name. It's recorded with the date as your signature.">Sign the {kindWord(d)}</Title>
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={150} autoComplete="name" aria-label="Full name" placeholder="Full name" className={`${field} doc-script h-14 text-[24px]`} />
      <label className="type-subhead mt-3 flex cursor-pointer items-start gap-3">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-foreground" />
        <span>I've read this {kindWord(d)} and agree to it.</span>
      </label>
      <div className="mt-4">
        <SlideToAct label="Slide to sign" doneLabel="Signed" busyLabel="Signing…"
          disabled={!ok} state={busy ? "busy" : "idle"} onComplete={sign} />
      </div>
      <div className="mt-2 flex justify-center"><Quiet onClick={onBack}>Back to the document</Quiet></div>
      <ErrorLine text={error} />
    </div>
  );
}

/* ---------- step 2: pay ---------- */
/** The studio's UPI / bank / QR details, limited to the ones chosen for this invoice (none chosen = all). */
export function usePayMethods(d: PDoc): PayMethod[] {
  const stored = methodsStore.use();
  const all = stored.filter((m) => m.kind !== "card").sort((a, b) => Number(!!b.isDefault) - Number(!!a.isDefault));
  const chosen = d.payTo?.length ? all.filter((m) => d.payTo!.includes(m.id)) : [];
  // If every chosen method was removed since, fall back to what the studio has now rather than nothing.
  return chosen.length ? chosen : all;
}
const isUpiId = (s: string) => /^[\w.-]{2,}@[\w.-]{2,}$/.test(s.trim());

function Pay({ d, studio, respond, onBack }: { d: PDoc; studio: string; respond: Respond; onBack: () => void }) {
  const methods = usePayMethods(d);
  const live = usePortalLive();
  const canMessage = !live || live.permissions.includes("messages");
  const [telling, setTelling] = useState(false);
  if (telling) return <TellPaid d={d} studio={studio} methods={methods} canAttach={canMessage} respond={respond} onBack={() => setTelling(false)} />;
  return (
    <>
      <Title sub={`Pay ${studio || "your studio"} directly, then tell them here.`}>Pay {inr(totals(d).total)}</Title>
      <PayWith d={d} studio={studio} methods={methods} onPaid={() => setTelling(true)} />
      <div className="mt-2 flex justify-center"><Quiet onClick={onBack}>Back to the invoice</Quiet></div>
    </>
  );
}

function Copyable({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" aria-label={`Copy ${label}`} onClick={() => { void copyText(text).then((ok) => { if (ok) { setDone(true); setTimeout(() => setDone(false), 1400); } }); }}
      className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground">
      {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );
}

const upiLink = (m: PayMethod, d: PDoc, studio: string, total: number) =>
  `upi://pay?pa=${encodeURIComponent(m.detail.trim())}&pn=${encodeURIComponent(m.holder || studio)}&am=${total.toFixed(2)}&cu=INR&tn=${encodeURIComponent(d.number)}`;

/**
 * "Pay with …" buttons, one per way the studio chose for this invoice (all of their ways when
 * none were picked). UPI opens the UPI app on a phone and shows a QR with the amount filled in on
 * a computer; bank transfer shows the details to copy. Then one "I've paid" button.
 */
export function PayWith({ d, studio, methods, onPaid }: { d: PDoc; studio: string; methods: PayMethod[]; onPaid: () => void }) {
  const live = usePortalLive();
  const { open } = useSheet();
  const canMessage = !live || live.permissions.includes("messages");
  const total = totals(d).total;
  const [openId, setOpenId] = useState<string | null>(null);
  if (!methods.length) return (
    <div className="rounded-[18px] border border-dashed border-border p-4">
      <p className="type-subhead">{studio || "Your studio"} hasn't added payment details yet.</p>
      {canMessage && <button type="button" onClick={() => open("messages")} className="type-subhead mt-2 font-medium underline underline-offset-4">Ask in Messages</button>}
    </div>
  );
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <p className="type-footnote font-medium text-muted-foreground">Pay with</p>
        {d.payTo?.length ? <p className="type-footnote text-muted-foreground">Picked by {studio || "your studio"}</p> : null}
      </div>
      <ul className="flex flex-col gap-2">
        {methods.map((m) => <PayOption key={m.id} m={m} d={d} studio={studio} total={total} open={openId === m.id} onToggle={() => setOpenId((v) => (v === m.id ? null : m.id))} />)}
      </ul>
      <div className="mt-4"><Primary onClick={onPaid}>I've paid</Primary></div>
    </div>
  );
}

function PayOption({ m, d, studio, total, open, onToggle }: { m: PayMethod; d: PDoc; studio: string; total: number; open: boolean; onToggle: () => void }) {
  const upi = (m.kind === "upi" || m.kind === "qr") && isUpiId(m.detail);
  const link = upi ? upiLink(m, d, studio, total) : "";
  const [qr, setQr] = useState("");
  useEffect(() => { if (link && open && !qr) void QRCode.toDataURL(link, { margin: 1, width: 360 }).then(setQr).catch(() => {}); }, [link, open, qr]);
  const Icon = m.kind === "bank" ? Landmark : m.kind === "qr" ? QrCode : Smartphone;
  const name = m.kind === "bank" ? "Pay by bank transfer" : m.kind === "qr" ? "Scan to pay" : "Pay with UPI";
  const sub = [m.label, m.kind === "bank" ? m.holder : m.detail].filter(Boolean).join(" · ");
  const row = "flex w-full items-center gap-3 px-4 py-3 text-left";
  const face = (
    <>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-foreground/[0.06]"><Icon className="h-[18px] w-[18px]" /></span>
      <span className="min-w-0 flex-1"><span className="type-callout block">{name}</span><span className="type-footnote block truncate text-muted-foreground">{sub}</span></span>
    </>
  );
  return (
    <li className={`overflow-hidden rounded-[18px] border transition-colors ${open ? "border-foreground/30" : "border-border hover:border-foreground/20"}`}>
      {/* A UPI id on a phone: the row itself opens the UPI app with the amount filled in. */}
      {upi && m.kind === "upi" && <a href={link} className={`${row} md:hidden`}>{face}<ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" /></a>}
      <button type="button" aria-expanded={open} onClick={onToggle} className={`${row} ${upi && m.kind === "upi" ? "hidden md:flex" : ""}`}>
        {face}<ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
            <div className="border-t border-border px-4 pb-4 pt-3">
              {upi ? (
                <div className="flex flex-col items-center gap-2 rounded-[16px] bg-white p-4">
                  {qr ? <img src={qr} alt={`UPI QR code for ${inr(total)}`} className="h-44 w-44" /> : <span className="h-44 w-44 animate-pulse rounded-[8px] bg-black/5" />}
                  <p className="text-[12px] text-black/60">Scan with any UPI app · {inr(total)}</p>
                </div>
              ) : null}
              <dl className="mt-2 flex flex-col">
                {[[m.kind === "bank" ? "Account" : "UPI ID", m.detail], ...(m.holder ? [["Name", m.holder]] : []), ["Reference", d.number], ["Amount", inr(total)]].map(([k, v]) => (
                  <div key={k} className="flex items-center gap-3 py-1">
                    <dt className="type-footnote w-20 shrink-0 text-muted-foreground">{k}</dt>
                    <dd className="type-subhead min-w-0 flex-1 break-all tabular-nums">{v}</dd>
                    {k !== "Amount" && k !== "Name" && <Copyable text={v!} label={k!} />}
                  </div>
                ))}
              </dl>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

const viaChoices: { id: PayClaim["via"]; label: string }[] = [{ id: "upi", label: "UPI" }, { id: "bank", label: "Bank transfer" }, { id: "cash", label: "Cash" }];

export function TellPaid({ d, studio, methods, canAttach, respond, onBack }: { d: PDoc; studio: string; methods: PayMethod[]; canAttach: boolean; respond: Respond; onBack: () => void }) {
  const s = useSession();
  const device = !!s?.accountId.startsWith("portal-") || isDemo();
  const first = methods[0]?.kind === "bank" ? "bank" : "upi";
  const [via, setVia] = useState<PayClaim["via"]>(first);
  const [ref, setRef] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const method = useMemo(() => methods.find((m) => (via === "bank" ? m.kind === "bank" : via === "upi" ? m.kind !== "bank" : false))?.label, [methods, via]);
  const send = async () => {
    if (busy) return;
    setBusy(true); setError("");
    let proof: string | undefined;
    if (file && device && s?.clientId) {
      const sent = await sendPortalFile(s.clientId, file, `Payment proof for ${d.number} · ${inr(totals(d).total)}`);
      if ("error" in sent) { setBusy(false); setError(sent.error); return; }
      proof = sent.id;
    }
    const claim: ClaimInput = { via, ...(method ? { method } : {}), ...(ref.trim() ? { ref: ref.trim() } : {}), ...(proof ? { proof } : {}) };
    if (!(await respond("paid", claim))) { setBusy(false); setError("Couldn't send that. Check your connection and try again."); }
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <Title sub={`${studio || "Your studio"} checks it and confirms. Your receipt then appears in Documents.`}>Tell {studio || "your studio"} you've paid</Title>
      <p className="type-footnote mb-2 text-muted-foreground">How did you pay?</p>
      <div className="flex flex-wrap gap-1.5">
        {viaChoices.map((v) => (
          <button key={v.id} type="button" aria-pressed={via === v.id} onClick={() => setVia(v.id)}
            className={`type-subhead h-9 rounded-full px-3.5 transition-colors ${via === v.id ? "bg-foreground text-background" : "border border-border hover:bg-muted/60"}`}>{v.label}</button>
        ))}
      </div>
      {via !== "cash" && (
        <label className="mt-4 block">
          <span className="type-footnote text-muted-foreground">Transaction or UTR number <span className="opacity-70">(optional)</span></span>
          <input value={ref} onChange={(e) => setRef(e.target.value)} maxLength={100} placeholder="e.g. 4321 8765 0912" className={`${field} mt-1.5`} />
        </label>
      )}
      {canAttach && (
        <div className="mt-4">
          <span className="type-footnote text-muted-foreground">Screenshot of the payment <span className="opacity-70">(optional)</span></span>
          <input ref={input} type="file" accept="image/*,application/pdf" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          {file ? (
            <div className="mt-1.5 flex items-center gap-2 rounded-[14px] border border-border px-3.5 py-2.5">
              <Paperclip className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="type-subhead min-w-0 flex-1 truncate">{file.name}</span>
              <button type="button" aria-label="Remove file" onClick={() => { setFile(null); if (input.current) input.current.value = ""; }} className="grid h-7 w-7 place-items-center rounded-full hover:bg-muted/60"><X className="h-3.5 w-3.5" /></button>
            </div>
          ) : (
            <button type="button" onClick={() => input.current?.click()} className="type-subhead mt-1.5 flex h-11 w-full items-center justify-center gap-2 rounded-[14px] border border-dashed border-border text-muted-foreground transition-colors hover:text-foreground">
              <Paperclip className="h-4 w-4" />Attach a file
            </button>
          )}
        </div>
      )}
      <div className="mt-5"><Primary type="submit" disabled={busy}>{busy ? (file ? "Uploading…" : "Sending…") : "Send to " + (studio || "your studio")}</Primary></div>
      <div className="mt-2 flex justify-center"><Quiet onClick={onBack}>Back</Quiet></div>
      <ErrorLine text={error} />
    </form>
  );
}

/* ---------- step 3, and documents with nothing to do ---------- */
function Outcome({ d, studio, justSigned, onPayAgain }: { d: PDoc; studio: string; justSigned: boolean; onPayAgain: () => void }) {
  const p = usePipeline();
  const receipt = d.stage === "paid" ? p.docs.find((x) => x.kind === "receipt" && x.parentId === d.id) : undefined;
  const who = studio || "Your studio";
  if (d.claim && (d.stage === "sent" || d.stage === "viewed")) {
    const how = viaChoices.find((v) => v.id === d.claim?.via)?.label ?? "transfer";
    return (
      <>
        <Title sub={`You said you paid by ${how} on ${shortDate(d.claim.at)}${d.claim.ref ? ` · ref ${d.claim.ref}` : ""}${d.claim.proof ? " · screenshot sent" : ""}.`}>Waiting for {who} to confirm</Title>
        <p className="type-subhead text-muted-foreground">Once they confirm it, this invoice shows as paid and your receipt appears in Documents.</p>
        <div className="mt-3"><Quiet onClick={onPayAgain}>Something wrong? Send it again</Quiet></div>
      </>
    );
  }
  if (d.stage === "changes") return <><Title sub={d.note ? `“${d.note}”` : undefined}>You asked for changes</Title><p className="type-subhead text-muted-foreground">{who} will send a new version here.</p></>;
  if (d.stage === "declined") return <><Title sub={d.note ? `“${d.note}”` : undefined}>You declined this</Title><p className="type-subhead text-muted-foreground">If that was a mistake, message {who}.</p></>;
  const paid = d.stage === "paid";
  return (
    <>
      <div className="mb-4 flex items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-foreground text-background"><Check className="h-4 w-4" strokeWidth={3} /></span>
        <div><p className="type-headline">{paid ? "Paid" : "Signed"}</p>
          <p className="type-subhead text-muted-foreground">{paid ? (d.paidAt ? `Confirmed ${shortDate(d.paidAt)}` : "Confirmed") : `${d.signedBy ? `By ${d.signedBy.replace(" (offline)", "")}` : ""}${d.signedAt ? ` on ${shortDate(d.signedAt)}` : ""}`}</p></div>
      </div>
      {/* Phones don't show the paper beside this, so the signature is shown here. */}
      {!paid && d.signedBy && <p className="mb-4 border-b border-border pb-3 lg:hidden"><span className={`doc-script block text-[28px] leading-tight [overflow-wrap:anywhere] ${justSigned ? "doc-sign-on" : ""}`}>{d.signedBy.replace(" (offline)", "")}</span></p>}
      {receipt ? <Primary onClick={() => docOpener.open(receipt.id)}>Open receipt {receipt.number}</Primary> : <Primary onClick={printDoc}><Download className="h-4 w-4" />Download a copy</Primary>}
    </>
  );
}

function ReadOnly({ d }: { d: PDoc }) {
  return (
    <>
      <Title sub={d.kind === "receipt" ? `For your records${d.paidAt ? ` · paid ${shortDate(d.paidAt)}` : ""}.` : "For your records. Nothing to sign or pay."}>{d.kind === "receipt" ? "Receipt" : "Shared with you"}</Title>
      <Primary onClick={printDoc}><Download className="h-4 w-4" />Download a copy</Primary>
    </>
  );
}

function Activity({ d }: { d: PDoc }) {
  const items = [...d.history].reverse().filter((h) => h.who !== "lee");
  return (
    <details className="group mt-4 px-1">
      <summary className="type-footnote cursor-pointer list-none text-muted-foreground hover:text-foreground">Activity · {items.length}</summary>
      <ol className="mt-3 flex flex-col gap-2.5">
        {items.map((h, i) => (
          <li key={i} className="flex gap-3">
            <span className="type-footnote w-16 shrink-0 text-muted-foreground">{shortDate(h.at)}</span>
            <span className="type-footnote">{h.who === "client" ? h.text.replace("Opened by client", "You opened it").replace("Says it is paid", "You said it's paid") : h.text}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}
