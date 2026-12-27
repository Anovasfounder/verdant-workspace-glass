import Link from "next/link";
import { LegalPage } from "@/components/landing/Legal";

export const metadata = {
  title: "Privacy · Quicklee",
  description: "What Quicklee collects, why, who processes it, and the choices you have.",
};

/*
 * Written to match how the app works today (see CLAUDE.md). When a processor, cookie or data
 * flow changes, change this page in the same commit. Have it reviewed by a lawyer before launch.
 */
export default function Page() {
  return (
    <LegalPage
      page="privacy"
      title="Privacy policy"
      updated="17 December 2026"
      intro="Quicklee holds your client work, so we keep as little as we can, never sell it, and lock chats so even we can't read them."
    >
      <h2>Who we are</h2>
      <p>
        Quicklee is a workspace for freelancers and studios, made in India. In this policy, “we” means Quicklee, “you” means the
        freelancer or studio with an account, and “your clients” means the people you invite to a client portal.
      </p>
      <p>
        For the client work you put into Quicklee, you decide what goes in and why; we process it for you, to run the service.
        For your account itself, we are responsible for it.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li><strong>Account.</strong> Your name, email address and sign-in details, and your studio’s brand name and logo if you add them.</li>
        <li><strong>Your work.</strong> Clients, projects, leads, documents, meetings, to-dos, invoices and payment records you create, and files you upload.</li>
        <li><strong>Messages.</strong> Chats with clients and teammates, stored end-to-end encrypted (see below).</li>
        <li><strong>Client portal devices.</strong> When a client opens a portal link, a record of that device and whether you allowed it. We store a hash of the device secret, never the secret itself.</li>
        <li><strong>Connections.</strong> If you connect Google or Zoom, the access tokens they give us, encrypted at rest, used only to create and cancel the meetings you book.</li>
        <li><strong>Plan payments.</strong> If you buy a Quicklee plan: which plan, the amount, the date and the payment ID from Razorpay or Whop. You enter card and UPI details with them; we never see them.</li>
        <li><strong>Waitlist.</strong> If you joined our waitlist before launch, the email address you gave. The waitlist is now closed.</li>
        <li><strong>Usage and support.</strong> Which days your workspace is opened, and the support requests and replies you send us.</li>
        <li><strong>Technical data.</strong> IP address and basic request data, used to keep the service secure and to apply rate limits.</li>
      </ul>
      <p>We don’t run advertising, ad trackers or third-party analytics on Quicklee.</p>

      <h2>Google account data</h2>
      <p>
        <strong>Signing in with Google</strong> gives us only your name, email address and profile picture, used to create and sign in to your account.
      </p>
      <p>
        <strong>Connecting Google Calendar</strong> (Settings, Connections) is optional. It asks for permission to create and change events on your
        calendar (<code>calendar.events</code>). Quicklee uses it only when you book or cancel a meeting with a client: it creates that event with a
        Google Meet link, invites your client, and deletes the event if you cancel. We don&rsquo;t read, copy or store your other events. We keep the
        access token Google gives us, encrypted, plus the id and link of each meeting you book. You can disconnect at any time in Settings, or remove
        Quicklee&rsquo;s access at <a href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a>; disconnecting deletes the token.
      </p>
      <p>
        Quicklee&rsquo;s use and transfer to any other app of information received from Google APIs will adhere to the{" "}
        <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use
        requirements. We don&rsquo;t use Google user data for advertising, don&rsquo;t sell it, don&rsquo;t use it to train AI models, and no person
        reads it unless you ask us to for support, it&rsquo;s needed for security, or the law requires it.
      </p>

      <h2>Chats are end-to-end encrypted</h2>
      <p>
        Messages and chat attachments are encrypted in the browser before they’re sent. The keys stay on the devices in the
        conversation. Our servers store only sealed messages and can’t read them. If every device that holds a key is lost, those
        messages can’t be recovered.
      </p>

      <h2>Lee, the assistant</h2>
      <p>
        When you ask Lee something, we send your question and a short text summary of what you can already see in Quicklee
        (for example your clients with their contact details and notes, upcoming meetings, amounts due and unread counts) to an AI service to write the answer: Groq first, and when Groq is busy or out of capacity, Google’s
        Gemini, Cerebras, AgentRouter (a service that passes requests on to AI models) or DeepSeek.
        Chat message text is never sent to Lee. In chat, Lee only proposes actions; nothing happens until you confirm it.
      </p>
      <p>
        If you switch on Autopilot (Settings, Lee), Lee emails your clients for you through Resend: payment reminders, replies
        to new enquiries, follow-ups on proposals, meeting reminders and review requests, plus a morning summary to you. These use
        fixed wording; no AI writes them. When a client answers one of those emails, the reply comes to Quicklee first: we pass its
        text to the AI services below to work out what it means (for example &ldquo;says they paid&rdquo;), keep only that verdict,
        a date if they gave one and a one-line summary for 60 days, and forward the whole reply to your email. We don&rsquo;t keep the reply itself.
      </p>
      <p>
        While Quicklee is in early access, Lee runs on these services’ free tiers, where they may keep or use prompts to
        improve their products. DeepSeek is based in China and processes requests on its own servers there. Don’t ask Lee about anything
        you wouldn’t want processed that way. We’ll update this page when that changes.
      </p>
      <p>
        Under each answer you can mark it helpful or not helpful. Helpful keeps only the rating and which AI model answered.
        Not helpful also sends us that question and Lee’s answer, so we can see what went wrong and fix it. Only the Quicklee team
        can read it, and we delete it once we’ve looked at it.
      </p>

      <h2>Who processes data for us</h2>
      <ul>
        <li><strong>Supabase.</strong> Sign-in, and storage for project files.</li>
        <li><strong>Neon.</strong> The database for your workspace.</li>
        <li><strong>Vercel.</strong> Hosting for the app.</li>
        <li><strong>Google.</strong> Gemini for Lee and Write with Lee, Google Calendar and Meet if you connect them, and Google Fonts for the typeface.</li>
        <li><strong>Groq.</strong> Main AI for Lee and Write with Lee.</li>
        <li><strong>Cerebras.</strong> Backup AI for Lee and Write with Lee.</li>
        <li><strong>AgentRouter.</strong> Backup AI for Lee and Write with Lee; it passes requests on to the AI model it runs them on.</li>
        <li><strong>DeepSeek.</strong> Backup AI for Lee and Write with Lee.</li>
        <li><strong>Razorpay.</strong> Payments for Quicklee plans. We pass it your email address to fill in its payment window.</li>
        <li><strong>Whop.</strong> Payments for Quicklee plans with a card from outside India, on Whop’s own page. We pass it the plan and price only; you give Whop your email and card there.</li>
        <li><strong>Zoom.</strong> Meetings, if you connect it.</li>
      </ul>
      <p>These providers may store or process data outside India. We don’t sell personal data or share it for anyone’s marketing.</p>

      <h2>Cookies and local storage</h2>
      <ul>
        <li><strong>Sign-in cookies</strong> keep you signed in.</li>
        <li><strong>A device cookie</strong> (<code>ql_device</code>, httpOnly) remembers a client’s approved browser for their portal.</li>
        <li><strong>A referral cookie</strong> (<code>ql_ref</code>, httpOnly, 30 days) is set only when you open a Quicklee partner’s link (<code>/go/…</code>). It holds the partner’s link name, so they can earn a share if your workspace later buys a plan. The partner never sees your name or email, only the plan and the amount.</li>
        <li><strong>A partner cookie</strong> (<code>ql_partner</code>, httpOnly) remembers a Quicklee partner’s approved browser for their partner page.</li>
        <li><strong>Local storage</strong> remembers preferences such as light or dark theme and which tips you’ve seen, and keeps some sections of the workspace in your browser while they move to the database.</li>
      </ul>
      <p>We don’t use advertising or tracking cookies, so there’s no cookie banner.</p>

      <h2>Quicklee partners (affiliates)</h2>
      <p>If you join our partner program, we keep your name, an optional email, the visits and sign-ups your link brought, your earnings, and the payout details you give us (a UPI ID or bank account name, number and IFSC) to send your money. Only Quicklee’s founders see your payout details, and only to pay you. We keep payout records as long as tax and accounting law requires.</p>

      <h2>Who can see what</h2>
      <p>
        Everything in your workspace is locked to your studio in the database. Teammates see only the sections their role allows.
        Your clients see only what you share in their portal, and only from devices you’ve approved.
      </p>
      <p>
        To run the service, Quicklee can see for each workspace the studio’s name, the owner’s name and email, how many clients,
        projects and invoices it has, the money totals it records and the support requests sent to us. That view does not include
        your client names, documents or messages.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep your data while your account is open. Portal device requests expire after 15 minutes, and approved devices after
        90 days without a visit. Removed files are deleted from storage. When you close your account we delete your workspace,
        apart from anything the law requires us to keep, such as billing records.
      </p>

      <h2>Your choices</h2>
      <p>
        You can see, correct, export or delete your data, withdraw consent, or ask us questions about it. Contact us from{" "}
        <strong>Settings → Support</strong> in the app. If your clients ask about data you hold about them, we’ll help you answer.
        If you’re unhappy with our answer, you can complain to the data protection authority where you live.
      </p>

      <h2>Children</h2>
      <p>Quicklee is for businesses and isn’t meant for anyone under 18.</p>

      <h2>Changes</h2>
      <p>
        If we change this policy in a way that matters, we’ll tell you in the app before it applies. See also our{" "}
        <Link href="/terms">terms of service</Link>.
      </p>
    </LegalPage>
  );
}
