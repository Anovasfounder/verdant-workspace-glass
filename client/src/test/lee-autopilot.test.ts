import { describe, expect, test } from "bun:test";
import { autopilot, autoSettings, cleanName, enquiryEmail, firstName, plannedClientMails, plannedReminders, plannedSummary, reminderMail, stillSend, workHours, type AutoFacts, type OutboxRow } from "@/data/lee-autopilot";
import type { PDoc } from "@/data/pipeline";

// Stage 2: what Lee emails on his own. Clients only on Autopilot, within limits; the owner a summary.

const now = new Date("2027-01-20T05:30:00Z"); // Wednesday 11:00 in India
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
const inv = (over: Partial<PDoc> = {}): PDoc => ({
  id: "d1", clientId: "c1", kind: "invoice", number: "INV-104", title: "Website", client: "Acme Foods", contact: "Rahul Mehta",
  stage: "sent", needsSignature: false, lines: [{ id: "l", label: "Work", amount: 40_000 }], gstRate: 0, terms: [],
  created: ago(30), due: ago(4).slice(0, 10), views: 0, history: [], ...over,
});
const facts = (over: Partial<AutoFacts> = {}): AutoFacts => ({
  docs: [inv()], leads: [], projects: [], meetings: [],
  auto: { reminders: "auto" }, off: [], studio: "Pixel & Co", ownerEmail: "owner@pixel.in",
  clients: [{ id: "c1", name: "Rahul Mehta", company: "Acme Foods", email: "rahul@acme.in" }], outbox: [], ...over,
});
const row = (over: Partial<OutboxRow>): OutboxRow => ({ kind: "reminder", ref: "d1", step: 1, to: "rahul@acme.in", status: "sent", created: ago(1), ...over });

describe("settings", () => {
  test("reminders start off, the summary on, never paused", () => {
    const off = { reminders: "off", enquiries: "off", papers: "off", meetings: "off", reviews: "off" };
    expect(autoSettings(undefined)).toEqual({ ...off, summary: true, paused: false } as never);
    expect(autoSettings({ reminders: "weird", papers: "ask", summary: false, paused: true })).toEqual({ ...off, papers: "ask", summary: false, paused: true } as never);
  });
  test("working hours are 9 to 7 India time, not Sundays", () => {
    expect(workHours(now)).toBe(true);
    expect(workHours(new Date("2027-01-20T14:00:00Z"))).toBe(false); // 19:30
    expect(workHours(new Date("2027-01-24T05:30:00Z"))).toBe(false); // Sunday
  });
});

