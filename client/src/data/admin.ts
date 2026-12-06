/*
 * Founder console (/admin): Quicklee's own numbers as a SaaS business.
 * Sample data, shaped like the tables the backend will provide later (subscriptions,
 * charges, workspaces, feature requests, support tickets, incidents). Pure helpers at the
 * bottom are tested in src/test/admin.test.ts.
 */

/* ---------- Money formatting (Indian system: lakh, crore) ---------- */

/** ₹1,42,30,000 → "₹1.42 Cr", ₹6,94,500 → "₹6.95 L", ₹58,400 → "₹58.4K". */
export function inrShort(n: number, digits = 2): string {
  const sign = n < 0 ? "−" : "";
  const a = Math.abs(n);
  const trim = (v: number, d: number) => v.toFixed(d).replace(/\.?0+$/, "");
  if (a >= 1e7) return `${sign}₹${trim(a / 1e7, digits)} Cr`;
  if (a >= 1e5) return `${sign}₹${trim(a / 1e5, digits)} L`;
  if (a >= 1e3) return `${sign}₹${trim(a / 1e3, 1)}K`;
  return `${sign}₹${Math.round(a)}`;
}
/** Full rupees with Indian grouping: 694500 → "₹6,94,500". */
export const inrFull = (n: number) => `${n < 0 ? "−" : ""}₹${Math.round(Math.abs(n)).toLocaleString("en-IN")}`;
export const pct = (n: number, d = 1) => `${(n * 100).toFixed(d).replace(/\.0$/, "")}%`;

/* ---------- Plans and revenue ---------- */

export type PlanId = "solo" | "studio" | "agency";
export const plans: Record<PlanId, { label: string; price: number; blurb: string }> = {
  solo: { label: "Solo", price: 499, blurb: "One freelancer" },
  studio: { label: "Studio", price: 1499, blurb: "Up to 3 seats" },
  agency: { label: "Agency", price: 3999, blurb: "Teams, roles, portal" },
};

export const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** Monthly recurring revenue at the end of each month of 2026 (₹). */
export const mrrSeries = [182000, 214500, 251000, 289400, 336800, 371200, 418900, 462300, 517800, 569400, 628700, 694500];

/** Where this month's MRR change came from. */
export const movement = { start: 628700, newBiz: 58400, expansion: 21300, contraction: 6200, churned: 7700 };

/** Paying workspaces and MRR per plan right now (sums to the last mrrSeries point). */
export const planMix: { id: PlanId; workspaces: number; mrr: number }[] = [
  { id: "solo", workspaces: 341, mrr: 170200 },
  { id: "studio", workspaces: 198, mrr: 296800 },
  { id: "agency", workspaces: 73, mrr: 227500 },
];

export const accounts = { paying: 612, trials: 186, free: 2940, churnedThisMonth: 13, payingLastMonth: 571 };

/** The ARR goal on the Pulse page. */
export const arrGoal = 1e7;

/** Monthly costs (₹) for margin, burn and runway. */
export const costs = [
  { id: "team", label: "Team & contractors", amount: 520000 },
  { id: "infra", label: "Hosting & database", amount: 48600 },
  { id: "ai", label: "AI (Lee)", amount: 36200 },
  { id: "fees", label: "Gateway fees", amount: 16700 },
  { id: "email", label: "Email & WhatsApp", amount: 9800 },
  { id: "tools", label: "Tools & software", amount: 22400 },
  { id: "marketing", label: "Marketing", amount: 85000 },
];
/** Costs that scale with customers (for gross margin). */
export const cogsIds = ["infra", "ai", "fees", "email"];
export const cashInBank = 4860000;

/* ---------- North star: freelancer invoices paid through Quicklee ---------- */

/** Value of client invoices paid through Quicklee per week (last 12 weeks, ₹). */
export const gmvWeekly = [6.1e6, 6.6e6, 7.0e6, 7.4e6, 8.2e6, 8.0e6, 9.1e6, 9.8e6, 10.6e6, 11.9e6, 12.8e6, 14.23e6];
export const invoicesPaidWeekly = [1620, 1755, 1840, 1990, 2180, 2120, 2410, 2600, 2830, 3150, 3420, 3812];

/* ---------- Growth ---------- */

