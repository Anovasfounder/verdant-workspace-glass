"use client";

import { SectionHead } from "@/components/portal/Widgets";
import { planOf } from "@/data/billing";
import { inrFull, inrShort, monthlyTakings, renewals, rupees, runRate, sum, type Purchase } from "@/data/admin";
import { Columns, HBars } from "./Charts";
import { Empty, KeysNote, useFounder } from "./data";
import { Card, Kpi } from "./Kit";

const date = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const monthLabel = (ym: string) => new Date(`${ym}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short" });

export function RevenuePage() {
  const { billing } = useFounder();
  if (!billing) return <div><Head /><Empty title="Revenue can't be read yet">Apply migration 0026 (bun run db:migrate) so the console can read plan purchases.</Empty></div>;
  if (!billing.configured) return <div><Head /><Empty title="No Razorpay keys">Plans can&apos;t be bought until RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are set on the server.</Empty></div>;

  const { purchases, payments } = billing;
  const rate = runRate(purchases);
  const months = monthlyTakings(payments);
  const thisMonth = months.at(-1)!;
  const { due, lapsed } = renewals(purchases);
  const total = sum(payments.map((p) => rupees(p.amount)));
  return (
    <div>
      <Head test={billing.test} />
      <div className="gap-g grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 xl:grid-cols-4">
        <Kpi i={0} label="Monthly run-rate" value={inrShort(rate.mrr)} note="plans in force, yearly ÷ 12" />
        <Kpi i={1} label="Yearly run-rate" value={inrShort(rate.arr)} note="monthly × 12" />
        <Kpi i={2} label="Paying workspaces" value={String(rate.paying)} note={`${lapsed.length} lapsed in 30 days`} />
        <Kpi i={3} label="Received this month" value={inrShort(thisMonth.value)} note={`${inrShort(total)} since the start`} />
      </div>

      <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12">
        <Card i={1} className="lg:col-span-7" title="Money received per month" sub="Plan payments, last 12 months">
          <Columns data={months.map((m) => m.value)} labels={months.map((m) => monthLabel(m.month))} format={inrFull} axisFormat={(n) => inrShort(n, 1)}
            label="Plan payments received per month" sub={(i) => `${months[i]!.count} payment${months[i]!.count === 1 ? "" : "s"}`} />
        </Card>
        <Card i={2} className="lg:col-span-5" title="Plans in force" sub="By monthly run-rate">
          {rate.plans.length
            ? <HBars label="Run-rate by plan" format={inrFull} items={rate.plans.map((p) => ({ id: p.plan, label: planOf(p.plan).name, value: p.mrr, note: `${p.count} workspace${p.count === 1 ? "" : "s"}` }))} />
            : <p className="type-subhead grid min-h-[160px] place-items-center text-muted-foreground">No one is on a paid plan yet.</p>}
        </Card>
      </div>

      <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2">
        <Card i={3} title="Ending in 30 days" sub="Plans that run out unless renewed">
          <List rows={due} empty="No plan ends in the next 30 days." right={(p) => `ends ${date(p.ends!)}`} />
        </Card>
        <Card i={4} title="Lapsed in 30 days" sub="Paid time ran out with no renewal">
          <List rows={lapsed} empty="No plan has lapsed." right={(p) => `ended ${date(p.ends!)}`} />
        </Card>
      </div>
    </div>
  );
}

function Head({ test }: { test?: boolean }) {
  return <SectionHead eyebrow="Revenue" title="Plan revenue" sub="What workspaces pay Quicklee, read from Razorpay" right={test !== undefined && <KeysNote test={test} />} />;
}

function List({ rows, empty, right }: { rows: Purchase[]; empty: string; right: (p: Purchase) => string }) {
  if (!rows.length) return <p className="type-subhead grid min-h-[120px] place-items-center text-muted-foreground">{empty}</p>;
  return (
    <ul className="flex flex-col">
      {rows.map((p) => (
        <li key={p.id} className="flex items-center gap-3 border-b border-[var(--hairline)] py-2.5 last:border-0">
          <span className="min-w-0 flex-1">
            <span className="type-subhead block truncate font-medium">{p.studio}</span>
            <span className="type-footnote block truncate text-muted-foreground">{planOf(p.plan).name} · {p.cycle} · {inrFull(rupees(p.amount))}</span>
          </span>
          <span className="type-footnote shrink-0 text-muted-foreground">{right(p)}</span>
        </li>
      ))}
    </ul>
  );
}
