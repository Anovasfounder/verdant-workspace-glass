// Settings sheet: connections (apps the workspace talks to), automations built on them,
// the Quicklee subscription, and support. Sample data; the shapes become tables later.

import type { PlanPayment } from "./billing";
import type { Cycle } from "./pricing";

// Only apps that really connect are listed. Google (one sign-in covers Calendar and Meet) and
// Zoom use OAuth (src/server/oauth.ts); /demo keeps local stand-ins. "google-meet" stays an id
// because meetings ask for it, but it shares the Google tile.
export type IntegrationId = "google-calendar" | "google-meet" | "zoom";

export interface Integration { id: IntegrationId; name: string; hint: string; /** Monogram on the tile. */ mark: string }

export const integrations: Integration[] = [
  { id: "google-calendar", name: "Google Calendar & Meet", mark: "G", hint: "Meetings go on your calendar with a Meet link, and the client gets the invite" },
  { id: "zoom", name: "Zoom", mark: "Zm", hint: "Creates a Zoom room for meetings you book as Zoom" },
];
export const integrationName: Record<IntegrationId, string> = {
  "google-calendar": "Google Calendar",
  "google-meet": "Google Meet",
  zoom: "Zoom",
};

/** Apps and automations taken out of Settings (stand-ins that never connected). Saved records may
 *  still hold these keys, so the server keeps accepting them; nothing reads them. */
export const retiredIntegrationIds = ["outlook", "whatsapp", "gmail", "slack", "razorpay", "stripe", "google-drive", "notion", "figma"] as const;
export const retiredAutomationIds = ["meeting-reminders", "meeting-notes", "invoice-nudges", "lead-followup", "payment-match"] as const;

/** What a connection holds: when, and which account it signed in as. */
export interface Connection { at: string; account: string }
export const seedConnections: Partial<Record<IntegrationId, Connection>> = {
  "google-calendar": { at: "2026-11-12", account: "arjun@arjunstudio.in" },
  "google-meet": { at: "2026-11-12", account: "arjun@arjunstudio.in" },
};

export type AutomationId = "meeting-scheduler";
export interface Automation { id: AutomationId; name: string; hint: string; needs: IntegrationId; /** On until switched off. */ defaultOn?: boolean }
export const automations: Automation[] = [
  { id: "meeting-scheduler", name: "Every meeting on your calendar", hint: "Zoom, phone and in-person meetings also go on Google Calendar, with an invite to the client. Meet meetings always do.", needs: "google-calendar", defaultOn: true },
];
export const seedAutomations: Partial<Record<AutomationId, boolean>> = { "meeting-scheduler": true };

export const automationOn = (a: Automation, on: Partial<Record<AutomationId, boolean>>) => on[a.id] ?? !!a.defaultOn;

/** An automation runs only when it is switched on and its app is connected. */
export const automationLive = (a: Automation, on: Partial<Record<AutomationId, boolean>>, conns: Partial<Record<IntegrationId, Connection>>) =>
  automationOn(a, on) && !!conns[a.needs];

/* ---------- Subscription ---------- */

/** The plan shown in /demo. Real workspaces read theirs from the database (app/actions/billing.ts). */
export interface Subscription { plan: string; cycle: Cycle; renews: string }
export const seedSubscription: Subscription = { plan: "pro", cycle: "monthly", renews: "2027-01-06" };

/** Sample payments, /demo only. */
export const demoPayments: PlanPayment[] = ["2026-12-06", "2026-11-06", "2026-10-06"].map((at, i) => ({ id: `QL-2026-0${12 - i}`, amount: 79900, at, plan: "pro", cycle: "monthly" }));

/* ---------- Support ---------- */

import type { SupportTopic, SupportAttachment } from "./support";
export { supportTopics, type SupportTopic } from "./support";
export interface Ticket { id: string; issue?: string; attachment?: SupportAttachment; topic: SupportTopic; text: string; at: string; status: "open" | "answered" | "closed" }
export const seedTickets: Ticket[] = [
  { id: "T-1042", topic: "Connections", text: "Zoom link missing from a calendar invite.", at: "2026-11-28", status: "answered" },
  { id: "T-1017", topic: "Billing", text: "Need GSTIN on my October invoice.", at: "2026-10-09", status: "closed" },
];

export const faqs = [
  { q: "How do I renew or change my plan?", a: "Settings → Plan & billing → pick a plan. Nothing is charged by itself: you can renew from 10 days before it ends. Upgrades start as soon as you pay. You can move to a smaller plan when the period you've paid for ends; nothing is deleted." },
  { q: "What happens when I disconnect an app?", a: "New meetings stop getting its links straight away. Meetings already booked keep theirs, and you can reconnect any time." },
  { q: "Can my clients see my connections?", a: "No. Clients only see what you share in their portal: projects, documents, payments and messages." },
  { q: "Is my data safe?", a: "Your workspace is private to you and your team. Connections use each app's own sign-in, so we never see your passwords." },
];
