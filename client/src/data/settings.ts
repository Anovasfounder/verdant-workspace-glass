// Settings sheet: connections (apps the workspace talks to), automations built on them,
// the Quicklee subscription, and support. Sample data; the shapes become tables later.

import type { PlanPayment } from "./billing";
import type { Cycle } from "./pricing";

export type IntegrationId =
  | "google-calendar" | "google-meet" | "zoom" | "outlook"
  | "whatsapp" | "gmail" | "slack"
  | "razorpay" | "stripe"
  | "google-drive" | "notion" | "figma";

export type IntegrationGroup = "meetings" | "messaging" | "payments" | "files";
export const integrationGroups: { id: IntegrationGroup; label: string; hint: string }[] = [
  { id: "meetings", label: "Meetings & calendar", hint: "Book client calls and send invites" },
  { id: "messaging", label: "Messaging", hint: "Reminders and updates reach clients" },
  { id: "payments", label: "Payments", hint: "Collect and match payments" },
  { id: "files", label: "Files & work", hint: "Bring in briefs, designs and docs" },
];

export interface Integration { id: IntegrationId; name: string; group: IntegrationGroup; hint: string; /** Monogram on the tile. */ mark: string }

export const integrations: Integration[] = [
  { id: "google-calendar", name: "Google Calendar", group: "meetings", mark: "GC", hint: "Meetings land in your calendar; busy times are skipped" },
  { id: "google-meet", name: "Google Meet", group: "meetings", mark: "GM", hint: "Adds a video link to every invite" },
  { id: "zoom", name: "Zoom", group: "meetings", mark: "Zm", hint: "Creates a Zoom room for the meeting" },
  { id: "outlook", name: "Outlook Calendar", group: "meetings", mark: "Ol", hint: "For clients on Microsoft 365" },
  { id: "whatsapp", name: "WhatsApp Business", group: "messaging", mark: "WA", hint: "Reminders and receipts on WhatsApp" },
  { id: "gmail", name: "Gmail", group: "messaging", mark: "Gm", hint: "Send invites and documents from your address" },
  { id: "slack", name: "Slack", group: "messaging", mark: "Sl", hint: "Team alerts for leads and payments" },
  { id: "razorpay", name: "Razorpay", group: "payments", mark: "Rz", hint: "Payment links; invoices mark themselves paid" },
  { id: "stripe", name: "Stripe", group: "payments", mark: "St", hint: "Cards from clients outside India" },
  { id: "google-drive", name: "Google Drive", group: "files", mark: "GD", hint: "Attach files to projects and documents" },
  { id: "notion", name: "Notion", group: "files", mark: "No", hint: "Import briefs and meeting notes" },
  { id: "figma", name: "Figma", group: "files", mark: "Fi", hint: "Share design links in deliveries" },
];
export const integrationName = Object.fromEntries(integrations.map((i) => [i.id, i.name])) as Record<IntegrationId, string>;

/** What a connection holds: when, and which account it signed in as. */
export interface Connection { at: string; account: string }
export const seedConnections: Partial<Record<IntegrationId, Connection>> = {
  "google-calendar": { at: "2026-11-12", account: "arjun@arjunstudio.in" },
  "google-meet": { at: "2026-11-12", account: "arjun@arjunstudio.in" },
  gmail: { at: "2026-11-12", account: "arjun@arjunstudio.in" },
};

export type AutomationId = "meeting-scheduler" | "meeting-reminders" | "meeting-notes" | "invoice-nudges" | "lead-followup" | "payment-match";
export interface Automation { id: AutomationId; name: string; hint: string; needs: IntegrationId; soon?: boolean }
export const automations: Automation[] = [
  { id: "meeting-scheduler", name: "Meeting scheduler", hint: "Book client meetings from the quick dock; invites go out with a calendar entry", needs: "google-calendar" },
  { id: "meeting-reminders", name: "Meeting reminders", hint: "WhatsApp the client 30 minutes before every meeting", needs: "whatsapp" },
  { id: "meeting-notes", name: "Notes after meetings", hint: "Email the client your notes and next steps when a meeting ends", needs: "gmail" },
  { id: "invoice-nudges", name: "Late invoice nudges", hint: "A polite reminder 1, 3 and 7 days after the due date", needs: "whatsapp" },
  { id: "lead-followup", name: "Lead follow-ups", hint: "Follow up leads who go quiet for 3 days", needs: "gmail" },
  { id: "payment-match", name: "Match payments", hint: "Mark invoices paid as soon as Razorpay settles", needs: "razorpay" },
];
export const seedAutomations: Partial<Record<AutomationId, boolean>> = { "meeting-scheduler": true, "meeting-notes": true };

/** An automation runs only when it is switched on and its app is connected. */
export const automationLive = (a: Automation, on: Partial<Record<AutomationId, boolean>>, conns: Partial<Record<IntegrationId, Connection>>) =>
  !!on[a.id] && !!conns[a.needs];

/* ---------- Subscription ---------- */

/** The plan shown in /demo. Real workspaces read theirs from the database (app/actions/billing.ts). */
export interface Subscription { plan: string; cycle: Cycle; renews: string }
export const seedSubscription: Subscription = { plan: "pro", cycle: "monthly", renews: "2027-01-06" };

/** Sample payments, /demo only. */
export const demoPayments: PlanPayment[] = ["2026-12-06", "2026-11-06", "2026-10-06"].map((at, i) => ({ id: `QL-2026-0${12 - i}`, amount: 79900, at, plan: "pro", cycle: "monthly" }));

/* ---------- Support ---------- */

export const supportTopics = ["Billing", "Connections", "Something broke", "Feature idea", "Other"] as const;
export type SupportTopic = (typeof supportTopics)[number];
export interface Ticket { id: string; topic: SupportTopic; text: string; at: string; status: "open" | "answered" | "closed" }
export const seedTickets: Ticket[] = [
  { id: "T-1042", topic: "Connections", text: "WhatsApp reminders show the wrong business name.", at: "2026-11-28", status: "answered" },
  { id: "T-1017", topic: "Billing", text: "Need GSTIN on my October invoice.", at: "2026-10-09", status: "closed" },
];

export const faqs = [
  { q: "How do I renew or change my plan?", a: "Settings → Plan & billing → pick a plan. Nothing is charged by itself: you can renew from 10 days before it ends. Upgrades start as soon as you pay. You can move to a smaller plan when the period you've paid for ends; nothing is deleted." },
  { q: "What happens when I disconnect an app?", a: "Automations that use it pause straight away. Meetings already booked keep their links, and you can reconnect any time." },
  { q: "Can my clients see my connections?", a: "No. Clients only see what you share in their portal: projects, documents, payments and messages." },
  { q: "Is my data safe?", a: "Your workspace is private to you and your team. Connections use each app's own sign-in, so we never see your passwords." },
];
