"use client";

import { SectionHead } from "@/components/portal/Widgets";
import { Empty } from "./data";

export function RevenuePage() {
  return (
    <div>
      <SectionHead eyebrow="Revenue" title="Recurring revenue" sub="Subscriptions to Quicklee" />
      <Empty title="Billing isn't set up yet">Quicklee doesn&apos;t charge for plans yet, so there is no revenue to show. MRR, plans and churn appear here once billing is connected.</Empty>
    </div>
  );
}
