import { PGlite } from "@electric-sql/pglite";
import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";

// drizzle/0034_gift_links.sql: founders make /gift/<token> links; owners unwrap them.
const hash = (c: string) => c.repeat(64);
const token = (c: string) => c.repeat(43);

test("gift links: made by founders, unwrapped once per account by workspace owners, within uses and dates", async () => {
  const db = new PGlite();
  try {
    for (const name of readdirSync("drizzle").filter((n) => n.endsWith(".sql")).sort())
      await db.exec(readFileSync("drizzle/" + name, "utf8"));
    const founder = crypto.randomUUID(), a = crypto.randomUUID(), b = crypto.randomUUID(), c = crypto.randomUUID(), nobody = crypto.randomUUID();
    await db.query("insert into app.founders(user_id) values ($1)", [founder]);
    await db.exec("set role app_user");
    const as = async <T = Record<string, unknown>>(id: string | null, text: string, params: unknown[] = []) => {
      await db.query("select set_config('app.user_id',$1,false)", [id ?? ""]);
      return (await db.query<{ v: T }>(text, params)).rows[0]?.v as T;
    };
    const make = (who: string, h: string, t: string, plan: string, days: number, uses: number, valid = 30) =>
      as<string>(who, "select app.founder_make_gift_link($1, $2, $3, $4, $5, $6, 'Asha', ' Anubhav ', 'Enjoy!', 'beta')::text as v", [h, t, plan, days, uses, valid]);
    const claim = (who: string, h: string) => as<{ plan: string; ends: string }>(who, "select app.claim_gift($1, false) as v", [h]);
    for (const [u, n] of [[a, "A"], [b, "B"], [c, "C"]] as const)
      await as(u, `select app.ensure_workspace('${n}', '${n.toLowerCase()}@example.com', '${n} Studio')::text as v`);

    // Only founders make links; plans and lengths are checked.
    await expect(make(a, hash("a"), token("a"), "pro", 30, 1)).rejects.toThrow();
    await expect(make(founder, hash("a"), token("a"), "starter", 30, 1)).rejects.toThrow();
    await expect(make(founder, hash("a"), token("a"), "pro", 30, 1, 0)).rejects.toThrow(/gift:valid/);
    await make(founder, hash("a"), token("a"), "pro", 30, 2);

    // Anyone (signed out too) can read what's inside; no secrets come back.
    const info = await as(null, "select app.gift_info($1) as v", [hash("a")]);
    expect(info).toMatchObject({ plan: "pro", days: 30, for: "Asha", from: "Anubhav", message: "Enjoy!", state: "open", claimed: false });
    expect(JSON.stringify(info)).not.toContain(token("a"));
    expect(await as(null, "select app.gift_info($1) as v", [hash("f")])).toBeNull();

    // Unwrapping: signed in, owners only, once per account.
    await expect(claim(nobody, hash("a"))).rejects.toThrow(/gift:owner/);
    await expect(as(null, "select app.claim_gift($1, false) as v", [hash("a")])).rejects.toThrow();
    expect(await claim(a, hash("a"))).toMatchObject({ plan: "pro" });
    await expect(claim(a, hash("a"))).rejects.toThrow(/gift:claimed/);
    expect(await as(a, "select app.gift_info($1) as v", [hash("a")])).toMatchObject({ claimed: true });
    expect(await as(a, "select app.lee_take() as v")).toMatchObject({ ok: true, limit: 500, plan: "pro" });
    expect(await as(a, "select app.billing_state(false) as v")).toMatchObject({ current: { plan: "pro", gift: true } });
    expect(await claim(b, hash("a"))).toMatchObject({ plan: "pro" });
    // Two uses, both gone.
    await expect(claim(c, hash("a"))).rejects.toThrow(/gift:used/);
    expect(await as(null, "select app.gift_info($1) as v", [hash("a")])).toMatchObject({ state: "used" });

    // Days stack on time already left on the same plan.
    await make(founder, hash("b"), token("b"), "pro", 10, 5);
    const first = Date.parse((await as<{ current: { ends: string } }>(a, "select app.billing_state(false) as v")).current.ends);
    const stacked = Date.parse((await claim(a, hash("b"))).ends);
    expect(Math.round((stacked - first) / 86_400_000)).toBe(10);

    // Never a step down: with Agency running, a Pro gift is refused; Agency itself still stacks.
    await make(founder, hash("e"), token("e"), "agency", 30, 5);
    await make(founder, hash("9"), token("9"), "pro", 30, 5);
    expect(await claim(b, hash("e"))).toMatchObject({ plan: "agency" });
    await expect(claim(b, hash("9"))).rejects.toThrow(/gift:better/);
    expect(await as(b, "select app.billing_state(false) as v")).toMatchObject({ current: { plan: "agency" } });

    // Turned off: refused, and founders see who claimed what.
    const off = await make(founder, hash("c"), token("c"), "agency", 30, 10);
    await expect(as(a, "select app.founder_end_gift_link($1::uuid)::text as v", [off])).rejects.toThrow();
    await as(founder, "select app.founder_end_gift_link($1::uuid)::text as v", [off]);
    await expect(claim(c, hash("c"))).rejects.toThrow(/gift:off/);
    const links = await as<{ token: string; used: number; state: string; claims: { email: string }[] }[]>(founder, "select app.founder_gift_links() as v");
    expect(links.map((l) => [l.token[0], l.used, l.state])).toEqual([["c", 0, "off"], ["9", 0, "open"], ["e", 1, "open"], ["b", 1, "open"], ["a", 2, "used"]]);
    expect(links[4]!.claims.map((x) => x.email).sort()).toEqual(["a@example.com", "b@example.com"]);
    await expect(as(a, "select app.founder_gift_links() as v")).rejects.toThrow();

    // Expired links are refused; tables can't be read or written directly.
    await make(founder, hash("d"), token("d"), "pro", 30, 1, 1);
    await db.exec("reset role");
    await db.query("update app.gift_links set expires = now() - interval '1 minute' where token_hash = $1", [hash("d")]);
    await db.exec("set role app_user");
    await expect(claim(c, hash("d"))).rejects.toThrow(/gift:expired/);
    await expect(as(founder, "select count(*)::int as v from app.gift_links")).rejects.toThrow();
    await expect(as(founder, "update app.gift_links set used = 0 returning 1 as v")).rejects.toThrow();
  } finally {
    await db.close();
  }
});
