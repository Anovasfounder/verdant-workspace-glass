import Link from "next/link";
import { GST_NOTE } from "@/data/pricing";
import { LegalPage } from "@/components/landing/Legal";

export const metadata = {
  title: "Terms · Quicklee",
  description: "The agreement between you and Quicklee when you use the workspace.",
};

/* Plain-language terms for the early-access product. Have them reviewed by a lawyer before launch. */
export default function Page() {
  return (
    <LegalPage
      page="terms"
      title="Terms of service"
      updated="17 December 2026"
      intro="The short version: your work is yours, use Quicklee fairly, and confirm what Lee drafts before it goes out."
    >
      <h2>Agreeing to these terms</h2>
      <p>
        By creating an account or using Quicklee you agree to these terms and to our <Link href="/privacy">privacy policy</Link>.
        If you use Quicklee for a business, you agree on its behalf and confirm you’re allowed to.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>You must be 18 or older and give accurate details.</li>
        <li>Keep your sign-in secure. You’re responsible for what happens under your account and your teammates’ accounts.</li>
        <li>You decide who joins your workspace and which client devices can open a portal. Turn off links and devices you no longer trust.</li>
      </ul>

      <h2>Your content</h2>
      <p>
        Everything you put into Quicklee stays yours. You give us permission to store, process and show it only as needed to run
        the service for you. You’re responsible for having the right to upload it, and for how you use your clients’ information.
      </p>

      <h2>Fair use</h2>
      <p>Don’t use Quicklee to:</p>
      <ul>
        <li>break the law, or send spam, scams or harassment;</li>
        <li>upload malware, or content you don’t have the rights to;</li>
        <li>try to get into other workspaces, or probe, overload or get around the limits of the service;</li>
        <li>resell or copy the service.</li>
      </ul>
      <p>We may suspend accounts that do, and we’ll tell you why unless the law or safety stops us.</p>

      <h2>Lee, the assistant</h2>
      <p>
        Lee writes suggestions with AI and can be wrong. It never acts on its own: messages, meetings, documents, leads and
        to-dos happen only when you confirm them. Check what Lee drafts before you send it. Answers are limited per plan.
      </p>

      <h2>Documents and payments</h2>
      <p>
        Quicklee helps you prepare quotes, invoices, receipts and contracts, and work out GST. It isn’t tax, legal or accounting
        advice: you’re responsible for what your documents say and for your own taxes. Payments from your clients go straight
        to you, through your own UPI, bank or payment account. We don’t hold your clients’ money.
      </p>

      <h2>Plans and billing</h2>
      <ul>
        <li>The Starter plan is free, with the limits shown on the <Link href="/pricing">pricing</Link> page.</li>
        <li>Paid plans are for a month or a year, in Indian rupees, paid through Razorpay (or Whop, for cards from outside India). {GST_NOTE}.</li>
        <li>Each payment gives you the plan until the date shown before you pay. Nothing is charged by itself; we remind you to renew.</li>
        <li>When that time ends, your workspace pauses until you renew. Your work is kept, and your clients can still open their portals.</li>
        <li>We don’t refund part of a period unless the law requires it. See <Link href="/refunds">refunds &amp; cancellation</Link>.</li>
        <li>We’ll tell you at least 30 days before a price change applies to you.</li>
      </ul>

      <h2>Early access</h2>
      <p>
        Quicklee is new and still growing. Features may change, and some connections are still being built. We work to keep
        it running and your data safe, but we can’t promise it will always be available or free of errors. Keep your own copies
        of anything you can’t afford to lose.
      </p>

      <h2>Limits on liability</h2>
      <p>
        As far as the law allows, Quicklee is provided “as is”, and we aren’t liable for indirect or consequential losses such as
        lost profits, clients or data. Our total liability is limited to what you paid us in the 12 months before the claim.
        Nothing here limits liability that can’t be limited by law.
      </p>

      <h2>Ending</h2>
      <p>
        You can stop using Quicklee and close your account at any time. We may end or suspend accounts that break these terms.
        Before we close an account for any other reason, we’ll give you notice and time to export your data.
      </p>

      <h2>Changes and law</h2>
      <p>
        We’ll tell you in the app before important changes to these terms apply. These terms are governed by the laws of India,
        and the courts of India have jurisdiction.
      </p>

      <h2>Contact</h2>
      <p>Questions about these terms? Reach us from <strong>Settings → Support</strong> in the app.</p>
    </LegalPage>
  );
}
