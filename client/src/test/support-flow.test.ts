import { expect, test } from "bun:test";
import { cloudStore } from "@/lib/records";
import { ticketsStore } from "@/lib/session";
import { setAccountScope } from "@/lib/store";
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import {
  choices,
  fileError,
  maxAttachment,
  supportTopics,
} from "@/data/support";

test("connecting a workspace preserves unsent tickets for their original account only", () => {
  const account = crypto.randomUUID();
  const draft = {
    id: "T-local",
    topic: "Billing",
    text: "Question",
    at: "2026-12-22",
    status: "open",
  } as const;
  const writes: string[] = [];
  try {
    setAccountScope(account);
    ticketsStore.set([draft]);
    const { seeds } = cloudStore("workspace", [
      {
        bucket: "tickets",
        id: "T-remote",
        payload: { ...draft, id: "T-remote" },
        revision: crypto.randomUUID(),
      },
    ]);
    setAccountScope(crypto.randomUUID(), seeds, true);
    expect(ticketsStore.get()).toEqual([]);
    setAccountScope(account, seeds, true, (key) => writes.push(key));
    expect(ticketsStore.get()).toEqual([draft]);
    ticketsStore.set([]);
    expect(writes).toEqual([]);
    setAccountScope(account);
    expect(ticketsStore.get()).toEqual([]);
  } finally {
    setAccountScope("");
  }
});

test("every support category offers a fallback and attachments are bounded", () => {
  for (const topic of supportTopics)
    expect(choices(topic)).toContain("Something else");
  expect(fileError(new File(["hi"], "report.png", { type: "image/png" }))).toBe(
    "",
  );
  expect(
    fileError(new File(["hi"], "data.html", { type: "text/html" })),
  ).toBeTruthy();
  expect(
    fileError(
      new File([new Uint8Array(maxAttachment + 1)], "huge.pdf", {
        type: "application/pdf",
      }),
    ),
  ).toBeTruthy();
});

test("a private request reaches Queries, notes stay private, replies reopen and deletion removes the attachment", async () => {
  const db = new PGlite();
  try {
    for (const name of readdirSync("drizzle")
      .filter((n) => n.endsWith(".sql"))
      .sort())
      await db.exec(readFileSync("drizzle/" + name, "utf8"));
    const [sender, other, admin, file] = Array.from({ length: 4 }, () =>
      crypto.randomUUID(),
    ) as [string, string, string, string];
    const actor = async (id: string) => {
      await db.query("select set_config('app.user_id',$1,false)", [id]);
    };
    await db.query("insert into app.founders(user_id) values ($1)", [admin]);
    await db.exec("set role app_user");
    await actor(sender);
    await db.exec(
      "select app.ensure_workspace('Sam','sam@example.org','Studio')",
    );
    const ticket = {
      id: "T-1",
      topic: "Billing",
      issue: "Tax invoice or GST",
      text: "My invoice is missing",
      status: "open",
      at: "2026-12-23",
      attachment: { id: file, name: "bill.pdf", size: 5 },
    };
    const add = (data: string) =>
      db.query("select app.create_support($1::jsonb,$2)", [
        JSON.stringify(ticket),
        data,
      ]);
    const inbox = async () =>
      (
        await db.query<{ tickets: import("@/data/admin").Ticket[] }>(
          "select app.founder_tickets() as tickets",
        )
      ).rows[0]!.tickets;
    const thread = async () =>
      (
        await db.query<{
          threads: import("@/app/actions/support").SupportThreads;
        }>("select app.my_support() as threads")
      ).rows[0]!.threads["T-1"];
    const download = async () =>
      (await db.query("select * from app.support_file($1)", [file])).rows;
    await expect(add("")).rejects.toThrow();
    expect(await thread()).toBeUndefined();
    await add("JVBERi0=");
    expect(await download()).toEqual([
      { filename: "bill.pdf", data: "JVBERi0=" },
    ]);
    await expect(inbox()).rejects.toThrow();
    await actor(other);
    expect(await thread()).toBeUndefined();
    expect(await download()).toEqual([]);
    await expect(
      db.exec("select app.finish_support('T-1',false)"),
    ).rejects.toThrow();
    await actor(admin);
    const [t] = await inbox();
    expect(t?.audience).toBe(sender);
    expect(t?.person).toBe("Sam");
    expect(t?.email).toBe("sam@example.org");
    expect(t?.issue).toBe(ticket.issue);
    expect(t?.attachment).toEqual(ticket.attachment);
    expect(await download()).toHaveLength(1);
    const respond = (
      body: string | null,
      note: boolean,
      status: string | null,
    ) =>
      db.query("select app.founder_ticket($1,$2,'T-1',$3,$4,$5,null)", [
        t!.workspace,
        sender,
        body,
        note,
        status,
      ]);
    await respond("Internal", true, null);
    expect((await inbox())[0]?.status).toBe("open");
    await respond("Please check now", false, null);
    await actor(sender);
    expect((await thread())?.status).toBe("waiting");
    expect((await thread())?.messages.map((m) => m.body)).toEqual([
      "Please check now",
    ]);
    await db.exec("select app.my_support_reply('T-1','Still missing')");
    await actor(admin);
    expect((await inbox())[0]?.status).toBe("open");
    await respond(null, false, "resolved");
    await actor(sender);
    expect((await thread())?.status).toBe("resolved");
    await db.exec("select app.my_support_reply('T-1','Please reopen')");
    await expect(
      db.exec("select app.finish_support('T-1',true)"),
    ).rejects.toThrow();
    await db.exec(
      "select app.finish_support('T-1',false);select app.finish_support('T-1',true)",
    );
    expect(await download()).toEqual([]);
    await actor(admin);
    expect(await inbox()).toEqual([]);
  } finally {
    await db.close();
  }
}, 30000);
