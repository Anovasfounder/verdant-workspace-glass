import { PGlite } from "@electric-sql/pglite";
import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";

// drizzle/0032_founder_lee.sql: founders test Lee without using up the workspace's monthly answers.
test("a founder's Lee questions don't count; everyone else still stops at the plan's limit", async () => {
  const db = new PGlite();
  try {
    for (const name of readdirSync("drizzle").filter((n) => n.endsWith(".sql")).sort())
      await db.exec(readFileSync("drizzle/" + name, "utf8"));
    const founder = crypto.randomUUID(), other = crypto.randomUUID();
    await db.query("insert into app.founders(user_id) values ($1)", [founder]);
    await db.exec("set role app_user");
    const as = async (id: string, text: string) => {
      await db.query("select set_config('app.user_id',$1,false)", [id]);
      return (await db.query<{ v: Record<string, unknown> }>(text)).rows[0]?.v;
    };
    await as(founder, "select app.ensure_workspace('Founder', 'f@example.com', 'Founder Studio')::text as v");
    await as(other, "select app.ensure_workspace('Other', 'o@example.com', 'Other Studio')::text as v");

    for (let i = 0; i < 25; i++)
      expect(await as(founder, "select app.lee_take() as v")).toMatchObject({ ok: true, used: 0, limit: 20, founder: true });
    await as(founder, "select app.lee_return()::text as v");
    expect(await as(founder, "select app.plan_usage() as v")).toMatchObject({ lee: 0 });

    for (let i = 1; i <= 20; i++) expect(await as(other, "select app.lee_take() as v")).toMatchObject({ ok: true, used: i });
    expect(await as(other, "select app.lee_take() as v")).toMatchObject({ ok: false, used: 20 });
  } finally {
    await db.close();
  }
});
