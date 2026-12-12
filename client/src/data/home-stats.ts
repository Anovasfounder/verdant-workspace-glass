import type { ClientProfile } from "./clients";
import type { Stat } from "./home";
import type { Lead } from "./leads";
import { isOverdue, money, totalOf, type Pipeline } from "./pipeline";

/*
 * The four home tiles for a real account, worked out from its own records (no samples).
 * Each graph covers the last MONTHS calendar months, oldest first, ending with this month:
 * - Active clients: active clients on the books at the end of each month.
 * - Collected: money received in each month.
 * - Outstanding: invoice money still unpaid at the end of each month.
 * - Open leads: new leads that came in each month.
 * A month with no records counts as 0, so a new account shows a flat line, not a made-up one.
 */
export const MONTHS = 7;

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

/** The last `n` month keys ("2026-06" … "2026-12") and the instant each ends. */
export function lastMonths(now: string, n = MONTHS) {
  const at = new Date(now);
  return Array.from({ length: n }, (_, i) => {
    const start = new Date(at.getFullYear(), at.getMonth() - (n - 1 - i), 1);
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 1).getTime() - 1;
    return { key: monthKey(start), end };
  });
}

/** When a client joined: `since` is "Dec 2026" style text. Unknown → treated as long ago. */
const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
export function clientSince(c: Pick<ClientProfile, "since">): number {
  // Strict "Mon YYYY" (or "Month YYYY"): Date.parse guesses on anything else (it reads "1 " as 2001).
  const m = /^([a-z]{3})[a-z]*\.?\s+(\d{4})$/i.exec(c.since.trim());
  const month = m ? MON.indexOf(m[1]!.toLowerCase()) : -1;
  return m && month >= 0 ? new Date(Number(m[2]), month, 1).getTime() : 0;
}

/** When a lead came in: `addedAt`, else the timestamp in an `l<ms>` id. Unknown → null. */
export function leadAdded(l: Pick<Lead, "addedAt" | "id">): number | null {
  if (l.addedAt) { const t = Date.parse(l.addedAt); if (!Number.isNaN(t)) return t; }
  const m = /^l(\d{13})/.exec(l.id);
  return m ? Number(m[1]) : null;
}

const time = (s: string | undefined) => (s ? Date.parse(s) : NaN);

export function homeStats(clients: Pick<ClientProfile, "status" | "since">[], p: Pipeline, now: string): Stat[] {
  const months = lastMonths(now);
  const thisMonth = months[months.length - 1]!.key;
  const m = money(p, now);

  const active = clients.filter((c) => c.status === "active");
  const newClients = active.filter((c) => { const t = clientSince(c); return t > 0 && monthKey(new Date(t)) === thisMonth; }).length;

  // Invoices that went out (as money() counts them), with when they went out and were paid.
  const invoices = p.docs
    .filter((d) => d.kind === "invoice" && (d.stage === "sent" || d.stage === "viewed" || d.stage === "paid"))
    .map((d) => ({ from: time(d.created), paid: d.stage === "paid" ? time(d.paidAt) || time(d.created) : Infinity, total: totalOf(d) }));

  const open = p.leads.filter((l) => l.stage !== "won" && l.stage !== "lost");
  const fresh = p.leads.filter((l) => l.stage === "new").length;
  const overdue = p.docs.filter((d) => d.kind === "invoice" && (d.stage === "sent" || d.stage === "viewed") && isOverdue(d, now)).length;

  return [
    {
      id: "clients", label: "Active clients", value: active.length, tint: "mint",
      note: active.length ? (newClients ? `${newClients} new this month` : "None new this month") : "Add your first client",
      trend: months.map(({ end }) => active.filter((c) => clientSince(c) <= end).length),
    },
    {
      id: "collected", label: "Collected", value: m.collectedThisMonth, prefix: "₹", tint: "lime", note: "This month",
      trend: months.map(({ key }) => p.payments.filter((x) => x.at.slice(0, 7) === key).reduce((s, x) => s + x.amount, 0)),
    },
    {
      id: "outstanding", label: "Outstanding", value: m.outstanding, prefix: "₹", tint: "peach",
      note: overdue ? `${overdue} overdue` : m.outstanding ? "Nothing overdue" : "All paid up",
      trend: months.map(({ end }) => invoices.filter((i) => i.from <= end && i.paid > end).reduce((s, i) => s + i.total, 0)),
    },
    {
      id: "leads", label: "Open leads", value: open.length, tint: "rose",
      note: fresh ? `${fresh} new to reply to` : open.length ? "All replied to" : "No open leads",
      trend: months.map(({ key }) => p.leads.filter((l) => { const t = leadAdded(l); return t !== null && monthKey(new Date(t)) === key; }).length),
    },
  ];
}
