import { PGlite } from "@electric-sql/pglite";
import { expect, mock, test } from "bun:test";
import { createHmac } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";

mock.module("server-only", () => ({}));
const { paiseOf, purchaseOfVariant, readPayment, variantOfPurchase, verifyWhop } = await import("@/server/whop");

test("whop: purchase ids, money in both payment shapes", () => {
  expect(purchaseOfVariant("plan_AbC123")).toBe("whop_AbC123");
  expect(variantOfPurchase("whop_AbC123")).toBe("plan_AbC123");
  expect(purchaseOfVariant("plan_x;drop")).toBeNull();
  expect(variantOfPurchase("order_1")).toBeNull();

  expect(paiseOf({ amount: "799.00", currency: "inr" })).toBe(79_900);
  expect(paiseOf({ amount: "799.5", currency: "INR" })).toBe(79_950);
  expect(paiseOf({ amount: "9.99", currency: "usd" })).toBeNull();
  expect(paiseOf(2499, "inr")).toBe(249_900);

  // Current shape: Money objects + variant_id; presentment (what the buyer was charged in rupees) wins.
  expect(readPayment({ id: "pay_1", status: "paid", paid_at: "2026-12-27T10:00:00Z", variant_id: "plan_A",
    total: { amount: "9.60", currency: "usd" }, presentment_total: { amount: "799.00", currency: "inr" }, refunded_amount: { amount: "0.00", currency: "usd" } }))
    .toEqual({ id: "pay_1", status: "paid", at: 1798365600, variant: "plan_A", paise: 79_900, refunded: false });
  // As documented today: no top-level variant, it's on the line item; presentment in USD falls back to null (metadata paise is used).
  expect(readPayment({ id: "pay_3", status: "paid", paid_at: "2026-12-27T10:00:00Z", currency: "usd", line_items: [{ variant_id: "plan_C", product_id: "prod_X" }],
    presentment_total: { amount: "9.60", currency: "usd" }, refunded_amount: null, refunded_at: null }))
    .toMatchObject({ variant: "plan_C", paise: null, refunded: false });
  // Older shape: numbers, plan: {id}, refunded.
  expect(readPayment({ id: "pay_2", status: "paid", created_at: "2026-12-27T10:00:00Z", plan: { id: "plan_B" }, currency: "inr", final_amount: 2499, refunded_amount: 2499 }))
    .toMatchObject({ variant: "plan_B", paise: 249_900, refunded: true });
  expect(readPayment({ id: "nope" })).toBeNull();
});

test("whop: webhook signature uses the ws_ secret's own bytes, within 5 minutes", () => {
  const secret = "ws_abc123", id = "msg_1", ts = "1798365600", body = '{"type":"payment.succeeded","data":{"id":"pay_1"}}';
  const sig = createHmac("sha256", Buffer.from(secret)).update(`${id}.${ts}.${body}`).digest("base64");
  const now = 1798365600_000;
  expect(verifyWhop(body, { id, timestamp: ts, signature: `v1,${sig}` }, secret, now)).toBe(true);
  expect(verifyWhop(body, { id, timestamp: ts, signature: `v1,bad v1,${sig}` }, secret, now)).toBe(true);
  expect(verifyWhop(body + " ", { id, timestamp: ts, signature: `v1,${sig}` }, secret, now)).toBe(false);
  expect(verifyWhop(body, { id, timestamp: ts, signature: `v1,${sig}` }, "ws_other", now)).toBe(false);
  expect(verifyWhop(body, { id, timestamp: ts, signature: `v1,${sig}` }, secret, now + 301_000)).toBe(false);
  // Whop's own example from its webhooks guide.
  expect(verifyWhop('{"id":"msg_bQPHmO2eBnHYtWWuxAN9K3Xd","type":"payment.succeeded","api_version":"v1"}',
    { id: "msg_bQPHmO2eBnHYtWWuxAN9K3Xd", timestamp: "1786381404", signature: "v1,046B11XXOpx7zrQSTM+XYW8FwYZ+NqHCuvMDAF5Wr/A=" },
    "ws_0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef", 1786381404_000)).toBe(true);
  expect(verifyWhop(body, { id: null, timestamp: ts, signature: `v1,${sig}` }, secret, now)).toBe(false);
});

test("whop purchases in the database: noted by the owner, a month from the first payment", async () => {
  const db = new PGlite();
  try {
    for (const name of readdirSync("drizzle").filter((n) => n.endsWith(".sql")).sort())
      await db.exec(readFileSync("drizzle/" + name, "utf8"));
    await db.exec("set role app_user");
    const owner = crypto.randomUUID();
    const as = async <T = unknown>(text: string, params: unknown[] = []) => {
      await db.query("select set_config('app.user_id',$1,false)", [owner]);
      return (await db.query<{ v: T }>(text, params)).rows[0]?.v as T;
    };
    await as("select app.ensure_workspace('O', 'o@example.com', 'O Studio')::text as v");
    await as("select app.billing_start_coupon('whop_AbC123', 'pro', 'monthly', 79900, false, 'https://whop.com/checkout/x', null, null)::text as v");
    expect(await as("select app.billing_state(false)->'current' as v")).toBeNull();
    const at = Math.floor(Date.now() / 1000);
    await as("select app.billing_apply('whop_AbC123', 'paid', null, $1::jsonb)::text as v", [JSON.stringify([{ id: "pay_W1", amount: 79900, at, receipt: null }])]);
    const cur = await as<{ id: string; plan: string; ends: string }>("select app.billing_state(false)->'current' as v");
    expect(cur).toMatchObject({ id: "whop_AbC123", plan: "pro" });
    const days = (Date.parse(cur.ends) - at * 1000) / 86_400_000;
    expect(days).toBeGreaterThan(27);
    expect(days).toBeLessThan(32);
    await expect(as("select app.billing_start_coupon('whop_bad-id', 'pro', 'monthly', 79900, false, null, null, null)::text as v")).rejects.toThrow();
  } finally {
    await db.close();
  }
});
