"use client";

import { SectionHead } from "@/components/portal/Widgets";
import { funnel, pct, stepRates, workspaceKind } from "@/data/admin";
import { Columns, HBars } from "./Charts";
import { useFounder } from "./data";
import { Card, Kpi } from "./Kit";

export function GrowthPage() {
  const { overview } = useFounder();
  const { workspaces, weeks, waitlist } = overview;
  const steps = funnel(workspaces);
  const rates = stepRates(steps);
  const agencies = workspaces.filter((w) => workspaceKind(w) === "agency").length;
  const month = weeks.slice(-4).reduce((a, w) => a + w.signups, 0);
  const share = (n: number) => (workspaces.length ? pct(n / workspaces.length, 0) : "0%");
  const labels = weeks.map((_, i) => (i === weeks.length - 1 ? "Now" : `W${i + 1}`));
  return (
    <div>
      <SectionHead eyebrow="Growth" title="Who comes, who stays" sub="Sign-ups and how far each workspace gets" />

      <div className="gap-g grid grid-cols-2 xl:grid-cols-4">
        <Kpi i={0} label="Sign-ups, 4 weeks" value={month.toLocaleString("en-IN")} note={`${workspaces.length} in total`} />
        <Kpi i={1} label="Sent an invoice" value={share(steps[2]!.value)} note="of all workspaces" />
        <Kpi i={2} label="Agencies" value={share(agencies)} note={`${agencies} with more than one seat`} />
        <Kpi i={3} label="Waitlist" value={waitlist.total.toLocaleString("en-IN")} note={`${waitlist.week} this week`} />
      </div>

      <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2">
        <Card i={1} title="Sign-ups per week" sub="Last 12 weeks, oldest first">
          <Columns data={weeks.map((w) => w.signups)} labels={labels} format={String} label="Sign-ups per week" />
        </Card>
        <Card i={2} title="How far workspaces get" sub="Each step counted across all workspaces">
          <HBars label="Activation funnel" format={String} items={steps.map((s, i) => ({ id: s.id, label: s.label, value: s.value, note: i ? `${pct(rates[i]!, 0)} of the step before` : undefined }))} />
        </Card>
      </div>
    </div>
  );
}
