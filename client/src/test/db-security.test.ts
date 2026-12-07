// Row-level security against a real database. Skipped unless DATABASE_URL_TEST is set:
// point it at a throwaway Neon branch that has the migrations applied, connected as
// app_user (the same role the app uses). Run: DATABASE_URL_TEST=... bun run test
import { describe, expect, it } from "bun:test";
import { neon } from "@neondatabase/serverless";

const url = process.env["DATABASE_URL_TEST"];
const sql = url ? neon(url) : null;
const userA = crypto.randomUUID(), userB = crypto.randomUUID();
const tag = crypto.randomUUID().slice(0, 8);

/** Runs statements as one transaction for `user`, like the app does. Returns each result's rows. */
async function as(user: string, ...queries: ReturnType<NonNullable<typeof sql>>[]) {
  const results = await sql!.transaction([sql!`select set_config('app.user_id', ${user}, true)`, ...queries]);
  return results.slice(1) as unknown as Record<string, unknown>[][];
}
const q = (strings: TemplateStringsArray, ...values: unknown[]) => sql!(strings, ...values);
const project = (id: string, client: string) => q`
  insert into projects (workspace_id, id, client_id, name, type, commitments, quote)
  values (app.workspace_id(), ${id}, ${client}, 'Store', 'Website', '{}'::jsonb, '{"items":[],"gst":false,"discount":0}'::jsonb)`;

describe.skipIf(!sql)("database security (RLS)", () => {
  it("runs as a role that cannot bypass RLS", async () => {
    const [row] = await sql!`select rolbypassrls, rolsuper from pg_roles where rolname = current_user`;
    expect(row).toEqual({ rolbypassrls: false, rolsuper: false });
  });

  it("creates a workspace per user and keeps each one's rows to itself", async () => {
    await as(userA, q`select app.ensure_workspace('Alice', 'a@example.com')`, q`insert into clients (workspace_id, id, name, company) values (app.workspace_id(), ${`c-${tag}`}, 'Asha', 'Asha Foods')`, project(`p-${tag}`, `c-${tag}`));
    await as(userB, q`select app.ensure_workspace('Bob', 'b@example.com')`);

    const [aSees] = await as(userA, q`select id from projects`);
    expect(aSees!.map((r) => r["id"])).toContain(`p-${tag}`);
    // B queries with no WHERE at all and still sees nothing of A's.
    const [bProjects, bClients, bMembers] = await as(userB, q`select id from projects`, q`select id from clients`, q`select name from members`);
    expect(bProjects).toEqual([]);
    expect(bClients).toEqual([]);
    expect(bMembers!.map((r) => r["name"])).toEqual(["Bob"]);
  });

  it("stops another workspace from changing or deleting rows", async () => {
    const [updated, deleted] = await as(userB, q`update projects set name = 'pwned' where id = ${`p-${tag}`} returning id`, q`delete from projects where id = ${`p-${tag}`} returning id`);
    expect(updated).toEqual([]);
    expect(deleted).toEqual([]);
    const [still] = await as(userA, q`select name from projects where id = ${`p-${tag}`}`);
    expect(still).toEqual([{ name: "Store" }]);
  });

  it("rejects a project that points at another workspace's client", async () => {
    await expect(as(userB, project(`p2-${tag}`, `c-${tag}`))).rejects.toThrow();
  });

  it("rejects writing rows into another workspace", async () => {
    const [ws] = await as(userA, q`select app.workspace_id() as id`);
    await expect(as(userB, q`insert into clients (workspace_id, id, name, company) values (${ws![0]!["id"]}, 'c-x', 'X', 'X')`)).rejects.toThrow();
  });

  it("protects the owner row and member sign-in links", async () => {
    const [demoted] = await as(userA, q`update members set role = 'designer' where id = 'owner' returning id`);
    expect(demoted).toEqual([]);
    await expect(as(userA, q`update members set user_id = ${userB} where id = 'owner'`)).rejects.toThrow();
    await expect(as(userA, q`insert into members (workspace_id, id, user_id, name, email, role, title) values (app.workspace_id(), 'm-x', ${userB}, 'X', 'x@x.in', 'admin', 'X')`)).rejects.toThrow();
  });

  it("sees nothing at all without a verified user", async () => {
    expect(await sql!`select id from projects`).toEqual([]);
  });
});
