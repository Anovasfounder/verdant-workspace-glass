// Lee on autopilot (stages 2 and 3 of the autonomous Lee): emails Lee sends on his own. To clients:
// payment reminders, a reply to a new website enquiry, a nudge on a proposal or contract with no
// reply, a reminder of tomorrow's meeting, and a review request after a project is done. To the
// owner: a morning summary. Pure rules, tested in lee-autopilot.test.ts; the hourly run
// (src/server/lee-brain.ts) queues what these return in app.lee_outbox (drizzle/0038, 0039) and
// sends it through Resend. Fixed wording, no AI: what goes to a client is predictable and free.
import { brainToday, indiaDay, owedLine, type BrainFacts, type BrainMeeting, type TodayItem } from "./lee-brain";
import { overdueDays, totalOf, type PDoc } from "./pipeline";
import { holdsChasing } from "./lee-replies";

export type AutoMode = "off" | "ask" | "auto";
/** The kinds of client email, each with its own Off / Ask me / Autopilot switch. */
export const FOLLOW_UPS = ["reminders", "enquiries", "papers", "meetings", "reviews"] as const;
export type FollowUp = (typeof FOLLOW_UPS)[number];
/** Settings → Lee → Autopilot, kept in the business record (`leeAuto`). Missing = off (summary: on). */
export type AutoSettings = Record<FollowUp, AutoMode> & { summary: boolean; paused: boolean };
const mode = (v: unknown): AutoMode => (v === "auto" || v === "ask" ? v : "off");
export const autoSettings = (raw: unknown): AutoSettings => {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    reminders: mode(r["reminders"]), enquiries: mode(r["enquiries"]), papers: mode(r["papers"]),
    meetings: mode(r["meetings"]), reviews: mode(r["reviews"]),
    summary: r["summary"] !== false,
    paused: r["paused"] === true,
  };
};

/** "direct": an email the owner asked Lee for in chat (drizzle/0042), not one of Autopilot's own. */
/** Names for Autopilot's switches and modes, as the settings screen says them (also Lee's chat). */
export const autoLabel: Record<FollowUp, string> = { reminders: "Payment reminders", enquiries: "Enquiry replies", papers: "Proposal nudges", meetings: "Meeting reminders", reviews: "Review requests" };
export const modeLabel: Record<AutoMode, string> = { off: "Off", ask: "Ask me", auto: "Autopilot" };

export type MailKind = "reminder" | "enquiry" | "paper" | "meeting" | "review" | "summary" | "direct";
/** Which switch decides each kind of email. */
export const switchOf: Record<Exclude<MailKind, "summary" | "direct">, FollowUp> = {
  reminder: "reminders", enquiry: "enquiries", paper: "papers", meeting: "meetings", review: "reviews",
};

/** Reminders go out when an invoice is this many days late: friendly, firmer, final. */
export const LADDER = [3, 10, 20] as const;
/** Proposal / contract nudges: this many days after it was sent with no answer. */
export const PAPER_DAYS = [5, 12] as const;
/** A review is asked this many days after the project is marked Complete. */
export const REVIEW_AFTER_DAYS = 3;
export const DAILY_CAP = 10;
/** One chasing email (reminder, nudge, review request) per client email in this many days. */
export const PER_CLIENT_DAYS = 7;
/** Queued emails wait this long, so the owner can stop them. */
export const HOLD_MINUTES = 10;
/** Marks where the review link goes; the link is made only when the email is sent. */
export const REVIEW_LINK = "{{review_link}}";

export type OutboxRow = { id?: string; kind: MailKind; ref: string; step: number; to: string; status: string; created: string; subject?: string };
export type BrainClient = { id: string; name: string; company: string; email: string };
export type AutoMeeting = BrainMeeting & { clientId?: string; link?: string | null };
export type DoneProject = { id: string; name: string; clientId: string; at: string };
export type AutoFacts = BrainFacts & {
  auto: unknown; off: unknown; studio: string; ownerEmail: string | null; clients: BrainClient[]; outbox: OutboxRow[];
  meetings: AutoMeeting[]; done?: DoneProject[]; reviewed?: string[];
};
export type Mail = { kind: MailKind; ref: string; step: number; to: string; subject: string; text: string; sendAfter: string; client?: string; hold?: boolean };

