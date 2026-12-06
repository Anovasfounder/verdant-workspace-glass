"use client";

import { SectionHead } from "@/components/portal/Widgets";
import { accounts, cities, cohorts, funnel, pct, sources, stepRates } from "@/data/admin";
import { Cohorts, HBars } from "./Charts";
import { Card, Kpi } from "./Kit";

export function GrowthPage() {
  const rates = stepRates(funnel);
  const signups = funnel[1]!.value, paid = funnel[funnel.length - 1]!.value;
  const trialToPaid = paid / funnel[3]!.value;
  const best = [...sources].sort((a, b) => b.paying / b.signups - a.paying / a.signups)[0]!;
  return (
    <div>
      <SectionHead eyebrow="Growth" title="Who comes, who stays" sub="Last 30 days of sign-ups, trials and the months after" />

      <div className="gap-g grid grid-cols-2 xl:grid-cols-4">
        <Kpi i={0} label="Sign-ups" value={signups.toLocaleString("en-IN")} delta={0.14} note="vs previous 30 days" />
        <Kpi i={1} label="Trial → paid" value={pct(trialToPaid)} delta={0.03} note={`${accounts.trials} trials running`} />
        <Kpi i={2} label="Activation" value={pct(rates[2]!)} note="sign-ups who sent an invoice" />
        <Kpi i={3} label="Best channel" value={best.label.split(" ")[0]!} note={`${pct(best.paying / best.signups)} become paying`} />
      </div>

      <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12">
        <Card i={1} className="lg:col-span-5" title="Funnel" sub="Each step as a share of the step before">
          <Funnel />
        </Card>
        <Card i={2} className="lg:col-span-7" title="Retention by sign-up month" sub="Share of each month's new paying workspaces still paying">
          <Cohorts rows={cohorts} />
        </Card>
      </div>

      <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2">
        <Card i={3} title="Where sign-ups come from" sub="Bar: sign-ups · right: how many became paying">
          <HBars label="Sign-ups by source" format={(n) => n.toLocaleString("en-IN")} items={sources.map((s) => ({ id: s.id, label: s.label, value: s.signups, note: `${s.paying} paying` }))} />
        </Card>
        <Card i={4} title="Paying workspaces by city" sub={`${accounts.paying} in total`}>
          <HBars label="Paying workspaces by city" color="var(--s3)" format={String} items={cities.map((c) => ({ id: c.city, label: c.city, value: c.workspaces }))} />
        </Card>
      </div>
    </div>
  );
}

/** Centered funnel: each bar's width is its share of visits; conversion sits between bars. */
function Funnel() {
  const top = funnel[0]!.value;
  const rates = stepRates(funnel);
  return (
    <ol className="admin-viz flex flex-col">
      {funnel.map((s, i) => (
        <li key={s.id} className="rise-in" style={{ animationDelay: `${0.05 * i}s` }}>
          {i > 0 && <p className="type-footnote py-1.5 text-center text-muted-foreground">↓ <span className="font-semibold text-foreground">{pct(rates[i]!)}</span></p>}
          <div className="flex items-center gap-3">
            <span className="type-subhead w-[42%] shrink-0 truncate">{s.label}</span>
            <span className="flex min-w-0 flex-1 justify-start">
              <span className="h-7 rounded-[4px]" style={{ width: `${Math.max(3, Math.sqrt(s.value / top) * 100)}%`, background: `var(--seq-${6 - i})` }} />
            </span>
            <span className="type-subhead w-16 shrink-0 text-right font-semibold [font-feature-settings:'tnum']">{s.value.toLocaleString("en-IN")}</span>
          </div>
        </li>
      ))}
      <li className="type-footnote mt-3 text-muted-foreground">Bar length uses a square-root scale so small steps stay visible.</li>
    </ol>
  );
}
