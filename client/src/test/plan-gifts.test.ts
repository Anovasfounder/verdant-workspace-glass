import { PGlite } from "@electric-sql/pglite";
import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";

// drizzle/0033_plan_gifts.sql: founders give a workspace a plan for a set time, free.
test("a founder gives a plan; it counts everywhere, isn't revenue, and ending it never locks the workspace", async () => {
  const db = new PGlite();
  try {
    for (const name of readdirSync("drizzle").filter((n) => n.endsWith(".sql")).sort())
      await db.exec(readFileSync("drizzle/" + name, "utf8"));
    const founder = crypto.randomUUID(), user = crypto.randomUUID(), other = crypto.randomUUID();
    await db.query("insert into app.founders(user_id) values ($1)", [founder]);
    await db.exec("set role app_user");
    const as = async <T = Record<string, unknown>>(id: string, text: string, params: unknown[] = []) => {
      await db.query("select set_config('app.user_id',$1,false)", [id]);
      return (await db.query<{ v: T }>(text, params)).rows[0]?.v as T;
    };
    await as(founder, "select app.ensure_workspace('F', 'f@example.com', 'F Studio')::text as v");
    const ws = await as<string>(user, "select app.ensure_workspace('U', 'u@example.com', 'U Studio')::text as v");
    await as(other, "select app.ensure_workspace('O', 'o@example.com', 'O Studio')::text as v");

    // Only founders.
    await expect(as(user, "select app.founder_give_plan($1::uuid, 'pro', 30, null, false) as v", [ws])).rejects.toThrow();
    await expect(as(founder, "select app.founder_give_plan($1::uuid, 'starter', 30, null, false) as v", [ws])).rejects.toThrow(/gift:plan/);
    await expect(as(founder, "select app.founder_give_plan($1::uuid, 'pro', 0, null, false) as v", [ws])).rejects.toThrow(/gift:days/);

    const given = await as<{ plan: string; gift: boolean; id: string; note: string }>(founder,
      "select app.founder_give_plan($1::uuid, 'pro-plus', 30, ' Testing account ', false) as v", [ws]);
    expect(given).toMatchObject({ plan: "pro-plus", gift: true, note: "Testing account" });

    // The workspace now has Pro Plus: Lee's limit, the owner's billing screen, no lock.
    expect(await as(user, "select app.lee_take() as v")).toMatchObject({ ok: true, limit: 1500, plan: "pro-plus" });
    expect(await as(user, "select app.billing_state(false) as v")).toMatchObject({ current: { plan: "pro-plus", gift: true, amount: 0, renews: false } });
    expect(await as(user, "select app.plan_status(false) as v")).toMatchObject({ plan: "pro-plus", ended: false });

    // Not revenue; listed as a gift.
    const billing = await as<{ purchases: unknown[]; gifts: { id: string }[] }>(founder, "select app.founder_billing(false) as v");
    expect(billing.purchases).toEqual([]);
    expect(billing.gifts.map((g) => g.id)).toEqual([given.id]);

    // A second gift replaces the first.
    const again = await as<{ id: string; plan: string }>(founder, "select app.founder_give_plan($1::uuid, 'agency', 365, null, false) as v", [ws]);
    expect(again.plan).toBe("agency");
    expect((await as<{ gifts: unknown[] }>(founder, "select app.founder_billing(false) as v")).gifts).toHaveLength(1);

    // Ending it: back to Starter, and the workspace is not locked.
    await expect(as(user, "select app.founder_end_gift($1) as v", [again.id])).rejects.toThrow();
    await as(founder, "select app.founder_end_gift($1)::text as v", [again.id]);
    expect(await as(founder, "select app.founder_plan_of($1::uuid, false) as v", [ws])).toEqual({ plan: "starter" });
    expect(await as(user, "select app.plan_status(false) as v")).toBeNull();
    expect(await as(user, "select app.lee_take() as v")).toMatchObject({ limit: 20, plan: "starter" });

    // A workspace with a running Razorpay subscription can't be gifted over it.
    const ows = await as<string>(other, "select app.workspace_id()::text as v");
    await as(other, "select app.billing_start('sub_abc123', 'pro', 'monthly', 79900, false, null)::text as v");
    await as(other, "select app.billing_apply('sub_abc123', 'active', $1, '[]'::jsonb)::text as v", [Math.floor(Date.now() / 1000) + 86_400 * 30]);
    await expect(as(founder, "select app.founder_give_plan($1::uuid, 'agency', 30, null, false) as v", [ows])).rejects.toThrow(/gift:subscription/);

    // Nobody can write a gift row directly.
    await expect(as(founder, "insert into app.billing (id, workspace_id, user_id, plan, cycle, amount, test) values ('grant_x', $1::uuid, $2::uuid, 'pro', 'monthly', 0, false) returning 1 as v", [ws, user])).rejects.toThrow();
  } finally {
    await db.close();
  }
});