const DAY = 86_400_000;
const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const india = (d: Date) => new Date(d.getTime() + 5.5 * 3_600_000);
const indiaHour = (d: Date) => india(d).getUTCHours();
const longDay = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00+05:30` : iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" });
const meetingTime = (iso: string) => {
  const d = new Date(iso);
  const day = d.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long" });
  const time = d.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true });
  return `${day} at ${time} (India time)`;
};
/** A studio name safe for an email's From name and body. */
export const cleanName = (s: string) => s.replace(/[\r\n"<>\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) || "Your studio";
export const validEmail = (e: string | null | undefined): e is string => !!e && e.length <= 254 && /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(e);
/** A first name to greet someone by: letters only (an enquiry's name is typed by anyone), else "there". */
export const firstName = (s: string | undefined) => {
  const w = (s ?? "").trim().split(/\s+/)[0] ?? "";
  return /^[\p{L}][\p{L}'.-]{0,29}$/u.test(w) ? w : "there";
};

/** Client emails go 9:00–19:00 India time, Monday to Saturday. */
export const workHours = (now: Date) => india(now).getUTCDay() !== 0 && indiaHour(now) >= 9 && indiaHour(now) < 19;
/** A reply to a new enquiry may go 7:00–22:00 India time, any day. */
const replyHours = (now: Date) => indiaHour(now) >= 7 && indiaHour(now) < 22;

const footer = (studio: string) => `\n\n—\nSent by Lee, ${studio}'s assistant on Quicklee. Reply to this email to reach ${studio}.`;

