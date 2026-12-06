"use client";

import { memo } from "react";
import { CreditCard, HeartPulse, LifeBuoy, Undo2 } from "lucide-react";
import { Lee } from "@/components/brand/Brand";
import { Hero, SecLabel } from "@/components/portal/HomeSections";
import { useSheet } from "@/components/portal/Sheet";
import { useSession, firstName } from "@/lib/session";
import { accountRequests, accounts, arrGoal, dunning, gmvWeekly, incidents, invoicesPaidWeekly, inrFull, inrShort, momGrowth, months, movement, mrrSeries, pct, planMix, plans, tickets } from "@/data/admin";
import { Columns, LineChart, SegBar } from "./Charts";
import { Card, Kpi, LiveFeed, NeedRow, Odometer, Road } from "./Kit";
import { m } from "./metrics";
import { AdminTopPill } from "./AdminShell";

const weeks = Array.from({ length: 12 }, (_, i) => (i === 11 ? "This wk" : `W${i + 1}`));
export const planColor = { solo: "var(--s1)", studio: "var(--s3)", agency: "var(--s2)" } as const;

export const PulseBody = memo(function PulseBody() {
  const s = useSession();
  const { open } = useSheet();
  const urgent = tickets.filter((t) => t.status === "open" && t.slaMins < 30);
  const atRiskMrr = dunning.reduce((a, d) => a + d.amount, 0);
  const gmvGrowth = momGrowth(gmvWeekly);
  return (
    <>
      <div className="sticky-top xl:h-0 xl:items-start"><AdminTopPill /></div>
      <div className="mt-[clamp(20px,2vw,48px)] xl:mt-0">
        <Hero name={firstName(s?.name ?? "Founder")} eyebrow="Quicklee · Founder console">
          MRR grew <span className="font-semibold text-foreground">{pct(m.growth)}</span> this month to {inrShort(m.mrr)}.{" "}
          {urgent.length > 0
            ? <><span className="font-semibold text-foreground">{urgent.length} quer{urgent.length === 1 ? "y is" : "ies are"}</span> about to miss the reply target.</>
            : <>Nothing is on fire.</>}
        </Hero>
      </div>

      <div className="gap-s mt-[var(--section)] flex flex-col">
        {/* 01 · The big number */}
        <div className="gap-g grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12">
          <Card i={0} className="lg:col-span-8" inner="p-pad" title="Annual run rate" sub={`MRR ${inrFull(m.mrr)} × 12 · ${pct(m.pace)} average monthly growth over 6 months`}>
            <div className="flex flex-col gap-[clamp(20px,2vw,36px)]">
              <div className="overflow-x-auto py-2 [scrollbar-width:none]"><Odometer value={m.arr} className="text-[clamp(30px,3.4vw,64px)]" /></div>
              <Road arr={m.arr} goal={arrGoal} projectedArr={m.projectedArr3} eta={m.goalEta} />
            </div>
          </Card>
          <AliveCard />
        </div>

        {/* 02 · KPIs */}
        <section className="flex flex-col gap-4">
          <SecLabel no="01" title="This month" />
          <div className="gap-g grid grid-cols-2 xl:grid-cols-4">
            <Kpi i={0} label="MRR" value={inrShort(m.mrr)} delta={m.growth} trend={mrrSeries} note="vs November" />
            <Kpi i={1} label="Net new MRR" value={inrShort(m.bridge.net)} delta={m.bridge.net / (mrrSeries[10]! - mrrSeries[9]!) - 1} note={`${inrShort(movement.newBiz)} from new`} trend={mrrSeries.map((v, i) => (i ? v - mrrSeries[i - 1]! : 0)).slice(1)} />
            <Kpi i={2} label="Paying workspaces" value={accounts.paying.toLocaleString("en-IN")} delta={accounts.paying / accounts.payingLastMonth - 1} note={`${accounts.trials} on trial`} />
            <Kpi i={3} label="Revenue churn" value={pct(m.bridge.revenueChurn)} goodWhenUp={false} note={`${pct(m.logoChurn)} of workspaces`} />
          </div>
        </section>

        {/* 03 · Trend + north star */}
        <div className="gap-g grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12">
          <Card i={1} className="lg:col-span-7" title="MRR, 2026" sub="End of each month · hover for month-on-month change"
            right={<button type="button" onClick={() => open("revenue")} className="gloss-btn type-footnote h-8 rounded-full px-3 font-medium">Revenue</button>}>
            <LineChart data={mrrSeries} labels={months} format={inrFull} axisFormat={(n) => inrShort(n, 1)} label="Monthly recurring revenue, January to December 2026" height={240} />
          </Card>
          <Card i={2} className="lg:col-span-5" title="North star: invoices paid through Quicklee" sub={<>Freelancers&apos; client money this week · <span className="font-semibold text-foreground">{invoicesPaidWeekly.at(-1)!.toLocaleString("en-IN")} invoices</span> · {gmvGrowth >= 0 ? "+" : ""}{pct(gmvGrowth)} on last week</>}>
            <p className="t-num font-semibold tracking-[-0.03em]">{inrShort(gmvWeekly.at(-1)!)}</p>
            <div className="mt-3"><Columns data={gmvWeekly} labels={weeks} format={inrFull} axisFormat={(n) => inrShort(n, 1)} label="Value of invoices paid through Quicklee per week, last 12 weeks" sub={(i) => `${invoicesPaidWeekly[i]!.toLocaleString("en-IN")} invoices`} /></div>
          </Card>
        </div>

        {/* 04 · Needs you + live */}
        <div className="gap-g grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12">
          <Card i={3} className="lg:col-span-7" title="Needs you today" sub="Oldest risk first">
            <ul className="flex flex-col gap-2">
              {urgent.map((t, i) => (
                <NeedRow key={t.id} i={i} tone={t.slaMins < 0 ? "crit" : "warn"} icon={<LifeBuoy className="h-4 w-4" />} title={t.subject}
                  meta={`${t.id} · ${t.workspace} · ${t.slaMins < 0 ? `reply target missed by ${-t.slaMins}m` : `${t.slaMins}m left to reply`}`} cta="Reply" onClick={() => open("queries")} />
              ))}
              <NeedRow i={2} tone="warn" icon={<CreditCard className="h-4 w-4" />} title={`${dunning.length} renewals failed · ${inrFull(atRiskMrr)} MRR at risk`} meta={`${dunning.filter((d) => d.daysLeft <= 1).length} lose access tomorrow`} cta="Recover" onClick={() => open("payments")} />
              <NeedRow i={3} tone="info" icon={<Undo2 className="h-4 w-4" />} title={`${accountRequests.length} account requests waiting`} meta={accountRequests.slice(0, 3).map((r) => r.workspace).join(", ")} cta="Review" onClick={() => open("requests")} />
              {incidents.filter((x) => x.status !== "resolved").map((x) => (
                <NeedRow key={x.id} i={4} tone="warn" icon={<HeartPulse className="h-4 w-4" />} title={x.title} meta={`${x.started} · ${x.impact}`} cta="Status" onClick={() => open("system")} />
              ))}
            </ul>
          </Card>
          <Card i={4} className="lg:col-span-5" title={<span className="inline-flex items-center gap-2.5"><span className="live-dot admin-viz" aria-hidden />Live</span>} sub="Sign-ups, payments and tickets as they happen">
            <LiveFeed />
          </Card>
        </div>

        {/* 05 · Plan mix */}
        <section className="flex flex-col gap-4">
          <SecLabel no="02" title="Where MRR comes from" action="Plans and costs" onAction={() => open("revenue")} />
          <Card i={5} inner="p-pad">
            <SegBar label="MRR by plan" format={inrShort} parts={planMix.map((p) => ({ id: p.id, label: `${plans[p.id].label} (${p.workspaces})`, value: p.mrr, color: planColor[p.id] }))} />
          </Card>
        </section>
      </div>
    </>
  );
});