export const funnel = [
  { id: "visits", label: "Site visits", value: 48200 },
  { id: "signups", label: "Sign-ups", value: 2410 },
  { id: "activated", label: "Sent a first invoice", value: 1180 },
  { id: "trial", label: "Started a trial", value: 640 },
  { id: "paid", label: "Became paying", value: 162 },
];

/** Share of each sign-up month still paying N months later (N = 0…5). */
export const cohorts: { month: string; size: number; kept: number[] }[] = [
  { month: "Jun", size: 118, kept: [1, 0.86, 0.79, 0.75, 0.72, 0.7] },
  { month: "Jul", size: 131, kept: [1, 0.88, 0.81, 0.77, 0.74] },
  { month: "Aug", size: 140, kept: [1, 0.87, 0.82, 0.79] },
  { month: "Sep", size: 152, kept: [1, 0.9, 0.84] },
  { month: "Oct", size: 149, kept: [1, 0.91] },
  { month: "Nov", size: 162, kept: [1] },
];

export const sources = [
  { id: "referral", short: "Referrals", label: "Freelancer referrals", signups: 812, paying: 71 },
  { id: "organic", short: "Search", label: "Search", signups: 604, paying: 38 },
  { id: "instagram", short: "Instagram", label: "Instagram", signups: 455, paying: 22 },
  { id: "youtube", short: "YouTube", label: "YouTube", signups: 291, paying: 18 },
  { id: "portal", short: "Portal footer", label: "Client portal footer", signups: 248, paying: 13 },
];

export const cities = [
  { city: "Bengaluru", workspaces: 148 },
  { city: "Mumbai", workspaces: 121 },
  { city: "Delhi NCR", workspaces: 97 },
  { city: "Pune", workspaces: 64 },
  { city: "Hyderabad", workspaces: 58 },
  { city: "Chennai", workspaces: 41 },
  { city: "Other", workspaces: 83 },
];

/* ---------- Payments (subscription charges) ---------- */

export type PayMethod = "UPI Autopay" | "Card" | "Netbanking" | "UPI";
export type ChargeStatus = "paid" | "failed" | "refunded" | "pending";
export interface Charge { id: string; workspace: string; plan: PlanId; amount: number; method: PayMethod; status: ChargeStatus; at: string; day: "today" | "yesterday" | "earlier"; annual?: boolean }

export const charges: Charge[] = [
  { id: "ch_9x2", workspace: "Pixel & Paper", plan: "agency", amount: 3999, method: "UPI Autopay", status: "paid", at: "10:42", day: "today" },
  { id: "ch_9x1", workspace: "Neha Writes", plan: "solo", amount: 499, method: "UPI Autopay", status: "paid", at: "10:18", day: "today" },
  { id: "ch_9x0", workspace: "Kiln Studio", plan: "studio", amount: 14990, method: "Card", status: "paid", at: "09:55", day: "today", annual: true },
  { id: "ch_9w9", workspace: "Rao Motion", plan: "studio", amount: 1499, method: "Card", status: "failed", at: "09:30", day: "today" },
  { id: "ch_9w8", workspace: "Brewlab Creative", plan: "agency", amount: 3999, method: "Netbanking", status: "paid", at: "09:02", day: "today" },
  { id: "ch_9w7", workspace: "Ishaan Codes", plan: "solo", amount: 499, method: "UPI", status: "pending", at: "08:47", day: "today" },
  { id: "ch_9w6", workspace: "Studio Saffron", plan: "studio", amount: 1499, method: "UPI Autopay", status: "paid", at: "08:10", day: "today" },
  { id: "ch_9w5", workspace: "Meera Illustrates", plan: "solo", amount: 499, method: "Card", status: "refunded", at: "19:22", day: "yesterday" },
  { id: "ch_9w4", workspace: "Northwind Digital", plan: "agency", amount: 39990, method: "Netbanking", status: "paid", at: "17:05", day: "yesterday", annual: true },
  { id: "ch_9w3", workspace: "Tanvi Builds", plan: "solo", amount: 499, method: "Card", status: "failed", at: "14:40", day: "yesterday" },
  { id: "ch_9w2", workspace: "Lotus Labs", plan: "studio", amount: 1499, method: "UPI Autopay", status: "paid", at: "11:31", day: "yesterday" },
  { id: "ch_9w1", workspace: "Arjun Studio", plan: "studio", amount: 1499, method: "UPI Autopay", status: "paid", at: "09:12", day: "yesterday" },
];

