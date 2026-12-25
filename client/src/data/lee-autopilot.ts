// Lee on autopilot (stage 2 of the autonomous Lee): payment reminders emailed to clients on their own,
// and a morning summary emailed to the owner. Pure rules, tested in lee-autopilot.test.ts; the hourly
// run (src/server/lee-brain.ts) queues what these return in app.lee_outbox (drizzle/0038) and sends
// it through Resend. Fixed wording, no AI: what goes to a client is predictable and costs nothing.
import { brainToday, indiaDay, owedLine, type BrainFacts, type TodayItem } from "./lee-brain";
import { overdueDays, totalOf, type PDoc } from "./pipeline";

/** Settings → Lee → Autopilot, kept in the business record (`leeAuto`). */
export type AutoSettings = { reminders: "off" | "ask" | "auto"; summary: boolean; paused: boolean };
export const autoSettings = (raw: unknown): AutoSettings => {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<AutoSettings>;
  return {
    reminders: r.reminders === "auto" || r.reminders === "ask" ? r.reminders : "off",
    summary: r.summary !== false,
    paused: r.paused === true,
  };
};

/** Reminders go out when an invoice is this many days late: friendly, firmer, final. */
export const LADDER = [3, 10, 20] as const;
export const DAILY_CAP = 10;
/** One reminder per client email in this many days, whatever the invoice. */
export const PER_CLIENT_DAYS = 7;
/** Queued reminders wait this long, so the owner can stop them. */
export const HOLD_MINUTES = 10;

export type OutboxRow = { id?: string; kind: "reminder" | "summary"; ref: string; step: number; to: string; status: string; created: string; subject?: string };
export type BrainClient = { id: string; name: string; company: string; email: string };
export type AutoFacts = BrainFacts & { auto: unknown; off: unknown; studio: string; ownerEmail: string | null; clients: BrainClient[]; outbox: OutboxRow[] };
export type Mail = { kind: "reminder" | "summary"; ref: string; step: number; to: string; subject: string; text: string; sendAfter: string; client?: string };

const DAY = 86_400_000;
const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const indiaHour = (d: Date) => new Date(d.getTime() + 5.5 * 3_600_000).getUTCHours();
const indiaWeekday = (d: Date) => new Date(d.getTime() + 5.5 * 3_600_000).getUTCDay();
const longDay = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00+05:30` : iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" });
/** A studio name safe for an email's From name and body. */
export const cleanName = (s: string) => s.replace(/[\r\n"<>\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) || "Your studio";
export const validEmail = (e: string | null | undefined): e is string => !!e && e.length <= 254 && /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(e);

/** Reminders only go out 9:00–19:00 India time, Monday to Saturday. */
export const workHours = (now: Date) => indiaWeekday(now) !== 0 && indiaHour(now) >= 9 && indiaHour(now) < 19;

const footer = (studio: string) => `\n\n—\nSent by Lee, ${studio}'s assistant on Quicklee. Reply to this email to reach ${studio}.`;

export function reminderMail(d: PDoc, step: number, late: number, studio: string): { subject: string; text: string } {
  const first = d.contact.split(" ")[0] || d.contact || "there";
  const amount = rupees(totalOf(d));
  const due = d.due ? longDay(d.due) : "its due date";
  const what = d.title && d.title !== "Invoice" ? ` (${d.title})` : "";
  if (step === 1) return {
    subject: `Friendly reminder: invoice ${d.number} from ${studio}`,
    text: `Hi ${first},\n\nA friendly reminder that invoice ${d.number} for ${amount}${what} was due on ${due}. If the payment is already on its way, please ignore this.\n\nIf you've already paid, just reply to this email and let us know.\n\nThanks,\n${studio}${footer(studio)}`,
  };
  if (step === 2) return {
    subject: `Invoice ${d.number} is ${late} days overdue`,
    text: `Hi ${first},\n\nInvoice ${d.number} for ${amount}${what} was due on ${due} and is now ${late} days overdue. Could you take a look this week, or let us know if anything is holding it up?\n\nIf you've already paid, just reply to this email.\n\nThanks,\n${studio}${footer(studio)}`,
  };
  return {
    subject: `Final reminder: invoice ${d.number}`,
    text: `Hi ${first},\n\nThis is a final reminder that invoice ${d.number} for ${amount}${what} has been overdue since ${due} (${late} days). Please arrange the payment, or reply to let us know when to expect it.\n\nThank you,\n${studio}${footer(studio)}`,
  };
}