describe("payment reminders", () => {
  test("a 4-day-late invoice gets the friendly first email, held 10 minutes", () => {
    const [m] = plannedReminders(facts(), now);
    expect(m).toMatchObject({ kind: "reminder", ref: "d1", step: 1, to: "rahul@acme.in", client: "Acme Foods", subject: "Friendly reminder: invoice INV-104 from Pixel & Co" });
    expect(Date.parse(m!.sendAfter) - now.getTime()).toBe(10 * 60_000);
    expect(m!.text).toContain("Hi Rahul,");
    expect(m!.text).toContain("₹40,000");
    expect(m!.text).toContain("If you've already paid, just reply");
  });
  test("10 and 20 days late move up the ladder; a step is never sent twice", () => {
    expect(plannedReminders(facts({ docs: [inv({ due: ago(11).slice(0, 10) })], outbox: [row({ created: ago(8) })] }), now)[0]).toMatchObject({ step: 2, subject: "Invoice INV-104 is 11 days overdue" });
    expect(plannedReminders(facts({ docs: [inv({ due: ago(21).slice(0, 10) })], outbox: [row({ step: 2, created: ago(10) })] }), now)[0]!.subject).toBe("Final reminder: invoice INV-104");
    expect(plannedReminders(facts({ docs: [inv({ due: ago(30).slice(0, 10) })], outbox: [row({ step: 3, created: ago(10) })] }), now)).toEqual([]);
    expect(plannedReminders(facts({ outbox: [row({ step: 1, created: ago(8) })] }), now)).toEqual([]);
  });
  test("nothing when off, paused or outside working hours; Ask me holds it for the owner's Send", () => {
    expect(plannedReminders(facts({ auto: { reminders: "off" } }), now)).toEqual([]);
    expect(plannedReminders(facts({ auto: { reminders: "ask" } }), now)[0]).toMatchObject({ step: 1, hold: true });
    expect(plannedReminders(facts(), now)[0]!.hold).toBe(false);
    expect(plannedReminders(facts({ outbox: [row({ status: "held", created: ago(1) })] }), now)).toEqual([]);
    expect(plannedReminders(facts({ auto: { reminders: "auto", paused: true } }), now)).toEqual([]);
    expect(plannedReminders(facts(), new Date("2027-01-20T15:00:00Z"))).toEqual([]);
  });
  test("never for paid, claimed, not-yet-late, or email-less clients, or when the owner stopped one", () => {
    expect(plannedReminders(facts({ docs: [inv({ stage: "paid" })] }), now)).toEqual([]);
    expect(plannedReminders(facts({ docs: [inv({ claim: { at: ago(0), via: "upi" } })] }), now)).toEqual([]);
    expect(plannedReminders(facts({ docs: [inv({ due: ago(1).slice(0, 10) })] }), now)).toEqual([]);
    expect(plannedReminders(facts({ clients: [{ id: "c1", name: "R", company: "Acme", email: "" }] }), now)).toEqual([]);
    expect(plannedReminders(facts({ docs: [inv({ due: ago(11).slice(0, 10) })], outbox: [row({ status: "stopped", created: ago(8) })] }), now)).toEqual([]);
    expect(plannedReminders(facts({ docs: [inv({ reminder: { at: ago(1) } })] }), now)).toEqual([]);
  });
  test("one email per client a week, and 10 a day in all", () => {
    const two = [inv(), inv({ id: "d2", number: "INV-105" })];
    expect(plannedReminders(facts({ docs: two }), now)).toHaveLength(1);
    expect(plannedReminders(facts({ docs: [inv({ id: "d2" })], outbox: [row({ ref: "d9", created: ago(3) })] }), now)).toEqual([]);
    const many = Array.from({ length: 14 }, (_, i) => inv({ id: `d${i}`, clientId: `c${i}` }));
    const clients = many.map((_, i) => ({ id: `c${i}`, name: `N${i}`, company: `Co${i}`, email: `c${i}@x.in` }));
    expect(plannedReminders(facts({ docs: many, clients }), now)).toHaveLength(10);
    expect(plannedReminders(facts({ docs: many, clients, outbox: [row({ ref: "z", to: "z@z.in", created: now.toISOString() })] }), now)).toHaveLength(9);
  });
  test("checked again right before sending", () => {
    const r = row({ status: "sending" });
    expect(stillSend(r, facts(), now)).toBe(true);
    expect(stillSend(r, facts({ docs: [inv({ stage: "paid" })] }), now)).toBe(false);
    expect(stillSend(r, facts({ auto: { reminders: "auto", paused: true } }), now)).toBe(false);
    expect(stillSend(r, facts({ auto: { reminders: "off" } }), now)).toBe(false);
  });
  test("the studio name can't break the email headers", () => {
    expect(cleanName('Evil"\r\nBcc: x@y.z <a>')).toBe("Evil Bcc: x@y.z a");
    expect(cleanName("")).toBe("Your studio");
    expect(reminderMail(inv(), 3, 25, "Pixel").text).toContain("has been overdue since");
  });
});

