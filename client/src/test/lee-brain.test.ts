import { describe, expect, test } from "bun:test";
import { brainToday, indiaDay, owedLine, type BrainFacts } from "@/data/lee-brain";
import type { Lead } from "@/data/leads";
import type { PDoc } from "@/data/pipeline";
import { cleanFacts } from "@/server/lee-brain";

// Lee's brain, stage 1: what needs the owner today, from the workspace's own records. No AI.

const now = new Date("2027-01-20T05:00:00Z"); // 10:30 in India
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
const doc = (over: Partial<PDoc>): PDoc => ({
  id: "d1", kind: "invoice", number: "INV-104", title: "Website", client: "Acme Foods", contact: "Rahul Mehta",
  stage: "sent", needsSignature: false, lines: [{ id: "l", label: "Work", amount: 40_000 }], gstRate: 0, terms: [],
  created: ago(20), views: 0, history: [{ at: ago(20), who: "you", text: "Sent" }], ...over,
});
const lead = (over: Partial<Lead>): Lead => ({ id: "l1", name: "Priya", company: "Bloom", need: "A new site", value: 60_000, source: "Website", quality: "warm", stage: "new", next: "", added: "", addedAt: ago(1), ...over });
const facts = (over: Partial<BrainFacts>): BrainFacts => ({ docs: [], leads: [], projects: [], meetings: [], ...over });
const kinds = (f: BrainFacts) => brainToday(f, now).map((i) => i.kind);

describe("money", () => {
  test("a late invoice comes first, with the amount and a ready question for Lee", () => {
    const [i] = brainToday(facts({ docs: [doc({ due: ago(9) })] }), now);
    expect(i).toMatchObject({ kind: "invoice_late", title: "Acme Foods owes ₹40,000", open: { sheet: "documents", intent: "find-doc:INV-104" } });
    expect(i!.detail).toBe("INV-104 is 9 days late; no reminder sent yet.");
    expect(i!.ask).toContain("friendly payment reminder to Rahul Mehta");
    expect(brainToday(facts({ docs: [doc({ due: ago(20) })] }), now)[0]!.ask).toContain("firm but polite");
  });
  test("not when it was reminded in the last 3 days, paid, or still a draft", () => {
    expect(kinds(facts({ docs: [doc({ due: ago(9), reminder: { at: ago(1) } })] }))).toEqual([]);
    expect(kinds(facts({ docs: [doc({ due: ago(9), stage: "paid" })] }))).toEqual([]);
    expect(kinds(facts({ docs: [doc({ due: ago(9), stage: "draft" })] }))).toEqual([]);
  });
  test("a new reminder makes it a new situation (a dismissed card can come back)", () => {
    const a = brainToday(facts({ docs: [doc({ due: ago(9) })] }), now)[0]!.key;
    const b = brainToday(facts({ docs: [doc({ due: ago(9), reminder: { at: ago(5) } })] }), now)[0]!.key;
    expect(a).not.toBe(b);
  });
  test("a client saying they paid outranks everything, and asks to check, not chase", () => {
    const list = brainToday(facts({ docs: [doc({ id: "d2", number: "INV-105", due: ago(30) }), doc({ due: ago(9), claim: { at: ago(0), via: "upi", ref: "UTR123" } })] }), now);
    expect(list.map((i) => i.kind)).toEqual(["payment_claimed", "invoice_late"]);
    expect(list[0]).toMatchObject({ title: "Acme Foods says INV-104 is paid", ask: null });
  });
  test("due within two days: a heads-up; the total late shows in one line", () => {
    expect(kinds(facts({ docs: [doc({ due: new Date(now.getTime() + 86_400_000).toISOString().slice(0, 10) })] }))).toEqual(["invoice_due"]);
    expect(owedLine([doc({ due: ago(3) }), doc({ id: "x", due: ago(1) })], now)).toBe("₹80,000 late on 2 invoices");
    expect(owedLine([], now)).toBe("");
  });
});

describe("papers, leads, projects, meetings", () => {
  test("a proposal with no reply for 5+ days", () => {
    const p = doc({ kind: "proposal", number: "PRO-012", needsSignature: true, views: 2, history: [{ at: ago(6), who: "you", text: "Sent" }] });
    expect(brainToday(facts({ docs: [p] }), now)[0]).toMatchObject({ kind: "paper_quiet", detail: "PRO-012 was sent 6 days ago and opened 2 times." });
    expect(kinds(facts({ docs: [{ ...p, history: [{ at: ago(2), who: "client", text: "Viewed" }] }] }))).toEqual([]);
  });
  test("a website enquiry from the last 3 days; a warm lead quiet for 4+ days; cold ones are left alone", () => {
    expect(kinds(facts({ leads: [lead({})] }))).toEqual(["enquiry_new"]);
    expect(kinds(facts({ leads: [lead({ source: "Referral", addedAt: ago(5) })] }))).toEqual(["lead_quiet"]);
    expect(kinds(facts({ leads: [lead({ source: "Referral", addedAt: ago(5), quality: "cold" })] }))).toEqual([]);
  });
  test("a project past due, or due within a week and under 70%", () => {
    const p = { id: "p1", name: "Bloom site", client: "Bloom", status: "active" as const, progress: 40 };
    expect(brainToday(facts({ projects: [{ ...p, due: "2027-01-17" }] }), now)[0]).toMatchObject({ kind: "project_late", detail: expect.stringContaining("3 days ago") });
    expect(kinds(facts({ projects: [{ ...p, due: "2027-01-23" }] }))).toEqual(["project_risk"]);
    expect(kinds(facts({ projects: [{ ...p, due: "2027-01-23", progress: 90 }] }))).toEqual([]);
    expect(kinds(facts({ projects: [{ ...p, due: "2027-01-17", status: "completed" }] }))).toEqual([]);
  });
  test("a meeting later today, in India time", () => {
    const m = { id: "m1", client: "Acme Foods", title: "Kick-off", start: "2027-01-20T09:30:00Z", status: "scheduled" };
    expect(brainToday(facts({ meetings: [m] }), now)[0]).toMatchObject({ kind: "meeting_today", title: "Kick-off with Acme Foods at 15:00" });
    expect(kinds(facts({ meetings: [{ ...m, start: "2027-01-20T03:00:00Z" }] }))).toEqual([]); // already started
    expect(indiaDay(new Date("2027-01-20T20:00:00Z"))).toBe("2027-01-21");
  });
  test("at most 8, most urgent first", () => {
    const docs = Array.from({ length: 12 }, (_, i) => doc({ id: `d${i}`, number: `INV-${i}`, due: ago(i + 1) }));
    const list = brainToday(facts({ docs }), now);
    expect(list).toHaveLength(8);
    expect(list[0]!.title).toBe("Acme Foods owes ₹40,000");
    expect(list[0]!.detail).toContain("12 days late");
  });
});

describe("cleanFacts", () => {
  test("drops anything that isn't shaped like a record instead of failing", () => {
    expect(cleanFacts({ docs: [null, 3, { number: "x" }, doc({})], leads: "no", projects: [{ id: "p" }] })).toEqual({ docs: [doc({})], leads: [], projects: [{ id: "p" }] as never, meetings: [], replies: [] });
    expect(cleanFacts(null)).toEqual({ docs: [], leads: [], projects: [], meetings: [], replies: [] });
  });
});
