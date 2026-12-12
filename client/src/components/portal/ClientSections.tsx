import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { Check, Download, Eye, FileText, Paperclip, PenLine, Sparkles, Wallet } from "lucide-react";
import { useRevisionRequest } from "@/lib/portal-revision";
import { usePortalLive } from "./useMessages";
import { Hero, SecLabel, rise } from "./HomeSections";
import { useSheet } from "./Sheet";
import { GhostBtn, InkBtn, Label, areaCls } from "./Forms";
import { CountUp, inr } from "./useCountUp";
import { useWorkspaceData, type ClientProjectSummary, type MilestoneStep, type SharedFile } from "@/data/workspace";
import { daysUntil } from "@/lib/dates";
import { ActionPill, CountTile, Groove, NestSlot, ThumbStack } from "./Widgets";
import { Celebrate, MiniGift, type Celebration } from "./Gifts";
import { kitUi } from "@/lib/welcome";
import { clientsStore, useSession } from "@/lib/session";
import { downloadStandIn } from "@/lib/download";
import { docOpener, usePipeline } from "@/lib/pipeline-store";
import { clientAction, docsForClient } from "@/data/pipeline";

const ease = [0.22, 1, 0.36, 1] as const;

/** The greeting, worked out from what the studio shared: what's waiting, what's due, where the project is. */
export function Hello({ name, company }: { name: string; company: string }) {
  const { actions, amountDue, project, milestones, user } = useWorkspaceData().client;
  const studio = user.freelancer || "Your studio";
  const stage = milestones.find((m) => m.current)?.name;
  const waiting = actions.length;
  return (
    <Hero name={name} eyebrow={`${company} · Client portal`}>
      <p>{waiting ? <>You have <span className="font-semibold text-foreground">{waiting} thing{waiting === 1 ? "" : "s"}</span> to look at.</>
        : amountDue ? <><span className="font-semibold text-foreground">₹{inr(amountDue.amount)}</span> is due{amountDue.due ? ` by ${amountDue.due}` : ""}.</>
        : project ? <>Nothing needs you right now.</>
        : <>{studio} hasn't shared a project yet. It shows up here once they do.</>}</p>
      {project && <p className="mt-3 flex items-start gap-2.5 text-foreground/75">
        <Sparkles className="mt-[0.2em] h-[1em] w-[1em] shrink-0 text-primary" />
        <span>{project.name}{stage ? <> is in <b className="font-semibold text-primary">{stage}</b></> : project.progress >= 100 ? " is complete" : " is under way"}{project.due ? <>, due <b className="font-semibold text-primary">{project.due}</b></> : ""}.</span>
      </p>}
      <KitPill />
    </Hero>
  );
}

/** Re-opens the welcome kit the studio sent (it opens by itself on the first visit). */
function KitPill() {
  const s = useSession();
  const clients = clientsStore.use();
  const studio = useWorkspaceData().client.user.freelancer;
  const tone = clients.find((c) => c.id === s?.clientId)?.portal?.welcome?.wrap ?? "lilac";
  return (
    <motion.button type="button" whileTap={{ scale: 0.96 }} onClick={kitUi.open}
      className="capsule type-subhead mt-[clamp(16px,1.2vw,24px)] inline-flex h-11 items-center gap-2.5 rounded-full pl-1.5 pr-4 font-medium text-foreground">
      <MiniGift tone={tone} size={32} />Your welcome kit{studio ? ` from ${studio}` : ""}
    </motion.button>
  );
}

export function CurrentProject({ p, steps }: { p: ClientProjectSummary; steps: MilestoneStep[] }) {
  const [sheet, setSheet] = useState(false);
  const [approved, setApproved] = useState(false);
  const [sent, setSent] = useState(false);
  const [cele, setCele] = useState<Celebration | null>(null);
  const { clientProjects, client } = useWorkspaceData();
  const latest = clientProjects.deliverables.find((d) => d.status === "review") ?? clientProjects.deliverables[0];
  const studio = clientProjects.project?.lead.split(" ")[0] || client.user.freelancer || "Your studio";
  const canApprove = latest?.status === "review";
  const approve = () => { if (approved || !latest) return; setApproved(true); setCele({ kind: "approve", title: `Sealed · ${latest.name} approved`, body: `${studio} has your go-ahead.` }); };
  const current = steps.findIndex((s) => s.current);
  const left = p.revisionsIncluded - p.revisionsUsed - (sent ? 1 : 0);
  const rev = useRevisionRequest();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const dates = [p.start && `Started ${p.start}`, p.due && `Due ${p.due}`].filter(Boolean).join(" · ");
  return (
    <motion.section {...rise(4)} className="nest-card glass relative h-full bg-glass-strong">
      <div className="p-pad">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="t-xs font-medium uppercase tracking-[0.1em] text-muted-foreground">Current project</p>
          <h2 className="t-lg mt-1 truncate font-semibold">{p.name}</h2>
          {dates && <p className="t-sm text-muted-foreground">{dates}</p>}
        </div>
        <Donut value={p.progress} label={<CountUp to={p.progress} />} caption={p.progress >= 100 ? "Complete" : p.progress <= 0 ? "Not started" : "In progress"} />
      </div>

      {steps.length > 0 && <div className="relative mt-[clamp(24px,1.6vw+4px,40px)]">
        <div className="absolute left-5 right-5 top-5 h-1 rounded-full bg-muted" />
        <motion.div className="bg-progress absolute left-5 top-5 h-1 rounded-full" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} style={{ width: `calc((100% - 40px) * ${steps.length > 1 ? Math.max(0, current) / (steps.length - 1) : 0})`, originX: 0 }} transition={{ duration: 1.1, ease, delay: 0.3 }} />
        <ol className="relative grid" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
          {steps.map((s, i) => (
            <motion.li key={s.id} {...rise(5 + i)} className="flex flex-col items-center gap-2 text-center">
              <span className={`grid h-11 w-11 place-items-center rounded-full ${s.done ? "bg-success text-primary-foreground" : s.current ? "gloss-btn ring-4 ring-accent" : "gloss-btn text-muted-foreground"}`}>
                {s.done ? <Check className="h-4 w-4" strokeWidth={3} /> : s.current ? <span className="anim-pulse h-2.5 w-2.5 rounded-full bg-primary" /> : <span className="text-[13px] font-semibold">{i + 1}</span>}
              </span>
              <span className={`t-xs ${s.current ? "font-semibold" : "text-muted-foreground"}`}>{s.name}</span>
            </motion.li>
          ))}
        </ol>
      </div>}

      </div>
      <Groove />
      <NestSlot className="flex flex-col gap-4">
        <div className="flex flex-col gap-4 min-[1700px]:flex-row min-[1700px]:items-center min-[1700px]:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            {latest && <ThumbStack size={52} fills={["linear-gradient(150deg, oklch(0.88 0.09 150), oklch(0.58 0.12 155))", "linear-gradient(150deg, oklch(0.93 0.07 75), oklch(0.72 0.14 50))", "linear-gradient(150deg, oklch(0.9 0.06 300), oklch(0.62 0.14 295))"]} />}
            <div className="min-w-0">
              <p className="type-footnote text-muted-foreground">{latest ? "Latest delivery" : "Deliveries"}</p>
              <p className="type-headline text-sheen truncate">{latest?.name ?? "Nothing to review yet"}</p>
              <p className="type-footnote text-muted-foreground">{p.revisionsIncluded ? `${p.revisionsIncluded - left} of ${p.revisionsIncluded} change rounds used` : `${studio} shares work here when it's ready`}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {latest && <ActionPill label="Preview" icon={<Eye className="h-4 w-4" />} />}
            {rev.send && <ActionPill label={!p.revisionsIncluded || left > 0 ? "Request a change" : "No change rounds left"} icon={<PenLine className="h-4 w-4" />} onClick={() => setSheet(true)} disabled={p.revisionsIncluded > 0 && left <= 0} />}
            {(canApprove || approved) && <ActionPill tone="primary" label={approved ? "Approved" : "Approve"} icon={<Check className="h-4 w-4" strokeWidth={3} />} onClick={approve} />}
            <Celebrate c={cele} onDone={() => setCele(null)} />
          </div>
        </div>
        {sent && (rev.live
          ? <p className="type-footnote text-muted-foreground">Sent to {studio}. <span className="font-medium text-primary">Their reply comes in Messages.</span></p>
          : <p className="type-footnote text-muted-foreground">Revision status: <span className="font-medium text-primary">Requested</span> → Accepted → In progress → Delivered → Approved</p>)}
      </NestSlot>

      <AnimatePresence>
        {sheet && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-10 flex items-end bg-background/40 p-3 backdrop-blur-sm sm:p-4">
            <motion.form initial={{ y: 40 }} animate={{ y: 0 }} exit={{ y: 40 }} transition={{ type: "spring", stiffness: 380, damping: 32 }}
              onSubmit={async (e) => {
                e.preventDefault();
                const text = String(new FormData(e.currentTarget).get("text") ?? "").trim();
                if (!text || !rev.send || busy) return;
                setBusy(true); setError("");
                const ok = await rev.send(text);
                setBusy(false);
                if (!ok) { setError("Couldn't send that. Check your connection and try again."); return; }
                setSent(true); setSheet(false);
              }} className="form-card w-full rounded-[20px] p-5">
              <Label label="Request a change" hint={`${left} round${left === 1 ? "" : "s"} left`}><textarea name="text" autoFocus required rows={3} placeholder={`What should ${studio} change?`} className={areaCls} /></Label>
              {error && <p role="alert" className="type-footnote mt-2 text-destructive">{error}</p>}
              <div className="mt-4 flex items-center gap-2">
                {!rev.live && <GhostBtn><Paperclip className="h-4 w-4" /> Attach</GhostBtn>}
                <span className="flex-1" />
                <GhostBtn onClick={() => setSheet(false)}>Cancel</GhostBtn>
                <InkBtn type="submit" disabled={busy}>{busy ? "Sending…" : "Send request"}</InkBtn>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}

export function AmountDue({ amount, invoice, due, paid }: { amount: number; invoice: string; due: string; paid: number }) {
  const [state, setState] = useState<"due" | "paying" | "paid">("due");
  const [cele, setCele] = useState<Celebration | null>(null);
  const { client, clientPayments: { plan } } = useWorkspaceData();
  const total = amount + paid;
  const days = due ? daysUntil(due, client.today) : null;
  // A real portal: the button opens the invoice to pay (the studio's UPI / bank details and
  // "I've paid"), or Payments when no invoice is waiting. /demo keeps the sample payment.
  const live = !!usePortalLive();
  const { open } = useSheet();
  const trail = usePipeline();
  const toPay = docsForClient(trail, client.user.company).find((d) => clientAction(d) === "pay");
  const studio = client.user.freelancer || "your studio";
  return (
    <motion.section {...rise(5)} className="nest-card glass glass-thin tint-lime h-full">
      <div className="flex items-center gap-[clamp(14px,1vw+4px,22px)] p-pad">
        {state === "paid" ? <span className="bg-success grid h-[70px] w-16 shrink-0 place-items-center rounded-[18px] text-primary-foreground"><Check className="h-7 w-7" strokeWidth={3} /></span> : days !== null ? <CountTile days={Math.max(0, days)} size={64} /> : <span className="metal grid h-[70px] w-16 shrink-0 place-items-center rounded-[18px]"><Wallet className="h-6 w-6" /></span>}
        <div className="min-w-0">
          <p className="t-xs font-medium uppercase tracking-[0.1em] text-muted-foreground">Amount due</p>
          <p className="display-num mt-1 text-[clamp(30px,1.6vw+10px,54px)] leading-none"><span className="align-top text-[0.45em] text-foreground/50">₹</span>{state === "paid" ? "0" : <CountUp to={amount} />}</p>
          <p className="t-sm mt-1.5 truncate text-muted-foreground">{invoice}{due ? ` · due ${due}` : ""}{days !== null && days < 0 ? " · overdue" : ""}</p>
        </div>
      </div>
      <Groove />
      <NestSlot className="flex flex-col justify-between gap-5">
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <p className="type-headline text-sheen">₹{inr(state === "paid" ? total : paid)} paid</p>
            <p className="type-footnote text-muted-foreground">of ₹{inr(total)}</p>
          </div>
          {/* One segment per instalment of the plan, sized by its share. */}
          <div className="mt-3 flex gap-1">
            {plan.map((it, k) => {
              const done = it.status === "paid" || state === "paid";
              return <motion.span key={it.id} initial={{ opacity: 0, scaleX: 0.4 }} animate={{ opacity: 1, scaleX: 1 }} transition={{ delay: 0.2 + k * 0.08, duration: 0.5, ease }}
                className={`h-2 origin-left rounded-full ${done ? "bg-progress" : "bg-foreground/[0.08]"}`} style={{ flexGrow: it.share }} />;
            })}
          </div>
          <ul className="mt-4 flex flex-col gap-2.5">
            {plan.map((it) => {
              const done = it.status === "paid" || state === "paid";
              return (
                <li key={it.id} className="type-footnote flex items-center gap-2.5">
                  <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${done ? "bg-success text-primary-foreground" : "ring-1 ring-inset ring-foreground/20"}`}>{done && <Check className="h-3 w-3" strokeWidth={3.2} />}</span>
                  <span className={`min-w-0 flex-1 truncate ${done ? "text-muted-foreground" : "font-medium"}`}>{it.label}</span>
                  <span className="text-muted-foreground">{it.date ? (done ? it.date : `due ${it.date}`) : done ? "Paid" : it.status === "due" ? "Due now" : "Later"}</span>
                  <span className="w-[4.5em] text-right font-medium tabular-nums">₹{inr(it.amount)}</span>
                </li>
              );
            })}
          </ul>
        </div>
        {live ? (
          <motion.button whileTap={{ scale: 0.97 }} onClick={() => (toPay ? docOpener.open(toPay.id) : open("payments"))}
            className="t-sm flex h-[clamp(48px,1vw+36px,58px)] items-center justify-center gap-2 rounded-full bg-ink font-semibold text-ink-foreground">
            {toPay ? `Pay ${toPay.number}` : `How to pay ${studio}`}
          </motion.button>
        ) : <motion.button whileTap={{ scale: 0.97 }} disabled={state !== "due"} onClick={() => { setState("paying"); setTimeout(() => { setState("paid"); setCele({ kind: "paid", title: `All paid up · ₹${inr(total)}`, body: client.project ? `Thank you, ${client.user.name}. Launch is locked in for ${client.project.due}.` : `Thank you, ${client.user.name}.` }); }, 1100); }}
          className="bg-success t-sm flex h-[clamp(48px,1vw+36px,58px)] items-center justify-center gap-2 rounded-full font-semibold text-primary-foreground">
          {state === "due" && <>Pay ₹{inr(amount)}</>}
          {state === "paying" && <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />}
          {state === "paid" && <><Check className="h-4 w-4" strokeWidth={3} /> Paid · Receipt sent</>}
        </motion.button>}
        <Celebrate c={cele} onDone={() => setCele(null)} />
      </NestSlot>
    </motion.section>
  );
}

export function SharedFiles({ items, no = "03" }: { items: SharedFile[]; no?: string }) {
  const { open } = useSheet();
  return (
    <motion.section {...rise(8)} className="flex flex-col gap-g">
      <SecLabel no={no} title="Shared with you" count={items.length} action="All documents" onAction={() => open("documents")} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-g sm:grid-cols-3">
        {items.map((f, i) => (
          <motion.div key={f.id} {...rise(9 + i)} whileHover={{ y: -3 }} className="cursor-pointer glass glass-thin flex items-center gap-3 rounded-[24px] bg-glass-strong p-[clamp(14px,0.6vw+8px,22px)]">
            <span className="metal grid h-9 w-9 shrink-0 place-items-center rounded-[11px]"><FileText className="h-5 w-5 text-primary" /></span>
            <div className="min-w-0 flex-1"><p className="t-sm truncate font-semibold">{f.name}</p><p className="t-xs text-muted-foreground">{f.meta}</p></div>
            {f.tag && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground">{f.tag}</span>}
            <button aria-label={`Download ${f.name}`} onClick={() => downloadStandIn(f.name, "your studio")} className="gloss-btn grid h-9 w-9 shrink-0 place-items-center rounded-full"><Download className="h-4 w-4" /></button>
          </motion.div>
        ))}
      </div>
    </motion.section>
  );
}

function Donut({ value, label, caption }: { value: number; label: React.ReactNode; caption: string }) {
  const r = 44, c = 2 * Math.PI * r;
  return (
    <div className="relative h-[124px] w-[124px] shrink-0 sm:h-[140px] sm:w-[140px]">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90 drop-shadow-[0_8px_14px_oklch(0.4_0.01_260/0.12)]">
        <defs>
          <linearGradient id="dn-track" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style={{ stopColor: "var(--dial-a)" }} /><stop offset="1" style={{ stopColor: "var(--dial-b)" }} /></linearGradient>
          <linearGradient id="dn-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="oklch(0.86 0.2 145)" /><stop offset="1" stopColor="oklch(0.72 0.2 145)" /></linearGradient>
          <filter id="dn-glow"><feGaussianBlur stdDeviation="1.6" /></filter>
        </defs>
        <circle cx="60" cy="60" r={r} fill="none" stroke="url(#dn-track)" strokeWidth="22" />
        {Array.from({ length: 10 }).map((_, i) => { const a = (i / 10) * Math.PI * 2; return <circle key={i} cx={60 + Math.cos(a) * r} cy={60 + Math.sin(a) * r} r="0.9" fill="oklch(0.7 0.005 260)" />; })}
        <motion.circle cx="60" cy="60" r={r} fill="none" stroke="url(#dn-fill)" strokeWidth="22" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - value / 100) }} transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: 0.2 }} filter="url(#dn-glow)" opacity="0.55" />
        <motion.circle cx="60" cy="60" r={r} fill="none" stroke="url(#dn-fill)" strokeWidth="20" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - value / 100) }} transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1], delay: 0.2 }} />
        <circle cx="60" cy="60" r="33" style={{ fill: "var(--surface)" }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div><span className="display-num text-[28px] font-bold leading-none sm:text-[32px]">{label}<span className="text-[13px] font-semibold">%</span></span><p className="text-[10px] text-muted-foreground">{caption}</p></div>
      </div>
    </div>
  );
}
