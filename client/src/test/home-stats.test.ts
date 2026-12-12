import { describe, expect, test } from "bun:test";
import { clientSince, homeStats, lastMonths, leadAdded } from "@/data/home-stats";
import { createDoc, emptyPipeline, payDoc, sendDoc, type Pipeline } from "@/data/pipeline";
import type { Lead } from "@/data/leads";

const now = "2026-12-12T10:00:00.000Z";
const lead = (id: string, stage: Lead["stage"], addedAt?: string): Lead =>
  ({ id, name: "A", company: "B", need: "x", value: 1000, source: "Website", quality: "warm", stage, next: "", added: "Just now", ...(addedAt ? { addedAt } : {}) });
const byId = (s: ReturnType<typeof homeStats>, id: string) => s.find((x) => x.id === id)!;

describe("home stats", () => {
  test("seven months, ending this month", () => {
    const m = lastMonths(now);
    expect(m.map((x) => x.key)).toEqual(["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]);
  });

  test("an empty account shows four zero tiles with flat graphs", () => {
    const s = homeStats([], emptyPipeline, now);
    expect(s.map((x) => x.id)).toEqual(["clients", "collected", "outstanding", "leads"]);
    for (const x of s) { expect(x.value).toBe(0); expect(x.trend).toEqual([0, 0, 0, 0, 0, 0, 0]); }
    expect(byId(s, "clients").note).toBe("Add your first client");
  });

  test("clients count active ones by the month they joined", () => {
    expect(clientSince({ since: "Sep 2026" })).toBe(new Date(2026, 8, 1).getTime());
    expect(clientSince({ since: "September 2026" })).toBe(new Date(2026, 8, 1).getTime());
    expect(clientSince({ since: "soon" })).toBe(0);
    expect(clientSince({ since: "" })).toBe(0);
    const s = homeStats([{ status: "active", since: "Sep 2026" }, { status: "active", since: "Dec 2026" }, { status: "past", since: "Jul 2026" }], emptyPipeline, now);
    const c = byId(s, "clients");
    expect(c.value).toBe(2);
    expect(c.note).toBe("1 new this month");
    expect(c.trend).toEqual([0, 0, 0, 1, 1, 1, 2]);
  });

  test("collected and outstanding follow invoices and payments", () => {
    let p: Pipeline = emptyPipeline;
    let d;
    [p, d] = createDoc(p, { kind: "invoice", title: "Site", client: "B", contact: "A", lines: [{ label: "x", amount: 10000 }], gstRate: 0 }, "2026-10-05T10:00:00.000Z");
    p = sendDoc(p, d.id, "2026-10-05T10:00:00.000Z");
    p = payDoc(p, d.id, "upi", "2026-11-20T10:00:00.000Z");
    [p, d] = createDoc(p, { kind: "invoice", title: "App", client: "B", contact: "A", lines: [{ label: "y", amount: 5000 }], gstRate: 0 }, "2026-12-02T10:00:00.000Z");
    p = sendDoc(p, d.id, "2026-12-02T10:00:00.000Z");
    const s = homeStats([], p, now);
    expect(byId(s, "collected").trend).toEqual([0, 0, 0, 0, 0, 10000, 0]);
    expect(byId(s, "collected").value).toBe(0);
    expect(byId(s, "outstanding").trend).toEqual([0, 0, 0, 0, 10000, 0, 5000]);
    expect(byId(s, "outstanding").value).toBe(5000);
  });

  test("leads: open count now, new ones per month by when they came in", () => {
    expect(leadAdded({ id: `l${Date.parse("2026-11-03T00:00:00Z")}` })).toBe(Date.parse("2026-11-03T00:00:00Z"));
    expect(leadAdded({ id: "imported-7" })).toBeNull();
    const p: Pipeline = { ...emptyPipeline, leads: [lead("a", "new", "2026-12-01T00:00:00Z"), lead("b", "won", "2026-11-10T00:00:00Z"), lead(`l${Date.parse("2026-11-03T00:00:00Z")}`, "contacted"), lead("old", "lost")] };
    const l = byId(homeStats([], p, now), "leads");
    expect(l.value).toBe(2);
    expect(l.note).toBe("1 new to reply to");
    expect(l.trend).toEqual([0, 0, 0, 0, 0, 2, 1]);
  });
});
