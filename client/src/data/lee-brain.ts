// Lee's brain (stage 1 of the autonomous Lee): every hour, and whenever the owner opens Lee, the
// server reads the workspace and lists what needs them today: money owed, papers with no reply,
// new enquiries, leads going quiet, projects slipping, today's meetings. Pure rules, no AI, so it
// costs nothing and nothing leaves Quicklee; tested in lee-brain.test.ts. Tapping a card asks Lee
// (the normal chat, with its action cards) to do the work. Storage: drizzle/0037_lee_brain.sql.
import { replyItems, type Reply } from "./lee-replies";
import type { Lead } from "./leads";
import { overdueDays, totalOf, type PDoc } from "./pipeline";
import type { ProjectStatus } from "./projects";

export type BrainProject = { id: string; name: string; client: string; status: ProjectStatus; progress: number; due: string | null };
export type BrainMeeting = { id: string; client: string; title: string; start: string; status: string };
export type BrainFacts = { docs: PDoc[]; leads: Lead[]; projects: BrainProject[]; meetings: BrainMeeting[]; replies?: Reply[] };

export type TodayKind =
  | "payment_claimed" | "invoice_late" | "enquiry_new" | "project_late" | "meeting_today"
  | "paper_quiet" | "project_risk" | "lead_quiet" | "invoice_due" | "client_replied";

/** One thing that needs the owner. `key` stays the same while it's the same situation, so a
 * dismissed card doesn't come back next hour; `ask` is what Lee is asked when they tap "Do it". */
export type TodayItem = { key: string; kind: TodayKind; rank: number; title: string; detail: string; ask: string | null; open?: { sheet: string; intent?: string } };

