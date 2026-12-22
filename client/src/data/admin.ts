/*
 * Founder console (/admin): the shapes app.founder_overview() and app.founder_tickets()
 * return (drizzle/0022_founder.sql), and the pure maths on them, tested in
 * src/test/admin.test.ts. Plan revenue comes from app.founder_billing (0026).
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
}

export type TicketStatus = "open" | "waiting" | "resolved";
export type FeatureStage = "review" | "planned" | "building" | "shipped";
export interface SupportMessage { founder: boolean; note?: boolean; body: string; at: string }
export interface Ticket {
  workspace: string; audience: string; id: string; studio: string; person: string; email: string;
  closedBySender?: boolean; issue?: string; attachment?: import("./support").SupportAttachment; topic: SupportTopic; text: string; created: string; status: TicketStatus; stage: FeatureStage; messages: SupportMessage[];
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
const replyHours: Partial<Record<SupportTopic, number>> = { "Privacy & security": 4, "Something broke": 4, Billing: 8, Connections: 24, "Feature idea": 72, Other: 24 };

/** Minutes left to answer an open request (negative = late), counted from their latest unanswered message. */
export function replyDue(t: Pick<Ticket, "topic" | "created" | "messages">, now = Date.now()) {
  const said = t.messages.filter((m) => !m.note);
  let from = t.created;
  for (let i = said.length - 1; i >= 0 && !said[i]!.founder; i--) from = said[i]!.at;
  const total = (replyHours[t.topic] ?? 24) * 60;
  return { left: Math.round(total - (now - Date.parse(from)) / 60_000), total };
}

/* ---------- Quicklee's own plans (app.founder_billing, drizzle/0026_founder_console.sql) ---------- */

/** Amounts in paise, as Razorpay and app.billing keep them. */
export interface Purchase {
  id: string; workspace: string | null; studio: string; email: string;
  plan: string; cycle: "monthly" | "yearly"; amount: number; status: string;
  ends: string | null; cancelled: string | null; created: string;
  /** The plan in force for that workspace now. */
  current: boolean;
  /** Received for this purchase so far. */
  paid: number;
}
export interface PlanCharge { id: string; amount: number; at: string; receipt: string | null; purchase: string; plan: string; cycle: "monthly" | "yearly"; studio: string }
export interface Billing { test: boolean; configured: boolean; purchases: Purchase[]; payments: PlanCharge[] }

export const rupees = (paise: number) => paise / 100;
/** One period's price as a month of revenue: a year paid up front counts as a twelfth a month. */
export const monthlyValue = (p: Pick<Purchase, "amount" | "cycle">) => rupees(p.amount) / (p.cycle === "yearly" ? 12 : 1);

const DAY = 86_400_000;

/** Monthly and yearly run-rate, paying workspaces, and plans by revenue, from the plans in force. */
export function runRate(purchases: Purchase[]) {
  const live = purchases.filter((p) => p.current);
  const mrr = sum(live.map(monthlyValue));
  const byPlan = new Map<string, { plan: string; count: number; mrr: number }>();
  for (const p of live) {
    const r = byPlan.get(p.plan) ?? { plan: p.plan, count: 0, mrr: 0 };
    r.count += 1; r.mrr += monthlyValue(p);
    byPlan.set(p.plan, r);
  }
  return { mrr, arr: mrr * 12, paying: live.length, plans: [...byPlan.values()].sort((a, b) => b.mrr - a.mrr) };
}

/** Plans in force that end within `days` (to renew), and workspaces whose paid time ran out in the last `days` with nothing after it. */
export function renewals(purchases: Purchase[], days = 30, now = Date.now()) {
  const due = purchases.filter((p) => p.current && p.ends && Date.parse(p.ends) - now < days * DAY)
    .sort((a, b) => Date.parse(a.ends!) - Date.parse(b.ends!));
  const payingNow = new Set(purchases.filter((p) => p.current).map((p) => p.workspace));
  const lapsed = new Map<string, Purchase>();
  for (const p of purchases) {
    if (!p.workspace || payingNow.has(p.workspace) || !p.ends || !p.paid) continue;
    const end = Date.parse(p.ends);
    if (end > now || now - end > days * DAY) continue;
    const seen = lapsed.get(p.workspace);
    if (!seen || Date.parse(seen.ends!) < end) lapsed.set(p.workspace, p);
  }
  return { due, lapsed: [...lapsed.values()] };
}

/** Money received per calendar month (India time), oldest first, ending with this month. */
export function monthlyTakings(payments: Pick<PlanCharge, "amount" | "at">[], months = 12, now = Date.now()) {
  const key = (t: number) => new Date(t + 330 * 60_000).toISOString().slice(0, 7);
  const out: { month: string; value: number; count: number }[] = [];
  const d = new Date(now + 330 * 60_000);
  for (let i = months - 1; i >= 0; i--) {
    const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1));
    out.push({ month: m.toISOString().slice(0, 7), value: 0, count: 0 });
  }
  const at = new Map(out.map((o) => [o.month, o]));
  for (const p of payments) {
    const o = at.get(key(Date.parse(p.at)));
    if (o) { o.value += rupees(p.amount); o.count += 1; }
  }
  return out;
}

/** Purchases that need a look: checkouts left unpaid for over an hour today, and subscriptions Razorpay is failing to charge. */
export function stuck(purchases: Purchase[], now = Date.now()) {
  return purchases.filter((p) =>
    ["pending", "halted"].includes(p.status)
    || (!p.paid && ["created", "attempted"].includes(p.status) && now - Date.parse(p.created) > 3_600_000 && now - Date.parse(p.created) < 7 * DAY));
}

/* ---------- System (app.founder_system + the server's own settings) ---------- */

export interface SystemDb {
  dbBytes: number;
  rows: Record<"workspaces" | "members" | "clients" | "projects" | "messages" | "records" | "files" | "waitlist", number>;
  storage: { files: number; attachments: number; trash: number };
  lee: { today: number; since: string | null; people: number; limited: number };
  connections: { google: number; zoom: number };
  portal: { links: number; approved: number; pending: number };
  pages: number; founders: number;
}
export interface Service { id: string; label: string; ok: boolean; note: string }
export interface SystemInfo {
  db: SystemDb | null;
  /** Round trip to Neon for the query above, ms. */
  latency: number | null;
  services: Service[];
  leeCap: number; leeModels: string[];
  deploy: { env: string; commit: string | null; message: string | null; branch: string | null; region: string | null };
}

/** 1536 → "1.5 KB", 0 → "0 B". */
export function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = n / 1024, i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(v < 10 ? 1 : 0).replace(/\.0$/, "")} ${units[i]}`;
}
