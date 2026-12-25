// Lee reads client replies (stage 4 of the autonomous Lee). Lee's emails to clients reply to
// lee+<outbox id>@<LEE_REPLY_DOMAIN>; the server (src/server/lee-inbound.ts) forwards each reply to
// the owner and keeps only what Lee understood: a verdict, maybe a date, a one-line summary.
// These pure rules decide what that means for Lee's next emails and the owner's Today list.
// Tested in lee-replies.test.ts.
import type { TodayItem } from "./lee-brain";

export const VERDICTS = ["paid", "will_pay", "yes", "question", "reschedule", "no", "other", "auto"] as const;
export type Verdict = (typeof VERDICTS)[number];
export type ReplyKind = "reminder" | "enquiry" | "paper" | "meeting" | "review" | "direct";
export type Reply = { kind: ReplyKind; ref: string; verdict: Verdict; until: string | null; summary: string; client: string | null; at: string };

const DAY = 86_400_000;

/** The reply address of one email Lee sent. */
export const replyAddress = (outboxId: string, domain: string) => `lee+${outboxId.replace(/-/g, "").toLowerCase()}@${domain}`;

/** Which of Lee's emails a received email answers, from the addresses it was sent to. */
export function outboxIdFrom(addresses: string[], domain: string): string | null {
  const d = domain.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(?:^|<|\\s)lee\\+([0-9a-f]{32})@${d}(?:>|\\s|$)`, "i");
  for (const a of addresses) {
    const m = re.exec(a.trim());
    if (m) {
      const h = m[1]!.toLowerCase();
      return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
    }
  }
  return null;
}

/** An auto-reply (out of office, mailer) that Lee shouldn't read as an answer. */
export function isAutoReply(headers: Record<string, string> | null | undefined, subject: string): boolean {
  const h = Object.fromEntries(Object.entries(headers ?? {}).map(([k, v]) => [k.toLowerCase(), String(v).toLowerCase()]));
  if (h["auto-submitted"] && h["auto-submitted"] !== "no") return true;
  if (h["x-autoreply"] || h["x-autorespond"] || /^(bulk|junk|auto_reply|list)$/.test(h["precedence"] ?? "")) return true;
  return /^(auto(matic)?[ -]?reply|out of (the )?office|away from|undeliverable|delivery status notification)/i.test(subject.trim());
}

/** The new part of a reply: quoted history ("> …", "On … wrote:", forwarded blocks) cut off, at most 3,000 characters. */
export function newPart(text: string): string {
  const out: string[] = [];
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    if (/^\s*>/.test(line)) break;
    if (/^\s*On .{4,200}wrote:\s*$/i.test(line) || /^-{2,}\s*(Original|Forwarded) Message/i.test(line) || /^\s*From:\s.+/.test(line) && out.length > 0) break;
    out.push(line);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 3000);
}

/** A cheap first guess, used when the AI can't answer: only clear words count, else "other". */
export function guessVerdict(text: string): Verdict {
  const t = text.toLowerCase();
  if (/\b(already (paid|transferred|sent)|have paid|has been paid|payment (is )?(done|made|sent|completed)|paid (it|today|yesterday|the invoice)|transferred (it|the amount|today|yesterday))\b/.test(t)) return "paid";
  if (/\b(will (pay|transfer|clear)|pay (it )?(by|on|next|this)|payment (by|on|next))\b/.test(t)) return "will_pay";
  if (/\b(reschedule|move (the|our) (call|meeting)|another time|can we do .{0,20}(instead|later))\b/.test(t)) return "reschedule";
  if (/\b(not interested|no longer|going with (someone|another)|cancel( the project)?|we'?ll pass|not (going ahead|moving forward))\b/.test(t)) return "no";
  if (/\b(looks good|let'?s (go|do it|proceed)|approved|go ahead|happy to proceed|we'?re in)\b/.test(t)) return "yes";
  if (t.includes("?")) return "question";
  return "other";
}

/** What Lee does with each kind of email after the client answered it. */
export function holdsChasing(replies: Reply[], kind: ReplyKind, ref: string, now: Date): boolean {
  const mine = replies.filter((r) => r.kind === kind && r.ref === ref && r.verdict !== "auto").sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const last = mine[0];
  if (!last) return false;
  const age = now.getTime() - Date.parse(last.at);
  switch (last.verdict) {
    case "paid": case "yes": case "no": return true; // the owner takes it from here
    case "will_pay": {
      // Wait until the day after the date they gave (or a week when they gave none).
      const until = last.until ? Date.parse(`${last.until}T23:59:59+05:30`) : Date.parse(last.at) + 7 * DAY;
      return now.getTime() < until + DAY;
    }
    default: return age < 7 * DAY; // a question, a reschedule or anything else: the owner answers; Lee waits a week
  }
}

const what: Record<ReplyKind, string> = { reminder: "invoice", enquiry: "enquiry", paper: "proposal", meeting: "meeting", review: "review request", direct: "email you sent" };

/** Replies from the last 3 days that need the owner, for the Today list. */
export function replyItems(replies: Reply[], now: Date): TodayItem[] {
  const out: TodayItem[] = [];
  for (const r of replies) {
    if (r.verdict === "auto" || now.getTime() - Date.parse(r.at) > 3 * DAY) continue;
    const who = r.client || "A client";
    const title =
      r.verdict === "paid" ? `${who} says they paid` :
      r.verdict === "will_pay" ? `${who} will pay${r.until ? ` by ${new Date(`${r.until}T12:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}` : " soon"}` :
      r.verdict === "yes" ? `${who} said yes` :
      r.verdict === "reschedule" ? `${who} wants to move the meeting` :
      r.verdict === "no" ? `${who} said no` :
      r.verdict === "question" ? `${who} asked something` : `${who} replied`;
    const rank = r.verdict === "paid" ? 135 : r.verdict === "yes" ? 125 : r.verdict === "question" || r.verdict === "reschedule" ? 120 : 95;
    out.push({
      key: `reply:${r.kind}:${r.ref}:${r.at}`, kind: "client_replied", rank, title,
      detail: `${r.summary} (about the ${what[r.kind]}; the reply is in your email.)`,
      ask: r.verdict === "paid" ? `${who} says they paid. How do I check and mark the invoice paid?` :
        r.verdict === "reschedule" ? `${who} wants to move our meeting. Help me move it.` :
        r.verdict === "question" ? `${who} asked: "${r.summary}". Help me write a reply.` : null,
      open: r.kind === "reminder" || r.kind === "paper" ? { sheet: "documents" } : r.kind === "meeting" ? { sheet: "meetings" } : r.kind === "enquiry" ? { sheet: "leads" } : r.kind === "direct" ? { sheet: "clients" } : { sheet: "marketing" },
    });
  }
  return out;
}
