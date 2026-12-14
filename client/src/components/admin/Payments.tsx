"use client";

import { SectionHead } from "@/components/portal/Widgets";
import { Empty } from "./data";

export function PaymentsPage() {
  return (
    <div>
      <SectionHead eyebrow="Payments" title="Money in" sub="Subscription charges, failed renewals and settlements" />
      <Empty title="No payment gateway yet">Charges and settlements appear here once Quicklee takes subscription payments. Money freelancers record from their own clients is on Pulse.</Empty>
    </div>
  );
}
