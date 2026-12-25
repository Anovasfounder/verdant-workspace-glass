import { describe, expect, test } from "bun:test";
import { autopilot, autoSettings, cleanName, plannedReminders, plannedSummary, reminderMail, stillSend, workHours, type AutoFacts, type OutboxRow } from "@/data/lee-autopilot";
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
    expect(autoSettings(undefined)).toEqual({ reminders: "off", summary: true, paused: false });
    expect(autoSettings({ reminders: "weird", summary: false, paused: true })).toEqual({ reminders: "off", summary: false, paused: true });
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
  test("nothing unless Autopilot is on, Lee isn't paused, and it's working hours", () => {
    expect(plannedReminders(facts({ auto: { reminders: "ask" } }), now)).toEqual([]);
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
    expect(m.text).toContain("Friendly reminder: invoice INV-104 (first reminder, to rahul@acme.in)");
  });
  test("the hourly pass: Today list (when on) plus the emails", () => {
    expect(autopilot(facts(), true, now).mails.map((m) => m.kind)).toEqual(["reminder"]);
    expect(autopilot(facts(), false, now).items).toEqual([]);
  });
});