export const MAX_TODAY = 8;
const DAY = 86_400_000;
const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`;
/** Days between two instants, whole days, never negative. */
const since = (iso: string | undefined, now: Date) => (iso && !Number.isNaN(Date.parse(iso)) ? Math.max(0, Math.floor((now.getTime() - Date.parse(iso)) / DAY)) : null);
/** YYYY-MM-DD in India time. */
export const indiaDay = (d: Date) => new Date(d.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const indiaTime = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false });
const shortDay = (ymd: string) => new Date(`${ymd}T12:00:00+05:30`).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" });
const kindWord = { proposal: "proposal", contract: "contract", nda: "NDA", invoice: "invoice", receipt: "receipt" } as const;
const lastEvent = (d: PDoc) => d.history.reduce((t, e) => (e.at > t ? e.at : t), d.reminder?.at ?? d.created);

export function brainToday(f: BrainFacts, now = new Date()): TodayItem[] {
  const out: TodayItem[] = [];
  const today = indiaDay(now);

  for (const d of f.docs) {
    if (d.stage !== "sent" && d.stage !== "viewed") continue;
    const who = d.client || d.contact;
    if (d.kind === "invoice") {
      const amount = rupees(totalOf(d));
      if (d.claim) {
        out.push({ key: `claim:${d.id}:${d.claim.at}`, kind: "payment_claimed", rank: 130, open: { sheet: "documents", intent: `find-doc:${d.number}` },
          title: `${who} says ${d.number} is paid`,
          detail: `${amount}${d.claim.ref ? `, reference ${d.claim.ref}` : ""}. Check your account, then mark it paid.`, ask: null });
        continue;
      }
      const late = overdueDays(d, now.toISOString());
      const nudged = since(d.reminder?.at, now);
      if (late > 0) {
        if (nudged !== null && nudged < 3) continue; // reminded in the last 3 days: give them time
        out.push({ key: `late:${d.id}:${d.reminder?.at ?? ""}`, kind: "invoice_late", rank: 90 + Math.min(late, 30), open: { sheet: "documents", intent: `find-doc:${d.number}` },
          title: `${who} owes ${amount}`,
          detail: `${d.number} is ${days(late)} late${nudged !== null ? `; last reminder ${days(nudged)} ago` : "; no reminder sent yet"}.`,
          ask: `Write a ${late > 14 ? "firm but polite" : "friendly"} payment reminder to ${d.contact} at ${who} for invoice ${d.number} (${amount}, ${days(late)} late) and give me the chat message card to send.` });
      } else if (d.due && d.due.slice(0, 10) >= today && Date.parse(d.due) - now.getTime() <= 2 * DAY && nudged === null) {
        out.push({ key: `due:${d.id}`, kind: "invoice_due", rank: 40, open: { sheet: "documents", intent: `find-doc:${d.number}` },
          title: `${d.number} is due ${d.due.slice(0, 10) === today ? "today" : shortDay(d.due.slice(0, 10))}`,
          detail: `${who}, ${amount}. A gentle heads-up now often gets it paid on time.`,
          ask: `Write a gentle heads-up to ${d.contact} at ${who} that invoice ${d.number} (${amount}) is due on ${shortDay(d.due.slice(0, 10))}, and give me the chat message card to send.` });
      }
    } else if (d.needsSignature) {
      const quiet = since(lastEvent(d), now) ?? 0;
      if (quiet < 5) continue;
      out.push({ key: `quiet:${d.id}:${lastEvent(d)}`, kind: "paper_quiet", rank: 60 + Math.min(quiet, 20), open: { sheet: "documents", intent: `find-doc:${d.number}` },
        title: `No reply on the ${kindWord[d.kind]} for ${who}`,
        detail: `${d.number} was sent ${days(quiet)} ago${d.views > 0 ? ` and opened ${d.views} time${d.views === 1 ? "" : "s"}` : " and hasn't been opened"}.`,
        ask: `${d.number}, the ${kindWord[d.kind]} for ${who}, has had no reply for ${days(quiet)}${d.views > 0 ? ` (opened ${d.views} times)` : ""}. Write a short follow-up to ${d.contact} and give me the chat message card to send.` });
    }
  }

  for (const l of f.leads) {
    const age = since(l.addedAt, now);
    if (age === null) continue;
    if (l.stage === "new" && l.source === "Website" && age <= 3) {
      out.push({ key: `enquiry:${l.id}`, kind: "enquiry_new", rank: 88, open: { sheet: "leads" },
        title: `New enquiry from ${l.name}${l.company ? ` (${l.company})` : ""}`,
        detail: `${l.need || "No details"}${l.value ? `, about ${rupees(l.value)}` : ""}. A reply today wins most work.`,
        ask: `A new enquiry came in from ${l.name}${l.company ? ` at ${l.company}` : ""}: "${l.need}". Write a warm first reply I can send them${l.email ? ` by email (${l.email})` : ""}, and suggest what to do next.` });
    } else if ((l.stage === "new" || l.stage === "contacted") && l.quality !== "cold" && age >= 4) {
      out.push({ key: `lead:${l.id}:${l.stage}`, kind: "lead_quiet", rank: 45 + (l.quality === "hot" ? 15 : 0), open: { sheet: "leads" },
        title: `${l.name} is going quiet`,
        detail: `A ${l.quality} lead, still ${l.stage === "new" ? "new" : "at contacted"} after ${days(age)}${l.next ? `. Next step: ${l.next}` : ""}.`,
        ask: `${l.name}${l.company ? ` from ${l.company}` : ""} is a ${l.quality} lead (${l.need}) still ${l.stage} after ${days(age)}. Write a short follow-up I can send and tell me if I should move the lead on.` });
    }
  }

  for (const p of f.projects) {
    if (!p.due || p.status === "completed" || p.status === "on-hold") continue;
    const left = Math.round((Date.parse(`${p.due}T00:00:00+05:30`) - Date.parse(`${today}T00:00:00+05:30`)) / DAY);
    if (left < 0) {
      out.push({ key: `plate:${p.id}:${p.due}`, kind: "project_late", rank: 80, open: { sheet: "projects", intent: `open-project:${p.id}` },
        title: `${p.name} is past its due date`,
        detail: `Was due ${shortDay(p.due)} (${days(-left)} ago), now at ${p.progress}%. Move the date or tell ${p.client}.`,
        ask: `Project ${p.name} for ${p.client} was due ${shortDay(p.due)} and is at ${p.progress}%. Suggest a realistic new due date, and write a short honest update to ${p.client} I can send.` });
    } else if (left <= 7 && p.progress < 70) {
      out.push({ key: `prisk:${p.id}:${p.due}`, kind: "project_risk", rank: 55 + (7 - left) * 3, open: { sheet: "projects", intent: `open-project:${p.id}` },
        title: `${p.name} might slip`,
        detail: `Due ${left === 0 ? "today" : `in ${days(left)}`} (${shortDay(p.due)}) and at ${p.progress}%.`,
        ask: `Project ${p.name} for ${p.client} is due ${shortDay(p.due)} and only at ${p.progress}%. Help me plan the next ${days(Math.max(left, 1))}: what to finish first, and whether to warn ${p.client}.` });
    }
  }

  for (const m of f.meetings) {
    if (m.status !== "scheduled" || indiaDay(new Date(m.start)) !== today || Date.parse(m.start) < now.getTime()) continue;
    out.push({ key: `meet:${m.id}:${m.start}`, kind: "meeting_today", rank: 75, open: { sheet: "meetings" },
      title: `${m.title || "Meeting"} with ${m.client} at ${indiaTime(m.start)}`,
      detail: "Lee can brief you: last meeting, open work and money.",
      ask: `Brief me for my meeting with ${m.client} at ${indiaTime(m.start)} today ("${m.title}"): what we agreed last time, open projects and documents, and money owed.` });
  }

  out.push(...replyItems(f.replies ?? [], now));
  return out.sort((a, b) => b.rank - a.rank).slice(0, MAX_TODAY);
}

/** A small line for the top of the list: "₹1,20,000 waiting on 3 invoices". Empty when nothing's owed. */
export function owedLine(docs: PDoc[], now = new Date()): string {
  const late = docs.filter((d) => d.kind === "invoice" && overdueDays(d, now.toISOString()) > 0);
  if (!late.length) return "";
  const sum = late.reduce((s, d) => s + totalOf(d), 0);
  return `${rupees(sum)} late on ${late.length} invoice${late.length === 1 ? "" : "s"}`;
}
