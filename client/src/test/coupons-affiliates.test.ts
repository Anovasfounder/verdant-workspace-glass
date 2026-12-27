import { PGlite } from "@electric-sql/pglite";
import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";

// drizzle/0045_coupons_affiliates.sql: founders make coupons and affiliates; owners use coupons;
// affiliates sign in with an approved browser and ask to be paid.
const hash = (c: string) => c.repeat(64);
const token = (c: string) => c.repeat(43);

test("coupons and affiliates: checked, counted once, earnings on paid purchases, payouts within balance", async () => {
  const db = new PGlite();
  try {
    for (const name of readdirSync("drizzle").filter((n) => n.endsWith(".sql")).sort())
      await db.exec(readFileSync("drizzle/" + name, "utf8"));
    const founder = crypto.randomUUID(), a = crypto.randomUUID(), b = crypto.randomUUID();
    await db.query("insert into app.founders(user_id) values ($1)", [founder]);
    await db.exec("set role app_user");
    const as = async <T = Record<string, unknown>>(id: string | null, text: string, params: unknown[] = []) => {
      await db.query("select set_config('app.user_id',$1,false)", [id ?? ""]);
      return (await db.query<{ v: T }>(text, params)).rows[0]?.v as T;
    };
    for (const [u, n] of [[a, "A"], [b, "B"]] as const)
      await as(u, `select app.ensure_workspace('${n}', '${n.toLowerCase()}@example.com', '${n} Studio')::text as v`);

    // Coupons: founders only; codes unique; checks.
    const coupon = (who: string, code: string, kind: string, value: number, plans: string[] | null, max: number | null, days: number | null) =>
      as(who, "select app.founder_make_coupon($1,$2,$3,$4,$5,$6,'x')::text as v", [code, kind, value, plans, max, days]);
    await expect(coupon(a, "LAUNCH20", "percent", 20, null, null, null)).rejects.toThrow();
    await coupon(founder, "launch20", "percent", 20, null, 1, 30);
    await expect(coupon(founder, "LAUNCH20", "percent", 10, null, null, null)).rejects.toThrow(/coupon:taken/);
    await expect(coupon(founder, "BIG", "percent", 95, null, null, null)).rejects.toThrow();
    await coupon(founder, "STUDIO500", "amount", 50000, ["studio"], null, null);
    expect(await as(a, "select app.coupon_check('launch20','pro') as v")).toMatchObject({ code: "LAUNCH20", kind: "percent", value: 20 });
    await expect(as(a, "select app.coupon_check('STUDIO500','pro') as v")).rejects.toThrow(/coupon:plan/);
    await expect(as(a, "select app.coupon_check('NOPE','pro') as v")).rejects.toThrow(/coupon:missing/);

    // Affiliates: founders make them; the sign-in link token is only the hash's partner.
    const aff = await as<string>(founder, "select app.founder_make_affiliate('Riya',' riya@example.com ','Riya-K',25,null,$1,$2)::text as v", [hash("a"), token("a")]);
    await expect(as(founder, "select app.founder_make_affiliate('X',null,'riya-k',25,null,$1,$2)::text as v", [hash("b"), token("b")])).rejects.toThrow(/affiliate:code/);
    await expect(as(a, "select app.founder_affiliates(false) as v")).rejects.toThrow();
    expect(await as(null, "select app.affiliate_click('RIYA-K') as v")).toBe(true);
    expect(await as(null, "select app.affiliate_click('nobody') as v")).toBe(false);

    // A's workspace comes through Riya's link (once; first one wins).
    expect(await as(a, "select app.affiliate_attach('riya-k') as v")).toBe(true);
    expect(await as(a, "select app.affiliate_attach('riya-k') as v")).toBe(false);

    // A buys Pro with LAUNCH20: list 100000, pays 80000.
    await as(a, "select app.billing_start_coupon('order_A1','pro','monthly',80000,false,null,'LAUNCH20',100000)::text as v");
    await expect(as(a, "select app.billing_start_coupon('order_A2','pro','monthly',200,false,null,'LAUNCH20',100)::text as v")).rejects.toThrow();
    const pay = JSON.stringify([{ id: "pay_A1", amount: 80000, at: Math.floor(Date.now() / 1000) - 8 * 86400, receipt: null }]);
    await as(null, "select app.billing_apply('order_A1','paid',null,$1::jsonb)::text as v", [pay]);
    await as(null, "select app.purchase_settle('order_A1')::text as v");
    await as(null, "select app.purchase_settle('order_A1')::text as v"); // repeat: nothing doubles
    const list = await as<{ code: string; used: number; off: number }[]>(founder, "select app.founder_coupons() as v");
    expect(list.find((c) => c.code === "LAUNCH20")).toMatchObject({ used: 1, off: 20000 });
    // Used up (max 1), and A can't use it again anyway.
    await expect(as(b, "select app.coupon_check('LAUNCH20','pro') as v")).rejects.toThrow(/coupon:used/);

    // After the first payment a workspace can't be attached any more.
    expect(await as(a, "select app.affiliate_attach('riya-k') as v")).toBe(false);

    // Riya earned 25% of 80000 = 20000, ready (payment was 8 days ago).
    const f = await as<{ affiliates: { money: Record<string, number>; customers: unknown[] }[] }>(founder, "select app.founder_affiliates(false) as v");
    expect(f.affiliates[0]!.money).toMatchObject({ earned: 20000, ready: 20000, available: 20000 });
    expect(f.affiliates[0]!.customers).toHaveLength(1);

    // Riya's browser: not in until a founder allows it.
    await as(null, "select app.partner_request($1,$2,'1234','Chrome','Mumbai')::text as v", [hash("a"), hash("c")]);
    await expect(as(null, "select app.partner_request($1,$2,'1234','x','y')::text as v", [hash("z"), hash("d")])).rejects.toThrow(/partner:link/);
    expect(await as(null, "select app.partner_state($1) as v", [hash("c")])).toMatchObject({ status: "pending", code: "1234" });
    expect(await as(null, "select app.partner_view($1,false) as v", [hash("c")])).toBeNull();
    const dev = (await as<{ affiliates: { devices: { id: string }[] }[] }>(founder, "select app.founder_affiliates(false) as v")).affiliates[0]!.devices[0]!.id;
    await expect(as(a, "select app.founder_partner_device($1,'allow')::text as v", [dev])).rejects.toThrow();
    await as(founder, "select app.founder_partner_device($1,'allow')::text as v", [dev]);
    const view = await as<{ name: string; code: string; money: Record<string, number>; earnings: Record<string, unknown>[] }>(null, "select app.partner_view($1,false) as v", [hash("c")]);
    expect(view).toMatchObject({ name: "Riya", code: "riya-k", money: { available: 20000 } });
    expect(JSON.stringify(view)).not.toContain("A Studio"); // customers aren't named

    // Payouts: at least ₹500, within the balance, a valid method, one open at a time.
    const upi = JSON.stringify({ method: "upi", upi: "riya@okaxis" });
    const req = (amount: number, method = upi) => as<string>(null, "select app.partner_request_payout($1,false,$2,$3::jsonb)::text as v", [hash("c"), amount, method]);
    await expect(req(40000)).rejects.toThrow(/payout:min/);
    await expect(req(1000000)).rejects.toThrow(/payout:balance/);
    await expect(req(0)).rejects.toThrow(/payout:min/);
    await expect(as<string>(null, "select app.partner_request_payout($1,false,$2,$3::jsonb)::text as v", [hash("c"), 20000, JSON.stringify({ method: "upi", upi: "bad" })])).rejects.toThrow(/payout:min/);
    // Balance is 20000 paise (₹200), below the minimum: top it up with a second paid purchase.
    await as(a, "select app.billing_start_coupon('order_A3','pro','yearly',1000000,false,null,null,null)::text as v");
    await as(null, "select app.billing_apply('order_A3','paid',null,$1::jsonb)::text as v",
      [JSON.stringify([{ id: "pay_A3", amount: 1000000, at: Math.floor(Date.now() / 1000) - 8 * 86400, receipt: null }])]);
    await as(null, "select app.purchase_settle('order_A3')::text as v");
    await expect(req(60000, JSON.stringify({ method: "upi", upi: "bad" }))).rejects.toThrow(/payout:method/);
    await expect(req(60000, JSON.stringify({ method: "bank", name: "Riya", account: "12", ifsc: "HDFC0001234" }))).rejects.toThrow(/payout:method/);
    const pid = await req(60000);
    await expect(req(50000)).rejects.toThrow(/payout:open/);
    expect((await as<{ money: Record<string, number> }>(null, "select app.partner_view($1,false) as v", [hash("c")])).money).toMatchObject({ asked: 60000, available: 270000 - 60000 });
    await expect(as(a, "select app.founder_decide_payout($1,true,'UTR1')::text as v", [pid])).rejects.toThrow();
    await as(founder, "select app.founder_decide_payout($1,true,'UTR123')::text as v", [pid]);
    await expect(as(founder, "select app.founder_decide_payout($1,false,null)::text as v", [pid])).rejects.toThrow(/payout:gone/);
    expect((await as<{ money: Record<string, number> }>(null, "select app.partner_view($1,false) as v", [hash("c")])).money).toMatchObject({ paid: 60000, asked: 0, available: 210000 });

    // A fresh sign-in link signs every browser out; tables stay unreadable to app_user.
    await as(founder, "select app.founder_update_affiliate($1,null,$2,$3,null)::text as v", [aff, hash("e"), token("e")]);
    expect(await as(null, "select app.partner_view($1,false) as v", [hash("c")])).toBeNull();
    for (const t of ["coupons", "affiliates", "affiliate_devices", "affiliate_earnings", "affiliate_payouts"])
      await expect(db.query(`select * from app.${t}`)).rejects.toThrow();
  } finally {
    await db.close();
  }
});
