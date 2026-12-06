"use client";

import { useState } from "react";
import { Link2, RefreshCw } from "lucide-react";
import { SectionHead, Segmented } from "@/components/portal/Widgets";
import { charges, dailyCollected, dunning as seedDunning, inrFull, inrShort, pct, settlements, sum, type ChargeStatus } from "@/data/admin";
import { Columns, Ring } from "./Charts";
import { Card, Kpi, PlanTag, StatusChip, TillRoll, useToast } from "./Kit";

type Filter = "all" | ChargeStatus;

export function PaymentsPage() {
  const [filter, setFilter] = useState<Filter>("all");
  const [dun, setDun] = useState(seedDunning);
  const [toast, setToast] = useToast();
  const today = charges.filter((c) => c.day === "today");
  const collected = sum(dailyCollected);
  const tried = charges.filter((c) => c.status !== "pending");
  const success = tried.filter((c) => c.status === "paid").length / tried.length;
  const refunds = charges.filter((c) => c.status === "refunded");
  const list = filter === "all" ? charges : charges.filter((c) => c.status === filter);
  const count = (s: ChargeStatus) => charges.filter((c) => c.status === s).length;
  const act = (id: string, msg: string, drop = false) => { setToast(msg); if (drop) setDun((d) => d.filter((x) => x.id !== id)); };

  return (
    <div>
      <SectionHead eyebrow="Payments" title="Money in" sub="Subscription charges, failed renewals and settlements to the bank" />

      <div className="gap-g grid grid-cols-2 xl:grid-cols-4">
        <Kpi i={0} label="Collected this month" value={inrShort(collected)} delta={0.12} note="vs same days in Nov" trend={dailyCollected} />
        <Kpi i={1} label="Charge success rate" value={pct(success, 0)} note={`${tried.length} attempts, 2 days`} />
        <Kpi i={2} label="MRR at risk" value={inrFull(sum(dun.map((d) => d.amount)))} goodWhenUp={false} note={`${dun.length} failed renewals`} />
        <Kpi i={3} label="Refunds" value={inrFull(sum(refunds.map((c) => c.amount)))} note={`${refunds.length} this week`} />
      </div>

      <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12">
        <div className="gap-g flex min-w-0 flex-col lg:col-span-7">
          <Card i={1} title="Collected per day" sub="December so far · GST included">
            <Columns data={dailyCollected} labels={dailyCollected.map((_, i) => `Dec ${i + 1}`)} format={inrFull} axisFormat={(n) => inrShort(n, 1)} label="Money collected per day in December" height={200} />
          </Card>
          <Card i={2} title="Failed renewals" sub="Retried automatically on day 1, 3 and 5. Access pauses after 7 days.">
            {dun.length === 0 ? <p className="type-subhead grid min-h-[120px] place-items-center text-muted-foreground">Every renewal is recovered.</p> : (
              <ul className="flex flex-col gap-2">
                {dun.map((d) => (
                  <li key={d.id} className="rise-in flex flex-wrap items-center gap-3 rounded-[20px] bg-pane p-3">
                    <Ring value={d.daysLeft / 7} color={d.daysLeft <= 1 ? "var(--crit)" : d.daysLeft <= 4 ? "var(--warn)" : "var(--s1)"} label={`${d.daysLeft} days before access pauses`}>
                      <span className="type-footnote font-semibold">{d.daysLeft}d</span>
                    </Ring>
                    <span className="min-w-0 flex-1">
                      <span className="type-callout flex items-center gap-2 font-medium"><span className="truncate">{d.workspace}</span><PlanTag plan={d.plan} /></span>
                      <span className="type-footnote block truncate text-muted-foreground">{d.reason} · try {d.attempts} of 3 · next: {d.nextRetry}</span>
                    </span>
                    <span className="type-callout font-semibold [font-feature-settings:'tnum']">{inrFull(d.amount)}</span>
                    <span className="flex gap-2">
                      <button type="button" onClick={() => act(d.id, `Payment link sent to ${d.workspace}`)} className="gloss-btn type-footnote inline-flex h-8 items-center gap-1.5 rounded-full px-3 font-medium"><Link2 className="h-3.5 w-3.5" />Send link</button>
                      <button type="button" onClick={() => act(d.id, `${d.workspace} recovered · ${inrFull(d.amount)}`, true)} className="type-footnote inline-flex h-8 items-center gap-1.5 rounded-full bg-ink px-3 font-medium text-ink-foreground"><RefreshCw className="h-3.5 w-3.5" />Retry now</button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <Card i={3} className="lg:col-span-5" title="Today's till" sub={`${today.length} charges since midnight`}>
          <div className="flex flex-1 items-start justify-center pt-2"><TillRoll items={today} /></div>
        </Card>
      </div>

      <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12">
        <Card i={4} className="lg:col-span-8" title="All charges"
          right={<Segmented id="pay-filter" size="sm" value={filter} onChange={setFilter} items={[
            { id: "all", label: "All" }, { id: "paid", label: `Paid ${count("paid")}` }, { id: "failed", label: `Failed ${count("failed")}` }, { id: "refunded", label: "Refunded" }, { id: "pending", label: "Pending" },
          ]} />}>
          <div className="-mx-1 overflow-x-auto px-1">
            <table key={filter} className="type-subhead w-full min-w-[620px] [font-feature-settings:'tnum']">
              <thead><tr className="type-caption text-left text-muted-foreground"><th className="pb-2 font-medium">Workspace</th><th className="pb-2 font-medium">Plan</th><th className="pb-2 font-medium">Method</th><th className="pb-2 font-medium">When</th><th className="pb-2 font-medium">Status</th><th className="pb-2 text-right font-medium">Amount</th></tr></thead>
              <tbody>
                {list.map((c, i) => (
                  <tr key={c.id} className="rise-in border-t border-[var(--hairline)]" style={{ animationDelay: `${0.03 * Math.min(i, 8)}s` }}>
                    <td className="py-2.5 font-medium">{c.workspace}{c.annual && <span className="type-footnote ml-2 text-muted-foreground">yearly</span>}</td>
                    <td className="py-2.5"><PlanTag plan={c.plan} /></td>
                    <td className="py-2.5 text-muted-foreground">{c.method}</td>
                    <td className="py-2.5 text-muted-foreground">{c.day === "today" ? "Today" : "Yesterday"}, {c.at}</td>
                    <td className="py-2.5"><StatusChip status={c.status} /></td>
                    <td className="py-2.5 text-right font-semibold">{inrFull(c.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!list.length && <p className="type-subhead py-10 text-center text-muted-foreground">No charges with this status.</p>}
          </div>
        </Card>
        <Card i={5} className="lg:col-span-4" title="Settlements" sub="Gateway → bank, two working days">
          <ul className="flex flex-col">
            {settlements.map((s) => (
              <li key={s.id} className="flex items-center gap-3 border-b border-[var(--hairline)] py-3 last:border-0">
                <span className="min-w-0 flex-1">
                  <span className="type-callout block font-medium">{s.date}</span>
                  <span className="type-footnote block text-muted-foreground">Fees {inrFull(s.fees)}</span>
                </span>
                <StatusChip status={s.status} />
                <span className="type-callout w-24 text-right font-semibold [font-feature-settings:'tnum']">{inrFull(s.gross - s.fees)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      {toast}
    </div>
  );
}
