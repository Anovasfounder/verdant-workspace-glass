"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ExternalLink, RefreshCw } from "lucide-react";
import { syncPurchaseAction } from "@/app/actions/founder";
import { SectionHead, Segmented } from "@/components/portal/Widgets";
import { planOf } from "@/data/billing";
import { inrFull, rupees, stuck, type Purchase } from "@/data/admin";
import { Empty, KeysNote, useFounder } from "./data";
import { Card, useToast } from "./Kit";

type Tab = "payments" | "purchases" | "attention";
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const statusLabel: Record<string, string> = {
  created: "Checkout opened", attempted: "Payment tried", paid: "Paid", authenticated: "Authorised", active: "Active",
  pending: "Charge failing", halted: "Stopped by failures", cancelled: "Cancelled", completed: "Completed", expired: "Expired", paused: "Paused",
};

export function PaymentsPage() {
  const { billing } = useFounder();
  const [tab, setTab] = useState<Tab>("payments");
  if (!billing) return <div><Head /><Empty title="Payments can't be read yet">Apply migration 0026 (bun run db:migrate) so the console can read plan payments.</Empty></div>;
  if (!billing.configured) return <div><Head /><Empty title="No Razorpay keys">Payments appear here once RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are set.</Empty></div>;
  const attention = stuck(billing.purchases);
  return (
    <div>
      <Head test={billing.test} />
      <Segmented id="pay-tab" value={tab} onChange={setTab} items={[
        { id: "payments", label: `Payments ${billing.payments.length}` },
        { id: "purchases", label: `Purchases ${billing.purchases.length}` },
        { id: "attention", label: `Needs a look ${attention.length}` },
      ]} />
      <div className="mt-4">
        {tab === "payments" && <PaymentList />}
        {tab === "purchases" && <PurchaseList rows={billing.purchases} empty="No one has opened checkout yet." />}
        {tab === "attention" && <PurchaseList rows={attention} empty="Nothing is stuck. Unpaid checkouts older than an hour and failing renewals show here." />}
      </div>
    </div>
  );
}

function Head({ test }: { test?: boolean }) {
  return <SectionHead eyebrow="Payments" title="Money in" sub="Plan payments to Quicklee. Razorpay is the source of truth: Check re-reads a purchase from it." right={test !== undefined && <KeysNote test={test} />} />;
}

function PaymentList() {
  const { billing } = useFounder();
  const rows = billing!.payments;
  if (!rows.length) return <Empty title="No payments yet">A plan payment shows here as soon as Razorpay confirms it.</Empty>;
  return (
    <Card inner="p-pad-sm">
      <ul className="flex flex-col">
        {rows.map((p) => (
          <li key={p.id} className="flex items-center gap-3 border-b border-[var(--hairline)] py-2.5 last:border-0">
            <span className="min-w-0 flex-1">
              <span className="type-subhead block truncate font-medium">{p.studio}</span>
              <span className="type-footnote block truncate text-muted-foreground">{planOf(p.plan).name} · {p.cycle} · <span suppressHydrationWarning>{when(p.at)}</span></span>
            </span>
            <span className="type-subhead shrink-0 font-semibold [font-feature-settings:'tnum']">{inrFull(rupees(p.amount))}</span>
            {p.receipt
              ? <a href={p.receipt} target="_blank" rel="noopener noreferrer" aria-label="Open receipt" className="gloss-btn grid h-9 w-9 shrink-0 place-items-center rounded-full"><ExternalLink className="h-4 w-4" /></a>
              : <span className="type-footnote hidden w-[120px] shrink-0 truncate text-right text-muted-foreground sm:block" title={p.id}>{p.id}</span>}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function PurchaseList({ rows, empty }: { rows: Purchase[]; empty: string }) {
  const router = useRouter();
  const [toast, say] = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  if (!rows.length) return <Empty title="Nothing here">{empty}</Empty>;
  const check = async (id: string) => {
    setBusy(id);
    const ok = await syncPurchaseAction(id);
    setBusy(null);
    say(ok ? "Checked with Razorpay." : "Razorpay couldn't be reached. Try again.");
    if (ok) router.refresh();
  };
  return (
    <Card inner="p-pad-sm">
      <ul className="flex flex-col">
        {rows.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[var(--hairline)] py-2.5 last:border-0">
            <span className="min-w-0 flex-1">
              <span className="type-subhead block truncate font-medium">{p.studio}{p.current && <span className="type-footnote ml-2 font-normal text-muted-foreground">in force</span>}</span>
              <span className="type-footnote block truncate text-muted-foreground">
                {planOf(p.plan).name} · {p.cycle} · {inrFull(rupees(p.amount))} · <span suppressHydrationWarning>opened {day(p.created)}</span>
                {p.ends && <> · paid to {day(p.ends)}</>}{p.cancelled && " · renewal off"}
              </span>
            </span>
            <span className="type-footnote shrink-0 text-muted-foreground">{statusLabel[p.status] ?? p.status}{p.paid ? ` · ${inrFull(rupees(p.paid))} in` : ""}</span>
            <button type="button" onClick={() => void check(p.id)} disabled={busy === p.id}
              className="gloss-btn type-footnote flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 font-medium disabled:opacity-60">
              <RefreshCw className={`h-3.5 w-3.5 ${busy === p.id ? "animate-spin" : ""}`} />Check
            </button>
          </li>
        ))}
      </ul>
      {toast}
    </Card>
  );
}