/** Money collected per day this month (₹, 1st → today). */
export const dailyCollected = [21400, 18900, 24600, 31200, 19800, 16400];

/** Failed renewals being retried (dunning). */
export interface Dunning { id: string; workspace: string; plan: PlanId; amount: number; reason: string; attempts: number; nextRetry: string; daysLeft: number }
export const dunning: Dunning[] = [
  { id: "dn1", workspace: "Rao Motion", plan: "studio", amount: 1499, reason: "Card declined by bank", attempts: 1, nextRetry: "Tomorrow, 9:30", daysLeft: 6 },
  { id: "dn2", workspace: "Tanvi Builds", plan: "solo", amount: 499, reason: "Insufficient funds", attempts: 2, nextRetry: "Today, 18:00", daysLeft: 4 },
  { id: "dn3", workspace: "Fable Films", plan: "agency", amount: 3999, reason: "UPI mandate revoked", attempts: 3, nextRetry: "Manual only", daysLeft: 1 },
  { id: "dn4", workspace: "Bloom Social", plan: "studio", amount: 1499, reason: "Card expired", attempts: 1, nextRetry: "Dec 8, 10:00", daysLeft: 6 },
];

/** Gateway settlements to the bank (T+2). */
export const settlements = [
  { id: "st1", date: "Dec 6", gross: 48200, fees: 964, status: "scheduled" as const },
  { id: "st2", date: "Dec 5", gross: 61900, fees: 1238, status: "processing" as const },
  { id: "st3", date: "Dec 4", gross: 39400, fees: 788, status: "settled" as const },
  { id: "st4", date: "Dec 3", gross: 52700, fees: 1054, status: "settled" as const },
];

/* ---------- Workspaces (customers) ---------- */

export interface Workspace {
  id: string; name: string; owner: string; email: string; kind: "freelancer" | "agency"; plan: PlanId | "trial" | "free";
  mrr: number; seats: number; city: string; joined: string; lastActive: string;
  /** Last 30 days: days with activity, invoices sent, client portal logins. */
  activeDays: number; invoices: number; portalLogins: number; gmv: number; tickets: number;
}