/** "Default alive": does revenue overtake costs before the money runs out? */
function AliveCard() {
  const { open } = useSheet();
  const alive = m.alive !== null;
  return (
    <Card i={1} className="lg:col-span-4" inner="p-pad" title="Default alive?" sub="Revenue at today's growth vs. flat costs and cash in the bank">
      <div className="flex flex-1 flex-col justify-between gap-5">
        <div className="flex items-center gap-4">
          {/* Lee stays flat and still here; one moving Lee per view (the boot loader). */}
          <Lee mood={alive ? "done" : "oops"} size={48} still />
          <div>
            <p className="type-title-2 font-semibold">{alive ? "Yes" : "Not yet"}</p>
            <p className="type-subhead text-muted-foreground">{alive ? (m.alive === 0 ? "Already profitable" : `Break-even in about ${m.alive} month${m.alive === 1 ? "" : "s"}`) : "Cash runs out before revenue catches up"}</p>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-3">
          <div className="rounded-[16px] bg-pane p-3"><dt className="type-footnote text-muted-foreground">Net burn / month</dt><dd className="type-headline mt-0.5 [font-feature-settings:'tnum']">{m.fin.burn > 0 ? inrShort(m.fin.burn) : "None"}</dd></div>
          <div className="rounded-[16px] bg-pane p-3"><dt className="type-footnote text-muted-foreground">Runway</dt><dd className="type-headline mt-0.5">{Number.isFinite(m.fin.runway) ? `${Math.floor(m.fin.runway)} months` : "Unlimited"}</dd></div>
        </dl>
        <button type="button" onClick={() => open("revenue")} className="gloss-btn type-subhead flex h-10 items-center justify-center gap-2 rounded-full px-4 font-medium">See costs</button>
      </div>
    </Card>
  );
}

