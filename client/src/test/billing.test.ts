import { afterEach, describe, expect, test } from "bun:test";
import { createHmac } from "node:crypto";
import { atLimit, audienceOf, choice, limitMessage, planForTeam, planLimitKinds, planOf, readPlanLimit, recommend, type CurrentPlan, type Usage } from "@/data/billing";
import { GST_REGISTERED, chargeOf } from "@/data/pricing";
import { checkoutSigned, webhookSigned } from "@/server/razorpay";

const now = Date.UTC(2026, 11, 17);
const cur = (plan: string, cycle: "monthly" | "yearly", days: number, id = "order_1"): CurrentPlan =>
  ({ id, plan, cycle, status: "paid", ends: new Date(now + days * 86_400_000).toISOString(), amount: 1, renews: false });

describe("choosing a plan", () => {
  test("from free", () => {
    expect(choice(null, "pro", "monthly", now)).toBe("buy");
    expect(choice(null, "starter", "monthly", now)).toBe("current");
  });
  test("up now, down later", () => {
    expect(choice(cur("pro", "yearly", 200), "studio", "monthly", now)).toBe("buy");
    expect(choice(cur("studio", "monthly", 20), "pro", "yearly", now)).toBe("wait");
    expect(choice(cur("pro", "monthly", 20), "pro", "yearly", now)).toBe("buy");
    expect(choice(cur("pro", "yearly", 20), "pro", "monthly", now)).toBe("wait");
    expect(choice(cur("pro", "monthly", 20), "starter", "monthly", now)).toBe("wait");
  });
  test("one-time plans can be renewed near the end; subscriptions renew themselves", () => {
    expect(choice(cur("pro", "monthly", 20), "pro", "monthly", now)).toBe("current");
    expect(choice(cur("pro", "monthly", 5), "pro", "monthly", now)).toBe("renew");
    expect(choice(cur("pro", "monthly", 5, "sub_1"), "pro", "monthly", now)).toBe("current");
  });
});

test("charges are in paise, with no GST until Quicklee is registered", () => {
  expect(GST_REGISTERED).toBe(false);
  expect(chargeOf(planOf("pro"), "monthly")).toBe(79_900);
  expect(chargeOf(planOf("pro"), "yearly")).toBe(799_000);
});

describe("signatures", () => {
  const keys = ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"];
  afterEach(() => keys.forEach((k) => delete process.env[k]));
  const mac = (t: string, k: string) => createHmac("sha256", k).update(t).digest("hex");
  test("checkout and webhook", () => {
    expect(checkoutSigned("order_1", "pay_1", "x")).toBe(false);
    expect(webhookSigned("{}", mac("{}", ""))).toBe(false);
    process.env["RAZORPAY_KEY_ID"] = "rzp_test_1"; process.env["RAZORPAY_KEY_SECRET"] = "s"; process.env["RAZORPAY_WEBHOOK_SECRET"] = "w";
    expect(checkoutSigned("order_1", "pay_1", mac("order_1|pay_1", "s"))).toBe(true);
    expect(checkoutSigned("sub_1", "pay_1", mac("pay_1|sub_1", "s"))).toBe(true);
    expect(checkoutSigned("order_2", "pay_1", mac("order_1|pay_1", "s"))).toBe(false);
    expect(webhookSigned("{}", mac("{}", "w"))).toBe(true);
    expect(webhookSigned("{ }", mac("{}", "w"))).toBe(false);
    expect(webhookSigned("{}", null)).toBe(false);
  });
});

describe("plan advice", () => {
  const use = (o: Partial<Usage> = {}): Usage => ({ clients: 0, projects: 0, seats: 0, storage: 0, lee: 0, ...o });
  test("a free freelancer near Starter's limits is pointed to Pro", () => {
    expect(recommend("starter", "freelancer", use())).toBeNull();
    expect(recommend("starter", "freelancer", use({ clients: 3 }))?.plan).toBe("pro");
    expect(recommend("starter", "freelancer", use({ projects: 2 }))?.plan).toBe("pro");
  });
  test("storage and seats move a plan up; the top plan never does", () => {
    expect(recommend("pro", "freelancer", use({ storage: 17e9 }))?.plan).toBe("pro-plus");
    expect(recommend("pro", "freelancer", use({ storage: 5e9 }))).toBeNull();
    expect(recommend("studio", "agency", use({ seats: 8 }))?.plan).toBe("agency");
    expect(recommend("pro-plus", "freelancer", use({ storage: 99e9 }))).toBeNull();
    expect(recommend("scale", "agency", use({ seats: 60 }))).toBeNull();
  });
  test("an agency on the free plan is offered Studio", () => {
    expect(recommend("starter", "agency", use())?.plan).toBe("studio");
    expect(recommend("pro", "agency", use({ seats: 6 }))?.plan).toBe("studio");
  });
  test("who sees which plans", () => {
    expect(audienceOf("freelancer", "pro")).toBe("freelancer");
    expect(audienceOf("agency", "starter")).toBe("agency");
    expect(audienceOf("freelancer", "studio")).toBe("agency");
    expect(planForTeam("2–5")).toBe("studio");
    expect(planForTeam("6–15")).toBe("agency");
    expect(planForTeam("50+")).toBe("scale");
  });
});

describe("plan limits", () => {
  const use = { clients: 3, projects: 1, seats: 0 };
  test("what a plan still has room for", () => {
    expect(atLimit("clients", "starter", use)).toBe(true);
    expect(atLimit("projects", "starter", use)).toBe(false);
    expect(atLimit("clients", "pro", { ...use, clients: 900 })).toBe(false);
    expect(atLimit("seats", "pro-plus", use)).toBe(true);
    expect(atLimit("seats", "studio", { ...use, seats: 9 })).toBe(false);
    expect(atLimit("seats", "studio", { ...use, seats: 10 })).toBe(true);
    expect([atLimit("portal", "starter", use), atLimit("portal", "pro", use), atLimit("brand", "pro", use), atLimit("brand", "pro-plus", use)]).toEqual([true, false, true, false]);
  });
  test("a refusal from the database becomes words", () => {
    expect(readPlanLimit("plan_limit:clients:starter")).toEqual({ what: "clients", plan: "starter" });
    expect(readPlanLimit("something else")).toBeNull();
    expect(readPlanLimit("plan_limit:other:starter")).toBeNull();
    expect(limitMessage("clients", "starter")).toContain("3 active clients");
    for (const k of planLimitKinds) expect(limitMessage(k, "starter")).not.toMatch(/undefined|null|NaN/);
  });
  test("Lee's month nearly used points to a bigger plan", () => {
    expect(recommend("starter", "freelancer", { ...use, clients: 0, storage: 0, lee: 16 })?.plan).toBe("pro");
  });
});
