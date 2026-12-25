import { describe, expect, test } from "bun:test";
import { createHmac } from "node:crypto";
import { guessVerdict, holdsChasing, isAutoReply, newPart, outboxIdFrom, replyAddress, replyItems, type Reply } from "@/data/lee-replies";
import { plannedClientMails, stillSend, type AutoFacts } from "@/data/lee-autopilot";
import { addressOf, verifyWebhook } from "@/server/lee-inbound";
import type { PDoc } from "@/data/pipeline";

// Stage 4: Lee reads what clients answer to his emails.
const now = new Date("2027-01-20T05:30:00Z"); // Wednesday 11:00 India
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
const id = "3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b";
const reply = (over: Partial<Reply> = {}): Reply => ({ kind: "reminder", ref: "d1", verdict: "paid", until: null, summary: "Paid via UPI yesterday.", client: "Acme Foods", at: ago(0.1), ...over });

describe("reply addresses", () => {
  test("each email's reply address leads back to it, and nothing else does", () => {
    const a = replyAddress(id, "reply.quicklee.pro");
    expect(a).toBe("lee+3f2b8c1e9a4d4e6f8b2a1c3d5e7f9a0b@reply.quicklee.pro");
    expect(outboxIdFrom([`"Lee" <${a}>`], "reply.quicklee.pro")).toBe(id);
    expect(outboxIdFrom([a.toUpperCase()], "reply.quicklee.pro")).toBe(id);
    expect(outboxIdFrom(["lee+3f2b8c1e9a4d4e6f8b2a1c3d5e7f9a0b@reply.quicklee.pro.evil.com"], "reply.quicklee.pro")).toBeNull();
    expect(outboxIdFrom(["lee+short@reply.quicklee.pro", "someone@quicklee.pro"], "reply.quicklee.pro")).toBeNull();
    expect(addressOf("Rahul Mehta <Rahul@Acme.in>")).toBe("rahul@acme.in");
  });
});

describe("reading a reply", () => {
  test("only the new part counts, not the quoted email under it", () => {
    expect(newPart("Paid it today.\n\nOn Tue, 19 Jan 2027 at 11:00, Pixel <lee@quicklee.pro> wrote:\n> Friendly reminder")).toBe("Paid it today.");
    expect(newPart("Thanks!\n> old")).toBe("Thanks!");
    expect(newPart("x".repeat(5000))).toHaveLength(3000);
  });
  test("clear words give a first guess when the AI can't answer", () => {
    expect(guessVerdict("Hi, I already paid this yesterday via UPI")).toBe("paid");
    expect(guessVerdict("Will pay by Friday, sorry for the delay")).toBe("will_pay");
    expect(guessVerdict("Can we reschedule to Thursday?")).toBe("reschedule");
    expect(guessVerdict("We're going with someone else, thanks")).toBe("no");
    expect(guessVerdict("Looks good, let's go ahead")).toBe("yes");
    expect(guessVerdict("Is GST included?")).toBe("question");
    expect(guessVerdict("Thanks")).toBe("other");
  });
  test("out-of-office and mailer answers are spotted", () => {
    expect(isAutoReply({ "Auto-Submitted": "auto-replied" }, "Re: invoice")).toBe(true);
    expect(isAutoReply({}, "Out of Office: back Monday")).toBe(true);
    expect(isAutoReply({ "Auto-Submitted": "no" }, "Re: Friendly reminder")).toBe(false);
  });
});

