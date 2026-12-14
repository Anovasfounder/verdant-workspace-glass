/*
 * Founder console (/admin): the shapes app.founder_overview() and app.founder_tickets()
 * return (drizzle/0022_founder.sql), and the pure maths on them, tested in
 * src/test/admin.test.ts. Quicklee doesn't charge yet, so there is no revenue here.
 */
import type { SupportTopic } from "./settings";

export interface Workspace {
  id: string; studio: string; owner: string; email: string; seats: number; joined: string;
  lastActive: string | null;
  /** Days opened in the last 30. */
  activeDays: number;
  clients: number; projects: number;
  /** Invoices sent in the last 30 days, and ever. */
  invoices: number; invoicesAll: number; paymentsAll: number;
  /** Money recorded as received from their clients, last 30 days. */
  gmv: number;
  /** Client browsers that opened a portal in the last 30 days. */
  portalDevices: number;
  /** Support requests not yet resolved. */
  tickets: number;
}
export interface Week { start: string; signups: number; paid: number; value: number }
export interface Event { kind: "signup" | "payment" | "ticket"; studio: string; amount: number | null; at: string }
export interface Overview {
  /** First day activity was counted; null until someone opens the app after the update. */
  measuredSince: string | null;
  workspaces: Workspace[]; weeks: Week[]; recent: Event[];
  waitlist: { total: number; week: number };
}

export type TicketStatus = "open" | "waiting" | "resolved";
export type FeatureStage = "review" | "planned" | "building" | "shipped";
export interface SupportMessage { founder: boolean; note?: boolean; body: string; at: string }
export interface Ticket {
  workspace: string; audience: string; id: string; studio: string; person: string; email: string;
  topic: SupportTopic; text: string; created: string; status: TicketStatus; stage: FeatureStage; messages: SupportMessage[];
}

/* ---------- Money and numbers (Indian system: lakh, crore) ---------- */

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
export const inrFull = (n: number) => `${n < 0 ? "−" : ""}₹${Math.round(Math.abs(n)).toLocaleString("en-IN")}`;
export const pct = (n: number, d = 1) => `${(n * 100).toFixed(d).replace(/\.0$/, "")}%`;
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** "just now", "5m ago", "3h ago", "12d ago". */
export function ago(at: string | null, now = Date.now()): string {
  if (!at) return "never";
  const mins = Math.floor((now - Date.parse(at)) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
  return `${Math.floor(mins / 1440)}d ago`;
}

/* ---------- Customers ---------- */

export const workspaceKind = (w: Pick<Workspace, "seats">) => (w.seats > 1 ? "agency" : "freelancer");

/**
 * 0–100 from the last 30 days of use; open requests pull it down. Active days are judged
 * against the days we could have counted: since they joined or since counting began.
 */
export function healthScore(w: Pick<Workspace, "activeDays" | "invoices" | "portalDevices" | "tickets" | "joined">, measuredSince: string | null, now = Date.now()): number {
  const from = Math.max(Date.parse(w.joined), measuredSince ? Date.parse(measuredSince) : now);
  const window = Math.min(30, Math.max(1, Math.floor((now - from) / 86_400_000) + 1));
  const days = Math.min(w.activeDays / window, 1) * 45;
  const inv = Math.min(w.invoices / 10, 1) * 30;
  const portal = Math.min(w.portalDevices / 5, 1) * 25;
  return Math.max(0, Math.round(days + inv + portal - w.tickets * 4));
}
export const healthBand = (s: number) => (s >= 70 ? "healthy" : s >= 40 ? "watch" : "risk") as "healthy" | "watch" | "risk";

/** Sign-up → client → invoice → paid, each counted across every workspace. */
export function funnel(list: Workspace[]) {
  return [
    { id: "signups", label: "Signed up", value: list.length },
    { id: "client", label: "Added a client", value: list.filter((w) => w.clients > 0).length },
    { id: "invoice", label: "Sent an invoice", value: list.filter((w) => w.invoicesAll > 0).length },
    { id: "paid", label: "Recorded a payment", value: list.filter((w) => w.paymentsAll > 0).length },
  ];
}
/** Conversion of each funnel step from the step before it. */
export const stepRates = (f: { value: number }[]) => f.map((s, i) => (i === 0 ? 1 : f[i - 1]!.value ? s.value / f[i - 1]!.value : 0));

/* ---------- Support ---------- */

/** Hours we give ourselves to answer. */
const replyHours: Record<SupportTopic, number> = { "Something broke": 4, Billing: 8, Connections: 24, "Feature idea": 72, Other: 24 };

/** Minutes left to answer an open request (negative = late), counted from their latest unanswered message. */
export function replyDue(t: Pick<Ticket, "topic" | "created" | "messages">, now = Date.now()) {
  const said = t.messages.filter((m) => !m.note);
  let from = t.created;
  for (let i = said.length - 1; i >= 0 && !said[i]!.founder; i--) from = said[i]!.at;
  const total = (replyHours[t.topic] ?? 24) * 60;
  return { left: Math.round(total - (now - Date.parse(from)) / 60_000), total };
}