export function reminderMail(d: PDoc, step: number, late: number, studio: string): { subject: string; text: string } {
  const first = firstName(d.contact);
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

const paperWord: Record<string, string> = { proposal: "proposal", contract: "contract", nda: "NDA" };
export function paperMail(d: PDoc, step: number, sentOn: string, studio: string): { subject: string; text: string } {
  const first = firstName(d.contact);
  const word = paperWord[d.kind] ?? "document";
  const what = d.title && d.title.toLowerCase() !== word.toLowerCase() ? ` (${d.title})` : "";
  if (step === 1) return {
    subject: `Following up on the ${word} ${d.number}`,
    text: `Hi ${first},\n\nJust checking you had a chance to look at the ${word} ${d.number}${what} we sent on ${longDay(sentOn)}. You can open it in your client portal. Happy to answer any questions or change anything.\n\nThanks,\n${studio}${footer(studio)}`,
  };
  return {
    subject: `Any thoughts on the ${word} ${d.number}?`,
    text: `Hi ${first},\n\nFollowing up once more on the ${word} ${d.number}${what}. If now isn't the right time, that's completely fine: just reply and let us know either way, so we can plan.\n\nThanks,\n${studio}${footer(studio)}`,
  };
}

export function enquiryMail(name: string, studio: string): { subject: string; text: string } {
  return {
    subject: `Thanks for getting in touch with ${studio}`,
    text: `Hi ${firstName(name)},\n\nThanks for your enquiry. ${studio} has it and will reply properly within one working day.\n\nIf there's anything you'd like to add, just reply to this email.\n\nBest,\n${studio}${footer(studio)}`,
  };
}

export function meetingMail(m: AutoMeeting, name: string, studio: string): { subject: string; text: string } {
  const title = m.title ? ` (${m.title})` : "";
  const join = m.link && /^https:\/\//.test(m.link) ? `\n\nJoin here: ${m.link}` : "";
  return {
    subject: `Reminder: our meeting tomorrow`,
    text: `Hi ${firstName(name)},\n\nA quick reminder of our meeting${title} on ${meetingTime(m.start)}.${join}\n\nIf you need to move it, just reply to this email.\n\nSee you then,\n${studio}${footer(studio)}`,
  };
}

export function reviewMail(project: string, name: string, studio: string): { subject: string; text: string } {
  return {
    subject: `Would you leave ${studio} a quick review?`,
    text: `Hi ${firstName(name)},\n\nIt was great working with you on ${project}. If you have a minute, would you leave a short review? It really helps.\n\n${REVIEW_LINK}\n\nThank you!\n${studio}${footer(studio)}`,
  };
}

/** Where an enquiry from the public page says to reach them, when it's an email. */
export const enquiryEmail = (note: string | undefined) => {
  const m = /^Contact:\s*(\S+)/m.exec(note ?? "");
  return m && validEmail(m[1]) ? m[1] : null;
};

/** A lead's email: the one saved on it, else the email they typed on the studio's page. */
export const leadEmail = (l: { email?: string; note?: string }) => (validEmail(l.email?.trim()) ? l.email!.trim() : enquiryEmail(l.note));

/** When a paper went out: its first "sent" event, else when it was made. */
const sentAt = (d: PDoc) => d.history.find((h) => /sent/i.test(h.text))?.at ?? d.created;

const CHASING: MailKind[] = ["reminder", "paper", "review"];

/** Everything to queue now for clients, most urgent first, within the limits. */
export function plannedClientMails(f: AutoFacts, now = new Date()): Mail[] {
  const s = autoSettings(f.auto);
  if (s.paused) return [];
  const studio = cleanName(f.studio);
  const today = indiaDay(now);
  const clientRows = f.outbox.filter((r) => r.kind !== "summary");
  const left = DAILY_CAP - clientRows.filter((r) => indiaDay(new Date(r.created)) === today).length;
  if (left <= 0) return [];
  const live = (r: OutboxRow) => r.status !== "stopped" && r.status !== "skipped" && r.status !== "failed";
  const recentTo = new Set(clientRows.filter((r) => CHASING.includes(r.kind) && live(r) && now.getTime() - Date.parse(r.created) < PER_CLIENT_DAYS * DAY).map((r) => r.to.toLowerCase()));
  const byId = new Map(f.clients.filter((c) => validEmail(c.email)).map((c) => [c.id, c]));
  const out: (Mail & { rank: number })[] = [];
  const hold = (k: FollowUp) => s[k] === "ask";
  const later = new Date(now.getTime() + HOLD_MINUTES * 60_000).toISOString();
  const chase = (to: string) => {
    if (recentTo.has(to.toLowerCase())) return false;
    recentTo.add(to.toLowerCase());
    return true;
  };
  /** The ladder for one record: the next step not yet queued, never after a stop or while one waits. */
  const nextStep = (kind: MailKind, ref: string, step: number) => {
    const mine = clientRows.filter((r) => r.kind === kind && r.ref === ref);
    if (mine.some((r) => r.status === "stopped" || r.status === "queued" || r.status === "held" || r.status === "sending" || r.step >= step)) return false;
    // The client answered: Lee stops (paid, yes, no) or waits (will pay on a date, a question).
    if (kind !== "meeting" && kind !== "summary" && holdsChasing(f.replies ?? [], kind, ref, now)) return false;
    return true;
  };

  if (s.enquiries !== "off" && replyHours(now)) {
    for (const l of f.leads) {
      const to = enquiryEmail(l.note);
      if (!to || !l.id.startsWith("web-") || l.stage !== "new" || !l.addedAt || now.getTime() - Date.parse(l.addedAt) > DAY) continue;
      if (clientRows.some((r) => r.kind === "enquiry" && (r.ref === l.id || (r.to.toLowerCase() === to.toLowerCase() && now.getTime() - Date.parse(r.created) < 30 * DAY)))) continue;
      out.push({ kind: "enquiry", ref: l.id, step: 1, to, client: l.company && l.company !== "—" ? l.company : l.name, rank: 200, hold: hold("enquiries"), sendAfter: now.toISOString(), ...enquiryMail(l.name, studio) });
    }
  }
  if (workHours(now)) {
    if (s.meetings !== "off") {
      const tomorrow = indiaDay(new Date(now.getTime() + DAY));
      for (const m of f.meetings) {
        const c = m.clientId ? byId.get(m.clientId) : undefined;
        if (!c || m.status !== "scheduled" || indiaDay(new Date(m.start)) !== tomorrow) continue;
        const ref = `${m.id}@${m.start}`.slice(0, 200);
        if (!nextStep("meeting", ref, 1)) continue;
        out.push({ kind: "meeting", ref, step: 1, to: c.email.trim(), client: c.company || c.name, rank: 150, hold: hold("meetings"), sendAfter: later, ...meetingMail(m, c.name, studio) });
      }
    }
    if (s.reminders !== "off") {
      for (const d of f.docs) {
        if (d.kind !== "invoice" || (d.stage !== "sent" && d.stage !== "viewed") || d.claim || !d.clientId) continue;
        const c = byId.get(d.clientId);
        if (!c) continue;
        const late = overdueDays(d, now.toISOString());
        const step = LADDER.filter((day) => late >= day).length;
        if (step === 0 || !nextStep("reminder", d.id, step)) continue;
        if (d.reminder?.at && now.getTime() - Date.parse(d.reminder.at) < 3 * DAY) continue; // they reminded it themselves
        if (!chase(c.email.trim())) continue;
        out.push({ kind: "reminder", ref: d.id, step, to: c.email.trim(), client: c.company || c.name, rank: 100 + late, hold: hold("reminders"), sendAfter: later, ...reminderMail(d, step, late, studio) });
      }
    }
    if (s.papers !== "off") {
      for (const d of f.docs) {
        if (!(d.kind in paperWord) || (d.stage !== "sent" && d.stage !== "viewed") || !d.clientId) continue;
        const c = byId.get(d.clientId);
        if (!c) continue;
        const sent = sentAt(d);
        const quiet = Math.floor((now.getTime() - Date.parse(sent)) / DAY);
        const step = PAPER_DAYS.filter((day) => quiet >= day).length;
        if (step === 0 || !nextStep("paper", d.id, step)) continue;
        if (d.reminder?.at && now.getTime() - Date.parse(d.reminder.at) < 3 * DAY) continue;
        if (!chase(c.email.trim())) continue;
        out.push({ kind: "paper", ref: d.id, step, to: c.email.trim(), client: c.company || c.name, rank: 60 + quiet, hold: hold("papers"), sendAfter: later, ...paperMail(d, step, sent, studio) });
      }
    }
    if (s.reviews !== "off") {
      const reviewed = new Set(f.reviewed ?? []);
      for (const p of f.done ?? []) {
        const c = byId.get(p.clientId);
        const age = (now.getTime() - Date.parse(p.at)) / DAY;
        if (!c || reviewed.has(p.clientId) || age < REVIEW_AFTER_DAYS || age > 14) continue;
        if (clientRows.some((r) => r.kind === "review" && (r.ref === p.id || (r.to.toLowerCase() === c.email.trim().toLowerCase() && now.getTime() - Date.parse(r.created) < 60 * DAY)))) continue;
        if (!chase(c.email.trim())) continue;
        out.push({ kind: "review", ref: p.id, step: 1, to: c.email.trim(), client: c.company || c.name, rank: 30, hold: hold("reviews"), sendAfter: later, ...reviewMail(p.name, c.name, studio) });
      }
    }
  }
  return out.sort((a, b) => b.rank - a.rank).slice(0, left).map(({ rank: _rank, ...m }) => m);
}

/** Payment reminders only (kept for callers and tests that ask for just these). */
export const plannedReminders = (f: AutoFacts, now = new Date()) => plannedClientMails(f, now).filter((m) => m.kind === "reminder");

export const kindLabel: Record<MailKind, string> = {
  reminder: "payment reminder", enquiry: "enquiry reply", paper: "follow-up", meeting: "meeting reminder", review: "review request", summary: "summary", direct: "email",
};
const stepWord = ["", "first ", "second ", "final "];

/** The owner's morning email: 8:00–11:00 India time, once a day, only when there's something to say. */
export function plannedSummary(f: AutoFacts, items: TodayItem[], now = new Date()): Mail | null {
  const s = autoSettings(f.auto);
  const hour = indiaHour(now);
  if (!s.summary || s.paused || hour < 8 || hour >= 11 || !validEmail(f.ownerEmail)) return null;
  const today = indiaDay(now);
  if (f.outbox.some((r) => r.kind === "summary" && r.ref === today)) return null;
  const yesterday = f.outbox.filter((r) => r.kind !== "summary" && r.status === "sent" && now.getTime() - Date.parse(r.created) < DAY);
  const waiting = f.outbox.filter((r) => r.status === "held").length;
  if (!items.length && !yesterday.length && !waiting) return null;
  const studio = cleanName(f.studio);
  const owed = owedLine(f.docs, now);
  const lines: string[] = [`Good morning! Here's what needs you today at ${studio}.`];
  if (owed) lines.push("", `Money: ${owed}.`);
  if (items.length) {
    lines.push("", "Today:");
    for (const i of items) lines.push(`• ${i.title}: ${i.detail}`);
  }
  if (waiting) lines.push("", `Lee wrote ${waiting} email${waiting === 1 ? "" : "s"} waiting for you to tap Send.`);
  if (yesterday.length) {
    lines.push("", "Lee emailed for you since yesterday morning:");
    for (const r of yesterday) lines.push(`• ${r.subject ?? "An email"} (${r.kind === "reminder" ? stepWord[r.step] ?? "" : ""}${kindLabel[r.kind]}, to ${r.to})`);
  }
  lines.push("", "Open Quicklee: https://www.quicklee.pro/", "", "—", "Lee, your assistant on Quicklee. Turn this email off in Settings → Lee.");
  return {
    kind: "summary", ref: today, step: 0, to: f.ownerEmail!, sendAfter: now.toISOString(),
    subject: items.length ? `Today: ${items.length} thing${items.length === 1 ? "" : "s"} need${items.length === 1 ? "s" : ""} you${owed ? `, ${owed}` : ""}` : "Lee's morning summary",
    text: lines.join("\n"),
  };
}

/**
 * Right before sending, is a queued email still right? (Paid, answered, moved, reviewed, paused, turned off…)
 * `byHand`: the owner just said "send it" (chat or the Send button), so the hours, Pause and the
 * switch don't hold it back; whether it's still needed (paid, answered, moved) still does.
 */
export function stillSend(row: OutboxRow, f: AutoFacts, now = new Date(), byHand = false): boolean {
  if (row.kind === "direct") return true; // written and confirmed by the owner a moment ago
  const s = autoSettings(f.auto);
  if (s.paused && !byHand) return false;
  const age = now.getTime() - Date.parse(row.created);
  if (row.kind === "summary") return s.summary && age < 6 * 3_600_000;
  if (s[switchOf[row.kind]] === "off" && !byHand) return false;
  if (row.kind !== "meeting" && holdsChasing(f.replies ?? [], row.kind, row.ref, now)) return false;
  if (row.kind === "enquiry") return (byHand || replyHours(now)) && age < 3 * DAY && f.leads.some((l) => l.id === row.ref && l.stage === "new");
  if (!workHours(now) && !byHand) return false;
  if (row.kind === "meeting") {
    const m = f.meetings.find((x) => `${x.id}@${x.start}`.slice(0, 200) === row.ref);
    return !!m && m.status === "scheduled" && Date.parse(m.start) > now.getTime();
  }
  if (row.kind === "review") return !(f.reviewed ?? []).some((id) => (f.done ?? []).some((p) => p.id === row.ref && p.clientId === id)) && (f.done ?? []).some((p) => p.id === row.ref);
  const d = f.docs.find((x) => x.id === row.ref);
  if (!d || (d.stage !== "sent" && d.stage !== "viewed")) return false;
  if (row.kind === "paper") return d.kind in paperWord;
  return d.kind === "invoice" && !d.claim && overdueDays(d, now.toISOString()) >= LADDER[0]!;
}

/** Everything the hourly run does for one workspace, from its facts. */
export function autopilot(f: AutoFacts, todayOn: boolean, now = new Date()) {
  const items = todayOn ? brainToday(f, now) : [];
  const summary = plannedSummary(f, items, now);
  return { items, mails: [...plannedClientMails(f, now), ...(summary ? [summary] : [])] };
}
