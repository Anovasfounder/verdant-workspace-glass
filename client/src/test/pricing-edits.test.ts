import { PGlite } from "@electric-sql/pglite";
import { afterEach, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { DEFAULT_CARDS, SITE_PLANS, applyPricing, chargeOf, cleanEdits } from "@/data/pricing";
import { choice, planOf } from "@/data/billing";
import { discounted } from "@/data/coupons";

afterEach(() => applyPricing({}));

test("pricing edits: keep only real changes, refuse bad prices, apply everywhere and go back", () => {
  expect(cleanEdits({ pro: { monthly: 799, name: "Pro" } })).toEqual({}); // same as default
  expect(cleanEdits({ pro: { monthly: 10 } })).toEqual({ pro: { monthly: 10 } }); // no lowest price
  expect(cleanEdits({ pro: { monthly: 0 } })).toEqual({ pro: { monthly: 0 } }); // free
  expect(cleanEdits({ pro: { monthly: -1 } })).toEqual({});
  expect(cleanEdits({ starter: { monthly: 99 } })).toEqual({}); // Starter stays free
  expect(cleanEdits({ nope: { monthly: 999 }, pro: { monthly: 899.5 } })).toEqual({});
  expect(cleanEdits({ pro: { monthly: 999, features: [" A ", "", "B"], pick: true } })).toEqual({ pro: { monthly: 999, features: ["A", "B"] } });

  applyPricing({ pro: { monthly: 999, name: "Pro Max", base: "" }, studio: { pick: true }, agency: { pick: false } });
  const pro = planOf("pro");
  expect(pro).toMatchObject({ monthly: 999, name: "Pro Max" });
  expect(pro.base).toBeUndefined();
  expect(SITE_PLANS.agency.filter((p) => p.pick).map((p) => p.id)).toEqual(["studio"]);
  // The charge (paise) and a coupon on it follow the new price.
  expect(chargeOf(pro, "monthly")).toBe(99_900);
  expect(chargeOf(pro, "yearly")).toBe(999_000);
  expect(discounted(chargeOf(pro, "monthly"), { kind: "percent", value: 20 })).toBe(79_920);
  // Limits never change.
  expect(pro.limits.lee).toBe(500);

  // A ₹0 plan is still a plan above Starter, and a cheaper bigger plan is still an upgrade.
  applyPricing({ pro: { monthly: 0 }, "pro-plus": { monthly: 99 } });
  expect(chargeOf(planOf("pro"), "yearly")).toBe(0);
  expect(choice(null, "pro", "monthly")).toBe("buy");
  const onPlusUntil = (days: number) => ({ id: "free_x", plan: "pro-plus", cycle: "monthly" as const, status: "paid", ends: new Date(Date.now() + days * 86_400_000).toISOString(), amount: 0, renews: false });
  expect(choice(onPlusUntil(20), "pro", "monthly")).toBe("wait");
  expect(choice(onPlusUntil(20), "studio", "monthly")).toBe("buy");
  expect(choice(onPlusUntil(5), "pro-plus", "monthly")).toBe("renew");

  applyPricing({});
  expect(planOf("pro")).toMatchObject({ monthly: DEFAULT_CARDS["pro"]!.monthly, name: "Pro", base: DEFAULT_CARDS["pro"]!.base });
  expect(planOf("agency").pick).toBe(true);
});

test("pricing in the database: anyone reads, founders write, bad prices refused, every save logged", async () => {
  const db = new PGlite();
  try {
    for (const name of readdirSync("drizzle").filter((n) => n.endsWith(".sql")).sort())
      await db.exec(readFileSync("drizzle/" + name, "utf8"));
    const founder = crypto.randomUUID(), someone = crypto.randomUUID();
    await db.query("insert into app.founders(user_id) values ($1)", [founder]);
    await db.exec("set role app_user");
    const as = async <T = unknown>(id: string | null, text: string, params: unknown[] = []) => {
      await db.query("select set_config('app.user_id',$1,false)", [id ?? ""]);
      return (await db.query<{ v: T }>(text, params)).rows[0]?.v as T;
    };
    const save = (who: string, plans: unknown) => as(who, "select app.founder_set_pricing($1::jsonb)::text as v", [JSON.stringify(plans)]);
    expect(await as(null, "select app.pricing() as v")).toEqual({});
    await expect(save(someone, { pro: { monthly: 999 } })).rejects.toThrow();
    await expect(save(founder, { pro: { monthly: -5 } })).rejects.toThrow(/pricing:price/);
    await expect(save(founder, { starter: { monthly: 99 } })).rejects.toThrow(/pricing:price/);
    await expect(save(founder, { pro: { monthly: 999.5 } })).rejects.toThrow(/pricing:price/);
    await expect(save(founder, { gold: { monthly: 999 } })).rejects.toThrow(/pricing:plan/);
    await expect(save(founder, { pro: { features: Array(13).fill("x") } })).rejects.toThrow(/pricing:words/);
    await save(founder, { pro: { monthly: 999, name: "Pro Max" } });
    expect(await as(null, "select app.pricing() as v")).toEqual({ pro: { monthly: 999, name: "Pro Max" } });
    await save(founder, {});
    expect(await as(null, "select app.pricing() as v")).toEqual({});
    expect((await as<unknown[]>(founder, "select app.founder_pricing_log() as v")).length).toBe(2);
    await expect(as(someone, "select app.founder_pricing_log() as v")).rejects.toThrow();
    await expect(db.query("select * from app.pricing")).rejects.toThrow();

    // ₹0 plans switch on without Razorpay, read from app.pricing, never what the caller says.
    const owner = crypto.randomUUID();
    await as(owner, "select app.ensure_workspace('O', 'o@example.com', 'O Studio')::text as v");
    const free = (cycle = "monthly") => as<string>(owner, "select app.billing_free('pro', $1, false) as v", [cycle]);
    await expect(free()).rejects.toThrow(/billing:not_free/);
    await expect(as(owner, "select app.billing_free('starter', 'monthly', false) as v")).rejects.toThrow(/billing:plan/);
    await save(founder, { pro: { monthly: 0 } });
    await expect(as(someone, "select app.billing_free('pro', 'monthly', false) as v")).rejects.toThrow();
    const id = await free();
    expect(id).toMatch(/^free_[0-9a-f]{32}$/);
    expect(await as(owner, "select app.billing_state(false)->'current' as v")).toMatchObject({ id, plan: "pro", amount: 0, status: "paid" });
    expect(await as(owner, "select app.plan_status(false) as v")).toMatchObject({ plan: "pro", ended: false });
    await expect(free()).rejects.toThrow(/billing:early/); // a month left: renew only near the end
    await save(founder, {});
    await expect(free()).rejects.toThrow(/billing:not_free/); // back to ₹799: pay as usual
  } finally {
    await db.close();
  }
});
