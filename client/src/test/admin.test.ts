import { describe, expect, it } from "bun:test";
import { niceTicks } from "@/components/admin/Charts";
import { ago, funnel, healthBand, healthScore, inrShort, replyDue, stepRates, type Workspace } from "@/data/admin";

const now = Date.parse("2026-12-14T12:00:00Z");
const day = (n: number) => new Date(now - n * 86_400_000).toISOString();
const w = (over: Partial<Workspace>): Workspace => ({ id: "w", studio: "S", owner: "O", email: "o@x.in", seats: 1, joined: day(90), lastActive: null, activeDays: 0, clients: 0, projects: 0, invoices: 0, invoicesAll: 0, paymentsAll: 0, gmv: 0, portalDevices: 0, tickets: 0, ...over });

describe("customers", () => {
  it("scores health against the days that could be counted", () => {
    expect(healthScore(w({ activeDays: 30, invoices: 10, portalDevices: 5 }), day(60), now)).toBe(100);
    // Counting began yesterday: one active day is half of the two possible, not 1 of 30.
    expect(healthScore(w({ activeDays: 1 }), day(1), now)).toBe(23);
    expect(healthScore(w({ tickets: 3 }), day(60), now)).toBe(0);
    expect([healthBand(70), healthBand(69), healthBand(39)]).toEqual(["healthy", "watch", "risk"]);
  });
  it("counts the funnel and step rates, with no divide by zero", () => {
    const steps = funnel([w({ clients: 1, invoicesAll: 2 }), w({ clients: 3 })]);
    expect(steps.map((s) => s.value)).toEqual([2, 2, 1, 0]);
    expect(stepRates(steps)).toEqual([1, 1, 0.5, 0]);
    expect(stepRates(funnel([]))).toEqual([1, 0, 0, 0]);
  });
});

describe("support", () => {
  const t = { topic: "Billing" as const, created: day(1), messages: [] };
  it("counts the reply target from their latest unanswered message, ignoring notes", () => {
    expect(replyDue(t, now)).toEqual({ left: 8 * 60 - 24 * 60, total: 480 });
    const messages = [{ founder: true, body: "a", at: day(0.5) }, { founder: false, body: "b", at: day(0.125) }, { founder: true, note: true, body: "n", at: day(0) }];
    expect(replyDue({ ...t, messages }, now).left).toBe(5 * 60);
  });
});

describe("formatting and axes", () => {
  it("formats rupees and ages", () => {
    expect([inrShort(14230000), inrShort(694500), inrShort(1e7), inrShort(58400), inrShort(-7700), inrShort(499)])
      .toEqual(["₹1.42 Cr", "₹6.95 L", "₹1 Cr", "₹58.4K", "−₹7.7K", "₹499"]);
    expect([ago(null, now), ago(day(0), now), ago(day(2), now)]).toEqual(["never", "just now", "2d ago"]);
  });
  it("picks clean axis ticks that cover the maximum", () => {
    expect(niceTicks(694500 * 1.04)).toEqual([0, 200000, 400000, 600000, 800000]);
    expect(niceTicks(0)).toEqual([0]);
    expect(niceTicks(281).at(-1)!).toBeGreaterThanOrEqual(281);
  });
});
