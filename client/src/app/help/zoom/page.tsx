import Link from "next/link";
import { LegalPage } from "@/components/landing/Legal";

export const metadata = {
  title: "Zoom for Quicklee · Help",
  description: "How to add the Zoom app to Quicklee, book Zoom meetings with clients, and remove it.",
};

/*
 * The documentation page Zoom's Marketplace review asks for (add, use, remove). Keep it in step
 * with Settings → Connections and the scopes in CLAUDE.md → Meetings.
 */
export default function Page() {
  return (
    <LegalPage
      title="Zoom for Quicklee"
      updated="28 December 2026"
      intro="Connect your Zoom account and Quicklee makes the Zoom meeting for you whenever you book a call with a client."
    >
      <h2>What it does</h2>
      <p>
        Quicklee is a workspace for freelancers and small studios: clients, projects, documents, payments and meetings in one
        place. With Zoom connected, booking a meeting in Quicklee creates a real Zoom meeting on your account, saves the join link
        on the meeting and shows it to your client in their portal. Cancelling the meeting in Quicklee deletes it from Zoom.
      </p>

      <h2>What you need</h2>
      <ul>
        <li>A Quicklee account (<Link href="/signup">sign up free</Link>).</li>
        <li>A Zoom account (a free Zoom account works).</li>
      </ul>

      <h2>Add the app</h2>
      <ol>
        <li>Sign in to Quicklee at <Link href="/login">www.quicklee.pro</Link>.</li>
        <li>Open your profile menu (top right) → <strong>Settings</strong> → <strong>Connections</strong>.</li>
        <li>Next to <strong>Zoom</strong>, tap <strong>Connect</strong>.</li>
        <li>Sign in to Zoom if asked, check what Quicklee may do and tap <strong>Allow</strong>.</li>
        <li>You come back to Connections, where Zoom now shows the email of the Zoom account you connected.</li>
      </ol>

      <h2>Use it</h2>
      <ol>
        <li>Open <strong>Meetings</strong> from the quick dock and choose <strong>Schedule a meeting</strong>.</li>
        <li>Pick the client, the date, time and length, and choose <strong>Zoom</strong> as the place.</li>
        <li>Tap <strong>Book meeting</strong>. Quicklee creates the Zoom meeting on your account and saves its join link.</li>
        <li>Your client sees the meeting with a <strong>Join</strong> button in their portal. If Google Calendar is connected too, they also get a calendar invite.</li>
        <li>To call it off, tap <strong>Cancel</strong> on the meeting in Meetings: the Zoom meeting is deleted as well.</li>
      </ol>

      <h2>What Quicklee can see and do in Zoom</h2>
      <ul>
        <li><strong>Read your Zoom profile</strong> (user:read:user): only your email, to show which account is connected, and your Zoom user id, to know when you remove the app.</li>
        <li><strong>Create meetings</strong> (meeting:write:meeting): only when you book one in Quicklee.</li>
        <li><strong>Delete meetings</strong> (meeting:delete:meeting): only the meetings Quicklee made, when you cancel them in Quicklee.</li>
      </ul>
      <p>
        Quicklee never joins, records or reads your meetings, contacts or chats. Zoom&apos;s access tokens are encrypted before they
        are stored and are only used to create and cancel the meetings you book. More in our <Link href="/privacy">privacy policy</Link>.
      </p>

      <h2>Remove the app</h2>
      <p>You can remove it from either side; both stop Quicklee using your Zoom account at once.</p>
      <ul>
        <li><strong>In Quicklee:</strong> Settings → Connections → Zoom → <strong>Manage</strong> → <strong>Disconnect</strong>. Quicklee revokes its access with Zoom and deletes the stored tokens.</li>
        <li><strong>In Zoom:</strong> sign in at marketplace.zoom.us → <strong>Manage</strong> → <strong>Added Apps</strong> → Quicklee → <strong>Remove</strong>. Zoom tells Quicklee, which deletes the stored tokens.</li>
      </ul>
      <p>
        Meetings already booked stay on your Zoom account and in Quicklee; new ones can&apos;t be made on Zoom until you connect it
        again.
      </p>

      <h2>Help</h2>
      <p>
        Write to <a href="mailto:support@quicklee.pro">support@quicklee.pro</a> or use <strong>Settings → Support</strong> in the
        app. We answer within two working days.
      </p>
    </LegalPage>
  );
}
