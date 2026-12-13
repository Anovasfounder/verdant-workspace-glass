"use client";

// The client's Payments: what to pay now, how to pay it (the ways the studio picked on that
// invoice, as "Pay with …" buttons), and what's already paid. Nothing else.
// The same screen serves a real portal (device link, live documents) and /demo/client
// (the shared sample paper trail, filtered to the client's company).
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Check, Clock, MessageCircle } from "lucide-react";
import { clientAction, docsForClient, isOverdue, overdueDays, shortDate, totals, type PDoc } from "@/data/pipeline";
import { planSummary } from "@/data/clientPayments";
import { useWorkspaceData } from "@/data/workspace";
import { docOpener, useNow, usePipeline } from "@/lib/pipeline-store";
import { useSession } from "@/lib/session";
import { PayWith, TellPaid, usePayMethods, useRespond } from "./ClientDocView";
import { usePortalLive } from "./useMessages";
import { useSheet } from "./Sheet";
import { SectionHead, Widget } from "./Widgets";
import { reveal, tabSwap } from "./reveal";

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const byDue = (a: PDoc, b: PDoc) => (a.due ?? a.created).localeCompare(b.due ?? b.created);

export function PaymentsPage() {
  const portal = !!useSession()?.accountId.startsWith("portal-");
  const trail = usePipeline();
  const { client, clientPayments } = useWorkspaceData();
  const studio = client.user.freelancer || "your studio";
  const now = useNow();
  // A real portal only ever holds this client's documents; /demo shares the studio's trail.
  const invoices = useMemo(() => (portal ? trail.docs.filter((d) => d.stage !== "draft" && d.stage !== "void") : docsForClient(trail, client.user.company)).filter((d) => d.kind === "invoice"),
    [portal, trail, client.user.company]);
  const toPay = invoices.filter((d) => clientAction(d) === "pay").sort(byDue);
  const confirming = invoices.filter((d) => d.claim && (d.stage === "sent" || d.stage === "viewed"));
  const paid = invoices.filter((d) => d.stage === "paid").sort((a, b) => (b.paidAt ?? "").localeCompare(a.paidAt ?? ""));
  const [pick, setPick] = useState<string | null>(null);
  const current = toPay.find((d) => d.id === pick) ?? toPay[0];
  const due = toPay.reduce((s, d) => s + totals(d).total, 0);
  const plan = planSummary(clientPayments.plan);
  const paidSum = paid.reduce((s, d) => s + totals(d).total, 0);

  const title = due ? `${inr(due)} to pay` : confirming.length ? "Waiting for confirmation" : "All paid up";
  const sub = due
    ? `${toPay.length} invoice${toPay.length === 1 ? "" : "s"}${toPay[0]?.due ? ` · next due ${shortDate(toPay[0].due)}` : ""}`
    : paidSum ? `${inr(paidSum)} paid to ${studio} so far` : `When ${studio} sends an invoice, it shows up here.`;

  return (
    <>
      <SectionHead eyebrow={`Paying ${studio}`} title={title} sub={sub} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          {current ? <PayCard key={current.id} d={current} studio={studio} now={now} /> : <NothingToPay studio={studio} confirming={confirming} />}
          {toPay.length > 1 && (
            <Widget i={1} innerClassName="p-5">
              <p className="type-headline">Also to pay</p>
              <ul className="mt-2 flex flex-col">
                {toPay.filter((d) => d.id !== current?.id).map((d, i) => (
                  <motion.li key={d.id} {...reveal(i)}>
                    <button type="button" onClick={() => { setPick(d.id); window.scrollTo?.({ top: 0, behavior: "smooth" }); }} className="flex w-full items-center gap-3 rounded-[16px] px-1 py-3 text-left transition-colors hover:bg-muted/50">
                      <span className="min-w-0 flex-1"><span className="type-callout block truncate">{d.title}</span><span className="type-footnote block text-muted-foreground">{d.number}{d.due ? ` · due ${shortDate(d.due)}` : ""}</span></span>
                      <span className="type-callout shrink-0 tabular-nums">{inr(totals(d).total)}</span>
                    </button>
                  </motion.li>
                ))}
              </ul>
            </Widget>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Paid paid={paid} confirming={current ? confirming : []} plan={plan} />
          <Ask studio={studio} />
        </div>
      </div>
    </>
  );
}

/** The invoice to pay now: amount, what it's for, and the "Pay with" buttons. */
function PayCard({ d, studio, now }: { d: PDoc; studio: string; now: string }) {
  const methods = usePayMethods(d);
  const respond = useRespond(d);
  const live = usePortalLive();
  const [telling, setTelling] = useState(false);
  const late = isOverdue(d, now) ? overdueDays(d, now) : 0;
  const t = totals(d);
  return (
    <div data-tour="pay-card">
      <Widget i={0} innerClassName="p-5 sm:p-7">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={telling ? "tell" : "pay"} {...tabSwap}>
            {telling ? (
              <TellPaid d={d} studio={studio} methods={methods} canAttach={!live || live.permissions.includes("messages")} respond={respond} onBack={() => setTelling(false)} />
            ) : (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="type-headline truncate">{d.title}</p>
                    <p className="type-footnote mt-0.5 text-muted-foreground">{d.number}{d.due ? ` · due ${shortDate(d.due)}` : ""}</p>
                  </div>
                  {late > 0 && <span className="tag tag-peach type-footnote shrink-0 rounded-full px-2.5 py-1 font-medium">{late} day{late === 1 ? "" : "s"} late</span>}
                </div>
                <p className="display-num mt-5 text-[44px] leading-none sm:text-[56px]">{inr(t.total)}</p>
                <p className="type-footnote mt-2 text-muted-foreground">
                  {t.gst ? `Includes ${inr(t.gst)} GST · ` : ""}
                  <button type="button" onClick={() => docOpener.open(d.id)} className="inline-flex items-center gap-0.5 font-medium text-foreground underline-offset-4 hover:underline">See the invoice<ArrowUpRight className="h-3 w-3" /></button>
                </p>
                <div className="mt-6"><PayWith d={d} studio={studio} methods={methods} onPaid={() => setTelling(true)} /></div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </Widget>
    </div>
  );
}

function NothingToPay({ studio, confirming }: { studio: string; confirming: PDoc[] }) {
  return (
    <Widget i={0} innerClassName="p-5 sm:p-7">
      {confirming.length ? (
        <>
          <span className="grid h-11 w-11 place-items-center rounded-full bg-foreground/[0.06]"><Clock className="h-5 w-5" /></span>
          <p className="type-headline mt-4">{studio} is checking your payment</p>
          <p className="type-subhead mt-1 text-muted-foreground">Once they confirm it, the invoice shows as paid and your receipt appears in Documents.</p>
          <ul className="mt-4 flex flex-col">
            {confirming.map((d) => (
              <li key={d.id} className="flex items-center gap-3 border-t border-border py-3">
                <span className="type-callout min-w-0 flex-1 truncate">{d.title}<span className="type-footnote block text-muted-foreground">{d.number}{d.claim?.at ? ` · you paid ${shortDate(d.claim.at)}` : ""}</span></span>
                <span className="type-callout shrink-0 tabular-nums">{inr(totals(d).total)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="flex min-h-[160px] flex-col items-center justify-center text-center">
          <span className="bg-success grid h-11 w-11 place-items-center rounded-full text-primary-foreground"><Check className="h-5 w-5" strokeWidth={3} /></span>
          <p className="type-headline mt-4">Nothing to pay right now</p>
          <p className="type-subhead mt-1 text-muted-foreground">New invoices from {studio} show up here with the ways to pay.</p>
        </div>
      )}
    </Widget>
  );
}

/** What's paid: the plan as one bar, then paid invoices (each opens its receipt). */
function Paid({ paid, confirming, plan }: { paid: PDoc[]; confirming: PDoc[]; plan: ReturnType<typeof planSummary> }) {
  const trail = usePipeline();
  const receipt = (d: PDoc) => trail.docs.find((x) => x.kind === "receipt" && x.parentId === d.id);
  const [all, setAll] = useState(false);
  const shown = all ? paid : paid.slice(0, 5);
  if (!paid.length && !confirming.length && !plan.total) return null;
  return (
    <div data-tour="pay-history">
      <Widget i={2} innerClassName="p-5">
        <p className="type-headline">Paid</p>
        {plan.total > 0 && (
          <div className="mt-3">
            <div className="flex items-baseline justify-between gap-3"><p className="type-subhead">{inr(plan.paid)} of {inr(plan.total)}</p><p className="type-footnote text-muted-foreground">{plan.pct}%</p></div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-foreground/[0.08]"><motion.div className="bg-progress h-full rounded-full" initial={{ scaleX: 0 }} animate={{ scaleX: plan.pct / 100 }} style={{ originX: 0 }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} /></div>
          </div>
        )}
        <ul className="mt-3 flex flex-col">
          {confirming.map((d) => (
            <li key={d.id} className="flex items-center gap-3 border-t border-border py-3">
              <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1"><span className="type-callout block truncate">{d.title}</span><span className="type-footnote block text-muted-foreground">Waiting for confirmation</span></span>
              <span className="type-callout shrink-0 tabular-nums">{inr(totals(d).total)}</span>
            </li>
          ))}
          {shown.map((d) => {
            const r = receipt(d);
            return (
              <li key={d.id} className="border-t border-border">
                <button type="button" onClick={() => docOpener.open(r?.id ?? d.id)} className="flex w-full items-center gap-3 py-3 text-left">
                  <span className="bg-success grid h-5 w-5 shrink-0 place-items-center rounded-full text-primary-foreground"><Check className="h-3 w-3" strokeWidth={3} /></span>
                  <span className="min-w-0 flex-1"><span className="type-callout block truncate">{d.title}</span><span className="type-footnote block text-muted-foreground">{d.paidAt ? `Paid ${shortDate(d.paidAt)}` : "Paid"}{r ? ` · receipt ${r.number}` : ""}</span></span>
                  <span className="type-callout shrink-0 tabular-nums">{inr(totals(d).total)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {paid.length > 5 && <button type="button" onClick={() => setAll((v) => !v)} className="type-subhead mt-1 font-medium text-muted-foreground hover:text-foreground">{all ? "Show less" : `Show all ${paid.length}`}</button>}
        {!paid.length && !confirming.length && <p className="type-subhead mt-2 text-muted-foreground">Nothing paid yet.</p>}
      </Widget>
    </div>
  );
}

function Ask({ studio }: { studio: string }) {
  const { open } = useSheet();
  const live = usePortalLive();
  if (live && !live.permissions.includes("messages")) return null;
  return (
    <button type="button" data-tour="pay-ask" onClick={() => open("messages")} className="type-subhead flex h-11 items-center justify-center gap-2 rounded-full border border-border font-medium transition-colors hover:bg-muted/60">
      <MessageCircle className="h-4 w-4" />Question about a payment? Message {studio}
    </button>
  );
}
