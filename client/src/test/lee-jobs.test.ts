import { describe, expect, test } from "bun:test";
import type { ClientProfile } from "@/data/clients";
import { checkText, dueAt, dueJobs, dueOk, stillNeeded, type LeeJob } from "@/data/lee-jobs";
import type { Lead } from "@/data/leads";
import type { PDoc } from "@/data/pipeline";
import { prepareLater, type RawLater } from "@/lib/lee-later";

// Step 4: jobs for later. Saved once confirmed; on the day, re-checked, then shown to confirm.

const now = new Date("2027-01-10T06:00:00Z");
const doc = (number: string, stage: PDoc["stage"]) => ({ id: number, number, kind: "invoice", stage }) as PDoc;
const lead = { id: "l1", name: "Priya", stage: "contacted" } as Lead;
const world = { docs: [doc("INV-104", "sent")], leads: [lead], projects: [{ id: "p1", status: "review" as const }] };
const due = new Date("2027-01-09T04:30:00Z");

describe("when", () => {
  test("a day and time are India time; no time means 10:00", () => {
    expect(dueAt("2027-01-15")!.toISOString()).toBe("2027-01-15T04:30:00.000Z");
    expect(dueAt("2027-01-15", "15:30")!.toISOString()).toBe("2027-01-15T10:00:00.000Z");
    expect(dueAt("15/01/2027")).toBeNull();
  });
  test("only from now up to a year ahead", () => {
    expect(dueOk(new Date("2027-01-15T00:00:00Z"), now)).toBe(true);
    expect(dueOk(new Date("2027-01-09T00:00:00Z"), now)).toBe(false);
    expect(dueOk(new Date("2028-02-01T00:00:00Z"), now)).toBe(false);
  });
});

describe("stillNeeded", () => {
  test("an unpaid invoice still needs chasing; a paid or cancelled one doesn't", () => {
    expect(stillNeeded({ kind: "unpaid", doc: "INV-104" }, world, due, now)).toEqual({ do: true });
    expect(stillNeeded({ kind: "unpaid", doc: "INV-104" }, { ...world, docs: [doc("INV-104", "paid")] }, due, now)).toEqual({ skip: "INV-104 was paid." });
    expect(stillNeeded({ kind: "unpaid", doc: "INV-104" }, { ...world, docs: [doc("INV-104", "void")] }, due, now)).toEqual({ skip: "INV-104 was cancelled." });
  });
  test("a lead or project that moved on is skipped, saying where it is now", () => {
    expect(stillNeeded({ kind: "lead_stage", leadId: "l1", stage: "contacted", name: "Priya" }, world, due, now)).toEqual({ do: true });
    expect(stillNeeded({ kind: "lead_stage", leadId: "l1", stage: "new", name: "Priya" }, world, due, now)).toEqual({ skip: "Priya moved on to contacted." });
    expect(stillNeeded({ kind: "project_status", projectId: "p1", status: "active", name: "Site" }, world, due, now)).toEqual({ skip: "Site is in review now." });
  });
  test("something not found yet waits (still loading), until two weeks past due", () => {
    const missing = { kind: "unpaid" as const, doc: "INV-999" };
    expect(stillNeeded(missing, world, due, now)).toEqual({ wait: true });
    expect(stillNeeded(missing, { docs: [], leads: [], projects: [] }, due, new Date("2027-01-30T00:00:00Z"))).toEqual({ skip: "INV-999 isn't in your documents any more." });
  });
  test("cards and the list say the condition in words", () => {
    expect(checkText({ kind: "unpaid", doc: "INV-104" })).toBe("if INV-104 is still unpaid");
    expect(checkText({ kind: "project_status", projectId: "p1", status: "on-hold", name: "Site" })).toBe("if Site is still on hold");
    expect(checkText({ kind: "none" })).toBe("");
  });
  test("only waiting jobs that are due, oldest first", () => {
    const j = (id: string, d: string, status: LeeJob["status"] = "waiting") => ({ id, due: d, status }) as LeeJob;
    expect(dueJobs([j("b", "2027-01-09T00:00:00Z"), j("a", "2027-01-08T00:00:00Z"), j("c", "2027-01-20T00:00:00Z"), j("d", "2027-01-01T00:00:00Z", "shown")], now).map((x) => x.id)).toEqual(["a", "b"]);
  });
});

describe("prepareLater", () => {
  const clients = [{ id: "c1", name: "Rahul Mehta", company: "Acme Foods", status: "active" } as ClientProfile];
  const env = { clients, actor: null, leads: [lead], docs: world.docs, now };
  const raw = (over: Partial<RawLater> = {}): RawLater => ({
    date: "2027-01-15", check: "unpaid", docNumber: "INV-104",
    action: { type: "message", summary: "Remind Acme", clientId: "c1", text: "Hi Rahul, a gentle reminder about INV-104." }, ...over,
  });

  test("a reminder for an unpaid invoice becomes a card", () => {
    expect(prepareLater(raw(), env)).toMatchObject({ date: "2027-01-15", time: "10:00", check: { kind: "unpaid", doc: "INV-104" }, action: { type: "message", client: "Acme Foods" } });
  });
  test("the lead's stage now is what's checked later", () => {
    expect(prepareLater(raw({ check: "lead_stage", leadId: "l1", action: { type: "todo", summary: "Follow up", text: "Call Priya" } }), env)?.check)
      .toEqual({ kind: "lead_stage", leadId: "l1", stage: "contacted", name: "Priya" });
  });
  test("refused: in the past, already paid, unknown invoice, a meeting, or the skill turned off", () => {
    expect(prepareLater(raw({ date: "2027-01-01" }), env)).toBeNull();
    expect(prepareLater(raw(), { ...env, docs: [doc("INV-104", "paid")] })).toBeNull();
    expect(prepareLater(raw({ docNumber: "INV-1" }), env)).toBeNull();
    expect(prepareLater(raw({ action: { type: "meeting", summary: "Book", clientId: "c1", date: "2027-01-15", time: "10:00" } }), env)).toBeNull();
    expect(prepareLater(raw(), { ...env, off: ["later"] })).toBeNull();
    expect(prepareLater(raw(), { ...env, off: ["messages"] })).toBeNull();
  });
});