export const workspaces: Workspace[] = [
  { id: "w1", name: "Northwind Digital", owner: "Kabir Shah", email: "kabir@northwind.in", kind: "agency", plan: "agency", mrr: 3333, seats: 9, city: "Mumbai", joined: "Feb 2026", lastActive: "2m ago", activeDays: 29, invoices: 64, portalLogins: 212, gmv: 1840000, tickets: 1 },
  { id: "w2", name: "Pixel & Paper", owner: "Riya Menon", email: "riya@pixelpaper.co", kind: "agency", plan: "agency", mrr: 3999, seats: 6, city: "Bengaluru", joined: "Mar 2026", lastActive: "8m ago", activeDays: 27, invoices: 41, portalLogins: 140, gmv: 1120000, tickets: 0 },
  { id: "w3", name: "Kiln Studio", owner: "Dev Arora", email: "dev@kiln.studio", kind: "agency", plan: "studio", mrr: 1249, seats: 3, city: "Delhi NCR", joined: "Apr 2026", lastActive: "1h ago", activeDays: 22, invoices: 18, portalLogins: 51, gmv: 412000, tickets: 2 },
  { id: "w4", name: "Arjun Studio", owner: "Arjun Mehta", email: "arjun@arjunstudio.in", kind: "freelancer", plan: "studio", mrr: 1499, seats: 2, city: "Pune", joined: "Jan 2026", lastActive: "Just now", activeDays: 30, invoices: 22, portalLogins: 64, gmv: 538000, tickets: 0 },
  { id: "w5", name: "Rao Motion", owner: "Vikram Rao", email: "vikram@raomotion.in", kind: "freelancer", plan: "studio", mrr: 1499, seats: 1, city: "Hyderabad", joined: "May 2026", lastActive: "6d ago", activeDays: 7, invoices: 3, portalLogins: 4, gmv: 62000, tickets: 3 },
  { id: "w6", name: "Neha Writes", owner: "Neha Kulkarni", email: "neha@nehawrites.com", kind: "freelancer", plan: "solo", mrr: 499, seats: 1, city: "Pune", joined: "Jun 2026", lastActive: "3h ago", activeDays: 19, invoices: 9, portalLogins: 22, gmv: 146000, tickets: 0 },
  { id: "w7", name: "Fable Films", owner: "Sara Thomas", email: "sara@fablefilms.in", kind: "agency", plan: "agency", mrr: 3999, seats: 5, city: "Chennai", joined: "Mar 2026", lastActive: "12d ago", activeDays: 3, invoices: 1, portalLogins: 2, gmv: 18000, tickets: 4 },
  { id: "w8", name: "Studio Saffron", owner: "Anaya Iyer", email: "anaya@saffron.design", kind: "agency", plan: "studio", mrr: 1499, seats: 3, city: "Bengaluru", joined: "Jul 2026", lastActive: "20m ago", activeDays: 24, invoices: 15, portalLogins: 48, gmv: 298000, tickets: 1 },
  { id: "w9", name: "Ishaan Codes", owner: "Ishaan Gupta", email: "ishaan@ishaancodes.dev", kind: "freelancer", plan: "trial", mrr: 0, seats: 1, city: "Delhi NCR", joined: "Nov 2026", lastActive: "1d ago", activeDays: 9, invoices: 4, portalLogins: 6, gmv: 84000, tickets: 1 },
  { id: "w10", name: "Bloom Social", owner: "Priya Nair", email: "priya@bloomsocial.in", kind: "agency", plan: "studio", mrr: 1499, seats: 3, city: "Mumbai", joined: "Aug 2026", lastActive: "4d ago", activeDays: 11, invoices: 6, portalLogins: 12, gmv: 96000, tickets: 2 },
  { id: "w11", name: "Lotus Labs", owner: "Harsh Vora", email: "harsh@lotuslabs.in", kind: "agency", plan: "studio", mrr: 1499, seats: 2, city: "Bengaluru", joined: "Sep 2026", lastActive: "35m ago", activeDays: 21, invoices: 12, portalLogins: 30, gmv: 221000, tickets: 0 },
  { id: "w12", name: "Tanvi Builds", owner: "Tanvi Joshi", email: "tanvi@tanvibuilds.com", kind: "freelancer", plan: "solo", mrr: 499, seats: 1, city: "Other", joined: "Oct 2026", lastActive: "9d ago", activeDays: 4, invoices: 1, portalLogins: 1, gmv: 12000, tickets: 1 },
];

/* ---------- Requests (feature requests + account requests) ---------- */

export type FeatureStatus = "review" | "planned" | "building" | "shipped";
export interface FeatureRequest { id: string; title: string; detail: string; votes: number; voters: string[]; status: FeatureStatus; tag: string }
export const featureRequests: FeatureRequest[] = [
  { id: "fr1", title: "Recurring retainers with auto-invoices", detail: "Monthly retainer clients should be invoiced and reminded on their own.", votes: 142, voters: ["w1", "w2", "w3", "w8", "w11"], status: "building", tag: "Money" },
  { id: "fr2", title: "Multi-currency invoices (USD, EUR, GBP)", detail: "Export clients pay in their currency; show INR equivalent and FIRA.", votes: 118, voters: ["w1", "w2", "w4", "w7"], status: "planned", tag: "Money" },
  { id: "fr3", title: "WhatsApp reminders from my own number", detail: "Clients reply faster to the studio's number than to a bot.", votes: 96, voters: ["w4", "w6", "w9", "w12"], status: "review", tag: "Clients" },
  { id: "fr4", title: "Time tracking per project", detail: "Log hours and turn them into an invoice.", votes: 88, voters: ["w5", "w6", "w9", "w12", "w10"], status: "review", tag: "Projects" },
  { id: "fr5", title: "Tally / Zoho Books export", detail: "My CA wants every invoice in Tally at quarter end.", votes: 74, voters: ["w1", "w3", "w8"], status: "planned", tag: "Money" },
  { id: "fr6", title: "Client portal in Hindi", detail: "Some clients prefer Hindi for approvals and payments.", votes: 41, voters: ["w6", "w12"], status: "review", tag: "Portal" },
  { id: "fr7", title: "Dark mode", detail: "Late nights deserve it.", votes: 67, voters: ["w4", "w11"], status: "shipped", tag: "App" },
];

