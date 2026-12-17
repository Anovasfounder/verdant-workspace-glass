import Link from "next/link";
import { LegalPage } from "@/components/landing/Legal";

export const metadata = {
  title: "About & contact · Quicklee",
  description: "What Quicklee is, and how to reach us.",
};

export default function Page() {
  const email = process.env["NEXT_PUBLIC_SUPPORT_EMAIL"];
  return (
    <LegalPage page="contact" title="About & contact" updated="17 December 2026"
      intro="Quicklee is one workspace for freelancers and studios to run every client, made in India.">
      <h2>About Quicklee</h2>
      <p>
        Leads, projects, documents, meetings, chat and payments in one place, with a private portal for each client. It’s
        online software: you sign up, use it in your browser, and pay for a <Link href="/pricing">plan</Link> when the free one gets small.
      </p>

      <h2>Contact us</h2>
      <ul>
        {email && <li><strong>Email.</strong> <a href={`mailto:${email}`}>{email}</a></li>}
        <li><strong>In the app.</strong> Settings → Support. Your request reaches us directly and the reply shows there.</li>
      </ul>
      <p>About a payment? Include the payment ID from Settings → Plan &amp; billing. See also <Link href="/refunds">refunds &amp; cancellation</Link>.</p>
    </LegalPage>
  );
}