describe("what a reply changes", () => {
  test("paid, yes and no stop the chasing; will-pay waits for the date; a question waits a week", () => {
    expect(holdsChasing([reply()], "reminder", "d1", now)).toBe(true);
    expect(holdsChasing([reply()], "reminder", "d2", now)).toBe(false);
    expect(holdsChasing([reply({ verdict: "will_pay", until: "2027-01-22" })], "reminder", "d1", now)).toBe(true);
    expect(holdsChasing([reply({ verdict: "will_pay", until: "2027-01-22" })], "reminder", "d1", new Date("2027-01-24T05:30:00Z"))).toBe(false);
    expect(holdsChasing([reply({ verdict: "question", at: ago(3) })], "reminder", "d1", now)).toBe(true);
    expect(holdsChasing([reply({ verdict: "question", at: ago(8) })], "reminder", "d1", now)).toBe(false);
    expect(holdsChasing([reply({ verdict: "auto" })], "reminder", "d1", now)).toBe(false);
  });
  test("Lee doesn't send the next reminder to a client who said they paid", () => {
    const inv = { id: "d1", clientId: "c1", kind: "invoice", number: "INV-104", title: "Website", client: "Acme Foods", contact: "Rahul Mehta", stage: "sent",
      needsSignature: false, lines: [{ id: "l", label: "Work", amount: 40_000 }], gstRate: 0, terms: [], created: ago(30), due: ago(12).slice(0, 10), views: 0, history: [] } as unknown as PDoc;
    const f = (replies: Reply[]): AutoFacts => ({ docs: [inv], leads: [], projects: [], meetings: [], auto: { reminders: "auto" }, off: [], studio: "Pixel", ownerEmail: "o@p.in",
      clients: [{ id: "c1", name: "Rahul", company: "Acme Foods", email: "rahul@acme.in" }], replies,
      outbox: [{ kind: "reminder", ref: "d1", step: 1, to: "rahul@acme.in", status: "sent", created: ago(9) }] });
    expect(plannedClientMails(f([]), now).map((m) => m.step)).toEqual([2]);
    expect(plannedClientMails(f([reply()]), now)).toEqual([]);
    expect(stillSend({ kind: "reminder", ref: "d1", step: 2, to: "rahul@acme.in", status: "sending", created: ago(0) }, f([reply()]), now)).toBe(false);
  });
  test("the owner sees it at the top of Today for 3 days", () => {
    const [i] = replyItems([reply()], now);
    expect(i).toMatchObject({ kind: "client_replied", title: "Acme Foods says they paid", rank: 135 });
    expect(i!.detail).toContain("Paid via UPI yesterday.");
    expect(replyItems([reply({ verdict: "will_pay", until: "2027-01-22" })], now)[0]!.title).toBe("Acme Foods will pay by 22 Jan");
    expect(replyItems([reply({ at: ago(4) })], now)).toEqual([]);
    expect(replyItems([reply({ verdict: "auto" })], now)).toEqual([]);
  });
});

describe("webhook signatures", () => {
  const secret = `whsec_${Buffer.from("0123456789abcdef0123456789abcdef").toString("base64")}`;
  const sign = (body: string, ts: number, msgId = "msg_1") =>
    `v1,${createHmac("sha256", Buffer.from(secret.slice(6), "base64")).update(`${msgId}.${ts}.${body}`).digest("base64")}`;
  const body = '{"type":"email.received"}';
  const ts = Math.floor(now.getTime() / 1000);
  test("accepts Resend's signature, refuses a changed body, an old delivery or another secret", () => {
    expect(verifyWebhook(body, { id: "msg_1", timestamp: String(ts), signature: `v1,bad ${sign(body, ts)}` }, secret, now.getTime())).toBe(true);
    expect(verifyWebhook(`${body} `, { id: "msg_1", timestamp: String(ts), signature: sign(body, ts) }, secret, now.getTime())).toBe(false);
    expect(verifyWebhook(body, { id: "msg_1", timestamp: String(ts - 600), signature: sign(body, ts - 600) }, secret, now.getTime())).toBe(false);
    expect(verifyWebhook(body, { id: "msg_1", timestamp: String(ts), signature: sign(body, ts) }, "whsec_b3RoZXI=", now.getTime())).toBe(false);
    expect(verifyWebhook(body, { id: null, timestamp: String(ts), signature: sign(body, ts) }, secret, now.getTime())).toBe(false);
  });
});