export type AccountRequestKind = "refund" | "downgrade" | "gst" | "export" | "delete" | "seats";
export interface AccountRequest { id: string; kind: AccountRequestKind; workspace: string; amount?: number; note: string; at: string }
export const accountRequests: AccountRequest[] = [
  { id: "ar1", kind: "refund", workspace: "Meera Illustrates", amount: 499, note: "Charged after cancelling on the last day of the trial.", at: "2h ago" },
  { id: "ar2", kind: "gst", workspace: "Northwind Digital", note: "Add GSTIN 27AAKCN4421M1Z3 to the last three invoices.", at: "5h ago" },
  { id: "ar3", kind: "seats", workspace: "Pixel & Paper", amount: 1200, note: "Add 3 seats for new hires starting Monday.", at: "Yesterday" },
  { id: "ar4", kind: "downgrade", workspace: "Bloom Social", amount: -1000, note: "Moving from Studio to Solo, team is shrinking.", at: "Yesterday" },
  { id: "ar5", kind: "export", workspace: "Fable Films", note: "Full export of clients, invoices and files.", at: "2d ago" },
];
export const requestKind: Record<AccountRequestKind, { label: string; verb: string }> = {
  refund: { label: "Refund", verb: "Refund" },
  downgrade: { label: "Downgrade", verb: "Approve" },
  gst: { label: "GST invoice fix", verb: "Reissue" },
  export: { label: "Data export", verb: "Send export" },
  delete: { label: "Delete workspace", verb: "Delete" },
  seats: { label: "Extra seats", verb: "Add seats" },
};

/* ---------- Queries (support inbox) ---------- */

export type Priority = "urgent" | "high" | "normal";
export type TicketStatus = "open" | "waiting" | "resolved";
export interface TicketMsg { from: "them" | "me"; text: string; at: string; /** Internal note: the customer never sees it. */ note?: boolean }
export interface Ticket {
  id: string; subject: string; workspace: string; person: string; channel: "Email" | "In-app" | "WhatsApp";
  priority: Priority; status: TicketStatus; topic: "Billing" | "Bug" | "How-to" | "Account";
  /** Minutes left before the first-reply target is missed (negative = missed). */
  slaMins: number; slaTotal: number; thread: TicketMsg[];
}
export const tickets: Ticket[] = [
  { id: "Q-1042", subject: "Client paid but invoice still shows due", workspace: "Kiln Studio", person: "Dev Arora", channel: "In-app", priority: "urgent", status: "open", topic: "Bug", slaMins: 18, slaTotal: 60,
    thread: [{ from: "them", text: "Acme paid INV-2231 by UPI an hour ago, money is in my bank but Quicklee still shows it as due and keeps sending reminders. Can you stop them?", at: "10:31" }] },
  { id: "Q-1041", subject: "Charged twice for December", workspace: "Rao Motion", person: "Vikram Rao", channel: "Email", priority: "high", status: "open", topic: "Billing", slaMins: -12, slaTotal: 120,
    thread: [{ from: "them", text: "My card shows two charges of ₹1,499 this morning. One failed message, one success? Please check.", at: "08:14" }] },
  { id: "Q-1040", subject: "How do I give my accountant read-only access?", workspace: "Northwind Digital", person: "Kabir Shah", channel: "In-app", priority: "normal", status: "open", topic: "How-to", slaMins: 205, slaTotal: 240,
    thread: [{ from: "them", text: "Our CA needs to see invoices and payments only. Which role should I pick?", at: "09:58" }] },
  { id: "Q-1039", subject: "Portal link not opening for my client", workspace: "Studio Saffron", person: "Anaya Iyer", channel: "WhatsApp", priority: "high", status: "waiting", topic: "Bug", slaMins: 0, slaTotal: 120,
    thread: [
      { from: "them", text: "Client says the portal link shows 'expired'.", at: "Yesterday" },
      { from: "me", text: "Thanks Anaya. Could you send me the email the client used? I'll check the invite.", at: "Yesterday" },
    ] },
  { id: "Q-1038", subject: "Want to move from Studio to Agency mid-month", workspace: "Lotus Labs", person: "Harsh Vora", channel: "Email", priority: "normal", status: "open", topic: "Account", slaMins: 150, slaTotal: 240,
    thread: [{ from: "them", text: "Will I be charged the full Agency price or only the difference for this month?", at: "07:40" }] },
  { id: "Q-1036", subject: "GST number on my Quicklee invoice", workspace: "Neha Writes", person: "Neha Kulkarni", channel: "In-app", priority: "normal", status: "resolved", topic: "Billing", slaMins: 0, slaTotal: 240,
    thread: [
      { from: "them", text: "Can my GSTIN show on your invoice?", at: "Dec 4" },
      { from: "me", text: "Done. Settings → Billing → GSTIN; past invoices are reissued.", at: "Dec 4" },
    ] },
];