describe("morning summary", () => {
  const items = [{ key: "k", kind: "invoice_late" as const, rank: 99, title: "Acme Foods owes ₹40,000", detail: "INV-104 is 4 days late.", ask: null }];
  const morning = new Date("2027-01-20T03:00:00Z"); // 8:30 in India
  test("once a morning, to the owner, only with something to say", () => {
    const m = plannedSummary(facts(), items, morning)!;
    expect(m).toMatchObject({ kind: "summary", ref: "2027-01-20", to: "owner@pixel.in" });
    expect(m.subject).toContain("Today: 1 thing needs you");
    expect(m.text).toContain("• Acme Foods owes ₹40,000: INV-104 is 4 days late.");
    expect(plannedSummary(facts({ outbox: [row({ kind: "summary", ref: "2027-01-20", step: 0 })] }), items, morning)).toBeNull();
    expect(plannedSummary(facts(), [], morning)).toBeNull();
    expect(plannedSummary(facts(), items, now)).toBeNull(); // 11:00 is too late
    expect(plannedSummary(facts({ auto: { summary: false } }), items, morning)).toBeNull();
    expect(plannedSummary(facts({ ownerEmail: null }), items, morning)).toBeNull();
  });
  test("lists what Lee emailed since yesterday", () => {
    const m = plannedSummary(facts({ outbox: [row({ subject: "Friendly reminder: invoice INV-104", created: ago(0.3) })] }), [], morning)!;
    expect(m.text).toContain("Friendly reminder: invoice INV-104 (first payment reminder, to rahul@acme.in)");
  });
  test("the hourly pass: Today list (when on) plus the emails", () => {
    expect(autopilot(facts(), true, now).mails.map((m) => m.kind)).toEqual(["reminder"]);
    expect(autopilot(facts(), false, now).items).toEqual([]);
  });
});

