"use client";

import { useState } from "react";
import { SectionHead, Segmented } from "@/components/portal/Widgets";
import { Slider } from "@/components/portal/Forms";
import { arrGoal, cashInBank, cogsIds, costs, defaultAlive, inrFull, inrShort, monthsToGoal, months, mrrSeries, movement, pct, planMix, plans } from "@/data/admin";
import { Bridge, HBars, LineChart, SegBar } from "./Charts";
import { Card, Kpi } from "./Kit";
import { m, monthLabel } from "./metrics";
import { planColor } from "./Pulse";

export function RevenuePage() {
  const [range, setRange] = useState<6 | 12>(12);
  const [view, setView] = useState<"chart" | "table">("chart");
  const data = mrrSeries.slice(-range), labels = months.slice(-range);
  return (
    <div>
      <SectionHead eyebrow="Revenue" title="Recurring revenue" sub={<>{inrFull(m.mrr)} MRR · {inrShort(m.arr)} ARR · subscriptions only, GST excluded</>}
        right={<Segmented id="rev-range" value={range} onChange={setRange} items={[{ id: 6, label: "6 months" }, { id: 12, label: "12 months" }]} />} />

      <div className="gap-g grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <Kpi i={0} label="ARR" value={inrShort(m.arr)} delta={m.growth} note="run rate" />
        <Kpi i={1} label="Avg. revenue / workspace" value={inrFull(m.unit.arpa)} note="per month" />
        <Kpi i={2} label="Lifetime value" value={inrShort(m.unit.ltv)} note="after costs to serve" />
        <Kpi i={3} label="Net revenue retention" value={pct(m.bridge.nrr)} note="this month" />
        <Kpi i={4} label="Gross margin" value={pct(m.fin.grossMargin, 0)} note="after hosting, AI, fees" />
        <Kpi i={5} label="6-month growth pace" value={pct(m.pace)} note="per month, compounded" />
      </div>

      <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)]">
        <Card i={1} title="MRR" sub={`Dashed line: the MRR that makes ${inrShort(arrGoal)} ARR`} inner="p-pad"
          right={<Segmented id="rev-view" size="sm" value={view} onChange={setView} items={[{ id: "chart", label: "Chart" }, { id: "table", label: "Table" }]} />}>
          {view === "chart"
            ? <LineChart key={range} data={data} labels={labels} format={inrFull} axisFormat={(n) => inrShort(n, 1)} goal={arrGoal / 12} goalLabel={`${inrShort(arrGoal)} ARR`} height={300} label={`MRR, last ${range} months`} />
            : <MrrTable data={data} labels={labels} />}
        </Card>
      </div>

      <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12">
        <Card i={2} className="lg:col-span-7" title="How MRR moved in December" sub={`Net ${m.bridge.net >= 0 ? "+" : ""}${inrShort(m.bridge.net)} · ${pct(m.bridge.revenueChurn)} lost to churn and downgrades`}>
          <Bridge label="MRR bridge for December" format={(n) => inrShort(n, 1)} steps={[
            { label: "Nov 30", value: movement.start, kind: "total" },
            { label: "New", value: movement.newBiz, kind: "up" },
            { label: "Upgrades", value: movement.expansion, kind: "up" },
            { label: "Downgrades", value: movement.contraction, kind: "down" },
            { label: "Churn", value: movement.churned, kind: "down" },
            { label: "Today", value: m.bridge.end, kind: "total" },
          ]} />
        </Card>
        <Card i={3} className="lg:col-span-5" title="Plans" sub="Paying workspaces and MRR per plan">
          <SegBar label="MRR by plan" format={inrShort} parts={planMix.map((p) => ({ id: p.id, label: plans[p.id].label, value: p.mrr, color: planColor[p.id] }))} />
          <table className="type-subhead mt-5 w-full [font-feature-settings:'tnum']">
            <thead><tr className="type-caption text-left text-muted-foreground"><th className="pb-2 font-medium">Plan</th><th className="pb-2 text-right font-medium">Workspaces</th><th className="pb-2 text-right font-medium">MRR</th><th className="pb-2 text-right font-medium">Avg.</th></tr></thead>
            <tbody>
              {planMix.map((p) => (
                <tr key={p.id} className="border-t border-[var(--hairline)]">
                  <td className="py-2.5"><span className="font-medium">{plans[p.id].label}</span> <span className="type-footnote text-muted-foreground">{inrFull(plans[p.id].price)}/mo</span></td>
                  <td className="py-2.5 text-right">{p.workspaces}</td>
                  <td className="py-2.5 text-right font-semibold">{inrShort(p.mrr)}</td>
                  <td className="py-2.5 text-right text-muted-foreground">{inrFull(p.mrr / p.workspaces)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12">
        <Card i={4} className="lg:col-span-5" title="Monthly costs" sub={`${inrShort(m.fin.total)} a month · costs to serve in green`}>
          <HBars label="Monthly costs by category" format={inrShort} items={[...costs].sort((a, b) => b.amount - a.amount).map((c) => ({ id: c.id, label: c.label, value: c.amount, note: cogsIds.includes(c.id) ? "to serve" : undefined }))} />
        </Card>
        <WhatIf />
      </div>
    </div>
  );
}

function MrrTable({ data, labels }: { data: number[]; labels: readonly string[] }) {
  return (
    <table className="type-subhead w-full [font-feature-settings:'tnum']">
      <thead><tr className="type-caption text-left text-muted-foreground"><th className="pb-2 font-medium">Month</th><th className="pb-2 text-right font-medium">MRR</th><th className="pb-2 text-right font-medium">Change</th></tr></thead>
      <tbody>
        {data.map((v, i) => (
          <tr key={labels[i]} className="border-t border-[var(--hairline)]">
            <td className="py-2">{labels[i]} 2026</td>
            <td className="py-2 text-right font-medium">{inrFull(v)}</td>
            <td className="py-2 text-right text-muted-foreground">{i ? `${v >= data[i - 1]! ? "+" : "−"}${pct(Math.abs(v / data[i - 1]! - 1))}` : "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Drag the growth rate and see when ₹1 Cr ARR and break-even arrive. */
function WhatIf() {
  const [rate, setRate] = useState(Math.round(m.pace * 1000) / 10);
  const r = rate / 100;
  const goal = monthsToGoal(m.mrr, arrGoal, r);
  const alive = defaultAlive(m.mrr, r, m.fin.total, cashInBank);
  return (
    <Card i={5} className="lg:col-span-7" inner="p-pad" title="What if growth changes?" sub="Costs stay flat; MRR compounds at the rate you pick">
      <Slider label="Monthly MRR growth" value={rate} onChange={setRate} min={0} max={20} step={0.5} format={(v) => `${v}%`} marks={[0, 5, Math.round(m.pace * 100), 15, 20]} />
      <dl className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3">
        <div className="rounded-[20px] bg-pane p-4"><dt className="type-footnote text-muted-foreground">{inrShort(arrGoal)} ARR</dt><dd className="type-title-2 mt-1 font-semibold">{monthLabel(goal)}</dd><dd className="type-footnote text-muted-foreground">{Number.isFinite(goal) ? `${goal} months away` : "Needs growth above 0%"}</dd></div>
        <div className="rounded-[20px] bg-pane p-4"><dt className="type-footnote text-muted-foreground">Break-even</dt><dd className="type-title-2 mt-1 font-semibold">{alive === null ? "Never" : alive === 0 ? "Now" : monthLabel(alive)}</dd><dd className="type-footnote text-muted-foreground">{alive === null ? "Cash runs out first" : "Default alive"}</dd></div>
        <div className="rounded-[20px] bg-pane p-4"><dt className="type-footnote text-muted-foreground">MRR in 12 months</dt><dd className="type-title-2 mt-1 font-semibold">{inrShort(m.mrr * Math.pow(1 + r, 12))}</dd><dd className="type-footnote text-muted-foreground">from {inrShort(m.mrr)} today</dd></div>
      </dl>
    </Card>
  );
}