export const supportStats = { firstReplyMins: 38, resolvedThisWeek: 46, csat: 0.94, openTickets: 5 };

/* ---------- System ---------- */

export const services = [
  { id: "app", label: "Web app", status: "ok" as const, uptime: 0.9998, note: "Vercel · 3 regions" },
  { id: "db", label: "Database & auth", status: "ok" as const, uptime: 0.9999, note: "Supabase · Mumbai" },
  { id: "pay", label: "Payments gateway", status: "degraded" as const, uptime: 0.9981, note: "UPI Autopay retries slow" },
  { id: "mail", label: "Email delivery", status: "ok" as const, uptime: 0.9996, note: "97.8% inbox rate" },
  { id: "wa", label: "WhatsApp reminders", status: "ok" as const, uptime: 0.9992, note: "Meta Cloud API" },
  { id: "ai", label: "Lee assistant", status: "ok" as const, uptime: 0.9994, note: "p95 2.4s" },
];
/** API p95 latency (ms), last 24 hours, hourly. */
export const latency = [182, 176, 171, 169, 166, 170, 188, 214, 246, 262, 271, 258, 249, 254, 266, 281, 274, 259, 238, 221, 206, 198, 190, 184];
export const incidents = [
  { id: "in1", title: "UPI Autopay renewals retrying slowly", status: "monitoring" as const, started: "Today 08:20", impact: "4 renewals delayed" },
  { id: "in2", title: "Reminder emails queued for 14 minutes", status: "resolved" as const, started: "Dec 3, 19:05", impact: "212 emails late" },
];
export const deploys = [
  { id: "d1", sha: "4a6aca0", msg: "Forms: one look everywhere", at: "Today 09:12", ok: true },
  { id: "d2", sha: "b19e097", msg: "Client portal moments", at: "Yesterday 22:40", ok: true },
  { id: "d3", sha: "3bd8e3b", msg: "Lee: nap after 60s idle", at: "Dec 4, 18:02", ok: false },
];
export const usage = [
  { id: "db", label: "Database", used: 3.1, cap: 8, unit: "GB" },
  { id: "storage", label: "File storage", used: 61, cap: 100, unit: "GB" },
  { id: "email", label: "Emails this month", used: 182000, cap: 250000, unit: "" },
  { id: "ai", label: "Lee tokens", used: 41, cap: 60, unit: "M" },
];

/* ---------- Live feed (Pulse) ---------- */

export type LiveKind = "signup" | "payment" | "upgrade" | "churn" | "ticket" | "invoice";
export const liveFeed: { kind: LiveKind; text: string; amount?: number }[] = [
  { kind: "payment", text: "Pixel & Paper renewed Agency", amount: 3999 },
  { kind: "invoice", text: "Arjun Studio got paid by Asha Foods", amount: 86000 },
  { kind: "signup", text: "New sign-up: Zoya Khan, Kochi" },
  { kind: "upgrade", text: "Lotus Labs: Solo → Studio", amount: 1000 },
  { kind: "ticket", text: "Kiln Studio opened Q-1042" },
  { kind: "invoice", text: "Northwind Digital got paid by Brightline", amount: 240000 },
  { kind: "signup", text: "New sign-up: Omkar Patil, Pune" },
  { kind: "churn", text: "Paperplane Co cancelled Solo", amount: -499 },
  { kind: "payment", text: "Kiln Studio paid Studio yearly", amount: 14990 },
];