describe("follow-ups (stage 3)", () => {
  const all = { reminders: "off", enquiries: "auto", papers: "auto", meetings: "auto", reviews: "auto" };
  const kinds = (f: AutoFacts, at = now) => plannedClientMails(f, at).map((m) => `${m.kind}:${m.step}`);
  const lead = { id: "web-1", name: "Riya <a href=x>", company: "—", need: "Logo", value: 0, source: "Website" as const, quality: "warm" as const,
    stage: "new" as const, next: "", added: "", note: "Contact: riya@mail.in", addedAt: ago(0.01) };

  test("a new website enquiry with an email gets thanked at once, greeted safely, once per address", () => {
    const [m] = plannedClientMails(facts({ auto: all, docs: [], leads: [lead] }), now);
    expect(m).toMatchObject({ kind: "enquiry", ref: "web-1", to: "riya@mail.in", client: "Riya <a href=x>", sendAfter: now.toISOString() });
    expect(m!.text.startsWith("Hi Riya,")).toBe(true);
    expect(m!.text).not.toContain("Logo"); // never echoes what a stranger typed
    expect(firstName("<script>")).toBe("there");
    expect(enquiryEmail("Contact: +91 98765 43210")).toBeNull();
    expect(kinds(facts({ auto: all, docs: [], leads: [{ ...lead, note: "Contact: 9876543210" }] }))).toEqual([]);
    expect(kinds(facts({ auto: all, docs: [], leads: [lead], outbox: [row({ kind: "enquiry", ref: "web-0", to: "riya@mail.in", created: ago(5) })] }))).toEqual([]);
    expect(kinds(facts({ auto: all, docs: [], leads: [{ ...lead, addedAt: ago(2) }] }))).toEqual([]);
    expect(kinds(facts({ auto: all, docs: [], leads: [lead] }), new Date("2027-01-20T18:00:00Z"))).toEqual([]); // 23:30
  });
  test("a proposal with no answer is nudged on day 5 and 12, never after signing", () => {
    const prop = inv({ id: "p1", kind: "proposal", number: "PRO-7", title: "Rebrand", created: ago(6), due: undefined as never, history: [{ at: ago(6), who: "studio", text: "Sent to Rahul" }] } as never);
    const [m] = plannedClientMails(facts({ auto: all, docs: [prop] }), now);
    expect(m).toMatchObject({ kind: "paper", step: 1, subject: "Following up on the proposal PRO-7" });
    expect(kinds(facts({ auto: all, docs: [{ ...prop, history: [{ at: ago(13), who: "studio", text: "Sent" }] }], outbox: [row({ kind: "paper", ref: "p1", created: ago(8) })] }))).toEqual(["paper:2"]);
    expect(kinds(facts({ auto: all, docs: [{ ...prop, stage: "signed" }] }))).toEqual([]);
    expect(kinds(facts({ auto: all, docs: [{ ...prop, history: [{ at: ago(3), who: "studio", text: "Sent" }] }] }))).toEqual([]);
  });
  test("tomorrow's meeting gets a reminder with the time and link; a moved meeting gets a new one", () => {
    const start = "2027-01-21T09:30:00.000Z"; // 15:00 India, tomorrow
    const meet = { id: "m1", clientId: "c1", client: "Acme Foods", title: "Kick-off", start, status: "scheduled", link: "https://meet.google.com/abc" };
    const [m] = plannedClientMails(facts({ auto: all, docs: [], meetings: [meet] }), now);
    expect(m).toMatchObject({ kind: "meeting", ref: `m1@${start}` });
    expect(m!.text).toContain("3:00 pm (India time)");
    expect(m!.text).toContain("Join here: https://meet.google.com/abc");
    const sent = row({ kind: "meeting", ref: `m1@${start}`, created: ago(0.1) });
    expect(kinds(facts({ auto: all, docs: [], meetings: [meet], outbox: [sent] }))).toEqual([]);
    expect(kinds(facts({ auto: all, docs: [], meetings: [{ ...meet, start: "2027-01-21T10:30:00.000Z" }], outbox: [sent] }))).toEqual(["meeting:1"]);
    expect(stillSend({ ...sent, status: "sending" }, facts({ auto: all, meetings: [{ ...meet, status: "cancelled" }] }), now)).toBe(false);
    expect(kinds(facts({ auto: all, docs: [], meetings: [{ ...meet, start: "2027-01-23T09:30:00.000Z" }] }))).toEqual([]);
  });
  test("a review is asked 3 days after completion, never twice, never after one was written", () => {
    const done = [{ id: "pr1", name: "the website", clientId: "c1", at: ago(4) }];
    const [m] = plannedClientMails(facts({ auto: all, docs: [], done }), now);
    expect(m).toMatchObject({ kind: "review", ref: "pr1" });
    expect(m!.text).toContain("{{review_link}}");
    expect(kinds(facts({ auto: all, docs: [], done, reviewed: ["c1"] }))).toEqual([]);
    expect(kinds(facts({ auto: all, docs: [], done: [{ ...done[0]!, at: ago(1) }] }))).toEqual([]);
    expect(kinds(facts({ auto: all, docs: [], done, outbox: [row({ kind: "review", ref: "pr0", created: ago(30) })] }))).toEqual([]);
  });
  test("enquiry replies and meeting reminders skip the weekly limit; chasing emails share it", () => {
    const done = [{ id: "pr1", name: "the website", clientId: "c1", at: ago(4) }];
    const start = "2027-01-21T09:30:00.000Z";
    const out = kinds(facts({ auto: { ...all, reminders: "auto" }, done, meetings: [{ id: "m1", clientId: "c1", client: "A", title: "", start, status: "scheduled" }] }));
    expect(out).toEqual(["meeting:1", "reminder:1"]);
  });
});

describe("sending now, by hand", () => {
  const night = new Date("2027-01-20T17:30:00Z"); // 23:00 in India
  test("an email the owner wrote in chat always goes", () => {
    expect(stillSend(row({ kind: "direct", ref: "x", step: 0, status: "sending" }), facts({ auto: { paused: true } }), night)).toBe(true);
  });
  test("Send now skips the hours, Pause and the switch, but not whether it's still needed", () => {
    const r = row({ status: "sending", created: ago(0) });
    expect(stillSend(r, facts(), night)).toBe(false);
    expect(stillSend(r, facts(), night, true)).toBe(true);
    expect(stillSend(r, facts({ auto: { reminders: "off", paused: true } }), night, true)).toBe(true);
    expect(stillSend(r, facts({ docs: [inv({ stage: "paid" })] }), night, true)).toBe(false);
  });
});
