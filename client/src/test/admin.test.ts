import { describe, expect, it } from "bun:test";
import type { User } from "@supabase/supabase-js";
import { afterLogin, isFounder } from "@/lib/identity";
import { niceTicks } from "@/components/admin/Charts";
import {
  accountRequests, cmgr, costs, cogsIds, defaultAlive, featureRequests, finance, healthBand, healthScore, inrShort, last, momGrowth,
  monthsToGoal, movement, mrrBridge, mrrSeries, planMix, requestWeight, stepRates, sum, tickets, unitEconomics, workspaces,
} from "@/data/admin";

const user = (over: Partial<User> = {}): User => ({ id: "u", aud: "authenticated", email: "Founder@Quicklee.in", created_at: "2026-01-01", app_metadata: {}, user_metadata: {}, ...over });

describe("founder access", () => {
  it("allows server-set founder role or an allow-listed email, case-insensitively", () => {
    expect(isFounder(user({ app_metadata: { quicklee_role: "founder" } }))).toBe(true);
    expect(isFounder(user(), " ops@x.in , founder@quicklee.in")).toBe(true);
    expect(isFounder(user())).toBe(false);
    expect(isFounder(user(), "someone@else.in")).toBe(false);
  });
  it("ignores user-editable metadata and never admits client accounts", () => {
    expect(isFounder(user({ user_metadata: { quicklee_role: "founder" } }))).toBe(false);
    expect(isFounder(user({ app_metadata: { quicklee_role: "founder", quicklee_client_id: "asha" } }), "founder@quicklee.in")).toBe(false);
  });
  it("returns to the console after sign-in, but never sends a client there", () => {
    expect(afterLogin("freelancer", "/admin")).toBe("/admin");
    expect(afterLogin("agency", "/admin?sheet=payments")).toBe("/admin?sheet=payments");
    expect(afterLogin("client", "/admin")).toBe("/client");
    expect(afterLogin("freelancer", "/admin/../x")).toBe("/");
  });
});

describe("revenue maths", () => {
  it("keeps the sample data consistent", () => {
    expect(sum(planMix.map((p) => p.mrr))).toBe(last(mrrSeries));
    expect(mrrBridge(movement).end).toBe(last(mrrSeries));
  });
  it("computes the MRR bridge, NRR and revenue churn", () => {
    const b = mrrBridge({ start: 1000, newBiz: 200, expansion: 50, contraction: 30, churned: 20 });
    expect(b).toEqual({ net: 200, end: 1200, nrr: 1, revenueChurn: 0.05 });
  });
  it("measures growth", () => {
    expect(momGrowth([100, 110])).toBeCloseTo(0.1);
    expect(cmgr([100, 121])).toBeCloseTo(0.21);
    expect(cmgr([100, 110, 121])).toBeCloseTo(0.1);
    expect(momGrowth([5])).toBe(0);
  });
  it("finds the month the ARR goal is reached", () => {
    expect(monthsToGoal(100000, 1200000, 0.1)).toBe(0);
    expect(monthsToGoal(50000, 1200000, 0.1)).toBe(8); // 1.1^8 = 2.14 ≥ 2
    expect(monthsToGoal(50000, 1200000, 0)).toBe(Infinity);
  });
  it("derives unit economics, margin, burn and runway", () => {
    expect(unitEconomics(10000, 10, 0.02, 0.8)).toEqual({ arpa: 1000, ltv: 40000 });
    expect(unitEconomics(10000, 10, 0, 0.8).ltv).toBe(Infinity);
    const f = finance(1000, [{ id: "a", amount: 300 }, { id: "b", amount: 1200 }], ["a"], 5000);
    expect(f).toMatchObject({ total: 1500, grossMargin: 0.7, burn: 500, runway: 10, profitable: false });
    expect(finance(2000, [{ id: "a", amount: 500 }], [], 0)).toMatchObject({ burn: -1500, runway: Infinity, profitable: true });
    expect(finance(last(mrrSeries), costs, cogsIds, 1).grossMargin).toBeGreaterThan(0.8);
  });
  it("says whether the company is default alive", () => {
    expect(defaultAlive(1000, 0.1, 900, 0)).toBe(0);
    expect(defaultAlive(1000, 0.1, 1210, 10000)).toBe(2);
    expect(defaultAlive(1000, 0, 2000, 5000)).toBeNull();
  });
});

describe("customers, requests and support", () => {
  it("scores workspace health from usage and tickets", () => {
    expect(healthScore({ activeDays: 30, invoices: 15, portalLogins: 40, tickets: 0 })).toBe(100);
    expect(healthScore({ activeDays: 0, invoices: 0, portalLogins: 0, tickets: 3 })).toBe(0);
    expect(healthBand(70)).toBe("healthy");
    expect(healthBand(69)).toBe("watch");
    expect(healthBand(39)).toBe("risk");
  });
  it("weighs a feature request by the MRR of the workspaces behind it", () => {
    expect(requestWeight({ voters: ["w1", "w6", "nope"] }, workspaces)).toBe(3333 + 499);
    for (const r of featureRequests) for (const v of r.voters) expect(workspaces.some((w) => w.id === v)).toBe(true);
  });
  it("computes funnel step rates", () => {
    expect(stepRates([{ value: 100 }, { value: 50 }, { value: 10 }])).toEqual([1, 0.5, 0.2]);
  });
  it("has unique ids", () => {
    for (const list of [tickets, accountRequests, workspaces]) expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
  });
});

describe("formatting and axes", () => {
  it("formats rupees the Indian way", () => {
    expect(inrShort(14230000)).toBe("₹1.42 Cr");
    expect(inrShort(694500)).toBe("₹6.95 L");
    expect(inrShort(1e7)).toBe("₹1 Cr");
    expect(inrShort(58400)).toBe("₹58.4K");
    expect(inrShort(-7700)).toBe("−₹7.7K");
    expect(inrShort(499)).toBe("₹499");
  });
  it("picks clean axis ticks that cover the maximum", () => {
    expect(niceTicks(694500 * 1.04)).toEqual([0, 200000, 400000, 600000, 800000]);
    expect(niceTicks(0)).toEqual([0]);
    const t = niceTicks(281);
    expect(last(t)).toBeGreaterThanOrEqual(281);
  });
});
