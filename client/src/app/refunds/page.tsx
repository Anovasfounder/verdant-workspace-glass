import Link from "next/link";
import { LegalPage } from "@/components/landing/Legal";

export const metadata = {
  title: "Refunds & cancellation · Quicklee",
  description: "How to stop a Quicklee plan, and when we refund a payment.",
};

/* Must match what src/server/billing.ts does. */
export default function Page() {
  return (
    <LegalPage page="refunds" title="Refunds & cancellation" updated="17 December 2026"
      intro="Stop any time and keep your plan until the period you've paid for ends. If we charged you by mistake, you get it back.">
      <h2>Cancelling</h2>
      <ul>
        <li>If your plan renews by itself, the workspace owner can stop it in <strong>Settings → Plan &amp; billing → Turn off renewal</strong>.</li>
        <li>You keep the plan until the end of the period you’ve paid for, then move to the free Starter plan. Nothing is deleted.</li>
        <li>A plan that doesn’t renew by itself simply ends on the date shown there.</li>
      </ul>

      <h2>When we refund</h2>
      <ul>
        <li>You were charged twice for the same period.</li>
        <li>You paid and the plan never switched on, and we couldn’t fix it.</li>
        <li>You were charged after turning renewal off.</li>
        <li>The law requires it.</li>
      </ul>
      <p>Otherwise we don’t refund a period that has already started, including unused days when you upgrade or stop early.</p>

      <h2>How to ask</h2>
      <p>
        <Link href="/contact">Contact us</Link> with the payment ID shown next to the payment in Plan &amp; billing. Approved refunds go back
        to the card, UPI or bank account you paid with. How long the money takes to arrive depends on your bank.
      </p>

      <h2>Delivery</h2>
      <p>Quicklee is software you use online. Nothing is shipped; a paid plan switches on in your workspace once the payment is confirmed.</p>
    </LegalPage>
  );
}