/* ---------- Helpers (tested) ---------- */

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const last = <T,>(xs: T[]): T => xs[xs.length - 1]!;

/** MRR bridge: start → +new → +expansion → −contraction → −churn → end. */
export function mrrBridge(m: typeof movement) {
  const net = m.newBiz + m.expansion - m.contraction - m.churned;
  return { net, end: m.start + net, nrr: (m.start + m.expansion - m.contraction - m.churned) / m.start, revenueChurn: (m.contraction + m.churned) / m.start };
}

/** Month-over-month growth of the last month in a series. */
export const momGrowth = (s: number[]) => (s.length < 2 ? 0 : last(s) / s[s.length - 2]! - 1);

/** Average monthly growth across the series (compound). */
export const cmgr = (s: number[]) => (s.length < 2 ? 0 : Math.pow(last(s) / s[0]!, 1 / (s.length - 1)) - 1);

/** Months until ARR reaches the goal if MRR keeps compounding at `rate` (Infinity when not growing). */
export function monthsToGoal(mrr: number, goalArr: number, rate: number): number {
  const target = goalArr / 12;
  if (mrr >= target) return 0;
  if (rate <= 0) return Infinity;
  return Math.ceil(Math.log(target / mrr) / Math.log(1 + rate));
}

/** Average revenue per paying account, and lifetime value at the given monthly revenue churn. */
export function unitEconomics(mrr: number, paying: number, monthlyChurn: number, grossMargin: number) {
  const arpa = paying ? mrr / paying : 0;
  return { arpa, ltv: monthlyChurn > 0 ? (arpa * grossMargin) / monthlyChurn : Infinity };
}

/** Gross margin, net burn (positive = losing money) and runway in months. */
export function finance(mrr: number, list: { id: string; amount: number }[], cogs: string[], cash: number) {
  const total = sum(list.map((c) => c.amount));
  const cogsTotal = sum(list.filter((c) => cogs.includes(c.id)).map((c) => c.amount));
  const burn = total - mrr;
  return { total, grossMargin: mrr ? (mrr - cogsTotal) / mrr : 0, burn, runway: burn > 0 ? cash / burn : Infinity, profitable: burn <= 0 };
}

/**
 * "Default alive": at current revenue growth and flat costs, does revenue catch up with costs
 * before the cash runs out? Returns the month it breaks even (0 = already), or null if it doesn't.
 */
export function defaultAlive(mrr: number, rate: number, monthlyCosts: number, cash: number, horizon = 60): number | null {
  let r = mrr, c = cash;
  for (let m = 0; m <= horizon; m++) {
    if (r >= monthlyCosts) return m;
    c -= monthlyCosts - r;
    if (c < 0) return null;
    r *= 1 + rate;
  }
  return null;
}

/** 0–100 health from usage in the last 30 days; tickets pull it down. */
export function healthScore(w: Pick<Workspace, "activeDays" | "invoices" | "portalLogins" | "tickets">): number {
  const days = Math.min(w.activeDays / 30, 1) * 45;
  const inv = Math.min(w.invoices / 15, 1) * 30;
  const portal = Math.min(w.portalLogins / 40, 1) * 25;
  return Math.max(0, Math.round(days + inv + portal - w.tickets * 4));
}
export const healthBand = (s: number) => (s >= 70 ? "healthy" : s >= 40 ? "watch" : "risk") as "healthy" | "watch" | "risk";

/** MRR of the workspaces behind a request: what the request is "worth". */
export function requestWeight(r: Pick<FeatureRequest, "voters">, list: Pick<Workspace, "id" | "mrr">[]): number {
  return sum(r.voters.map((id) => list.find((w) => w.id === id)?.mrr ?? 0));
}

/** Conversion of each funnel step from the step before it. */
export const stepRates = (f: { value: number }[]) => f.map((s, i) => (i === 0 ? 1 : s.value / f[i - 1]!.value));

/** Logo churn this month. */
export const logoChurn = (a: typeof accounts) => a.churnedThisMonth / a.payingLastMonth;