/** The reminders to queue now. Empty unless Autopilot is on, Lee isn't paused and it's working hours. */
export function plannedReminders(f: AutoFacts, now = new Date()): Mail[] {
  const s = autoSettings(f.auto);
  if (s.reminders !== "auto" || s.paused || !workHours(now)) return [];
  const studio = cleanName(f.studio);
  const today = indiaDay(now);
  const reminders = f.outbox.filter((r) => r.kind === "reminder");
  const left = DAILY_CAP - reminders.filter((r) => indiaDay(new Date(r.created)) === today).length;
  const recentTo = new Set(reminders.filter((r) => r.status !== "stopped" && r.status !== "skipped" && r.status !== "failed" && now.getTime() - Date.parse(r.created) < PER_CLIENT_DAYS * DAY).map((r) => r.to.toLowerCase()));
  const email = new Map(f.clients.filter((c) => validEmail(c.email)).map((c) => [c.id, c]));
  const out: (Mail & { late: number })[] = [];
  for (const d of f.docs) {
    if (d.kind !== "invoice" || (d.stage !== "sent" && d.stage !== "viewed") || d.claim || !d.clientId) continue;
    const client = email.get(d.clientId);
    if (!client) continue;
    const late = overdueDays(d, now.toISOString());
    const step = LADDER.filter((day) => late >= day).length;
    if (step === 0) continue;
    const mine = reminders.filter((r) => r.ref === d.id);
    if (mine.some((r) => r.status === "stopped")) continue; // the owner stopped one: Lee leaves this invoice alone
    if (mine.some((r) => r.step >= step || r.status === "queued" || r.status === "sending")) continue;
    if (d.reminder?.at && now.getTime() - Date.parse(d.reminder.at) < 3 * DAY) continue; // they reminded it themselves
    const to = client.email.trim();
    if (recentTo.has(to.toLowerCase())) continue;
    recentTo.add(to.toLowerCase());
    out.push({ kind: "reminder", ref: d.id, step, to, client: client.company || client.name, late, ...reminderMail(d, step, late, studio),
      sendAfter: new Date(now.getTime() + HOLD_MINUTES * 60_000).toISOString() });
  }
  return out.sort((a, b) => b.late - a.late).slice(0, Math.max(0, left)).map(({ late: _late, ...m }) => m);
}

const stepWord = ["", "first", "second", "final"];

/** The owner's morning email: 8:00–11:00 India time, once a day, only when there's something to say. */
export function plannedSummary(f: AutoFacts, items: TodayItem[], now = new Date()): Mail | null {
  const s = autoSettings(f.auto);
  const hour = indiaHour(now);
  if (!s.summary || s.paused || hour < 8 || hour >= 11 || !validEmail(f.ownerEmail)) return null;
  const today = indiaDay(now);
  if (f.outbox.some((r) => r.kind === "summary" && r.ref === today)) return null;
  const yesterday = f.outbox.filter((r) => r.kind === "reminder" && r.status === "sent" && now.getTime() - Date.parse(r.created) < DAY);
  if (!items.length && !yesterday.length) return null;
  const studio = cleanName(f.studio);
  const owed = owedLine(f.docs, now);
  const lines: string[] = [`Good morning! Here's what needs you today at ${studio}.`];
  if (owed) lines.push("", `Money: ${owed}.`);
  if (items.length) {
    lines.push("", "Today:");
    for (const i of items) lines.push(`• ${i.title}: ${i.detail}`);
  }
  if (yesterday.length) {
    lines.push("", "Lee emailed for you since yesterday morning:");
    for (const r of yesterday) lines.push(`• ${r.subject ?? "A payment reminder"} (${stepWord[r.step] ?? ""} reminder, to ${r.to})`);
  }
  lines.push("", "Open Quicklee: https://www.quicklee.pro/", "", "—", "Lee, your assistant on Quicklee. Turn this email off in Settings → Lee.");
  return {
    kind: "summary", ref: today, step: 0, to: f.ownerEmail!, sendAfter: now.toISOString(),
    subject: items.length ? `Today: ${items.length} thing${items.length === 1 ? "" : "s"} need${items.length === 1 ? "s" : ""} you${owed ? `, ${owed}` : ""}` : "Lee's morning summary",
    text: lines.join("\n"),
  };
}

/** Right before sending, is a queued reminder still right? (Paid, claimed, cancelled, stopped, paused…) */
export function stillSend(row: OutboxRow, f: AutoFacts, now = new Date()): boolean {
  const s = autoSettings(f.auto);
  if (s.paused) return false;
  if (row.kind === "summary") return s.summary && now.getTime() - Date.parse(row.created) < 6 * 3_600_000;
  if (s.reminders !== "auto" || !workHours(now)) return false;
  const d = f.docs.find((x) => x.id === row.ref);
  return !!d && d.kind === "invoice" && (d.stage === "sent" || d.stage === "viewed") && !d.claim && overdueDays(d, now.toISOString()) >= LADDER[0]!;
}

/** Everything the hourly run does for one workspace, from its facts. */
export function autopilot(f: AutoFacts, todayOn: boolean, now = new Date()) {
  const items = todayOn ? brainToday(f, now) : [];
  const summary = plannedSummary(f, items, now);
  return { items, mails: [...plannedReminders(f, now), ...(summary ? [summary] : [])] };
}
