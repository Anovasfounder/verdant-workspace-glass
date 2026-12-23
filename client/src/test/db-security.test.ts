// Row-level security against a real database. Skipped unless DATABASE_URL_TEST is set:
// point it at a throwaway Neon branch that has the migrations applied, connected as
// app_user (the same role the app uses). Run: DATABASE_URL_TEST=... bun run test
import { describe, expect, it } from "bun:test";
import { neon } from "@neondatabase/serverless";

const url = process.env["DATABASE_URL_TEST"];
const sql = url ? neon(url) : null;
const userA = crypto.randomUUID(), userB = crypto.randomUUID();
const tag = crypto.randomUUID().slice(0, 8);
// Chat bodies must be sealed with one of the conversation's keys (drizzle/0017_chat_e2e.sql).
const devKey = "K".repeat(87);
const newKey = (cid: string, keyId: string) => q`select app.chat_e2e(${cid}, null, ${JSON.stringify({ op: "share", publicKey: devKey, create: keyId, keys: [] })}::jsonb)`;
const sealed = (keyId: string) => `e2e1.${keyId}.${"A".repeat(16)}.${"B".repeat(32)}`;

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
    await as(userA, q`select app.ensure_workspace('Alice', 'a@example.com', 'Alice Studio')`, q`insert into clients (workspace_id, id, name, company) values (app.workspace_id(), ${`c-${tag}`}, 'Asha', 'Asha Foods')`, project(`p-${tag}`, `c-${tag}`));
    await as(userB, q`select app.ensure_workspace('Bob', 'b@example.com', 'Bob Studio')`);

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

  it("isolates record writes and refuses stale versions",async()=>{
    const item={id:"lead",bucket:"leads",previous:null,revision:crypto.randomUUID(),payload:{name:"A"}};
    const save=(row:unknown)=>q`select app.write_records(${JSON.stringify([row])}::jsonb)`;
    await as(userA,save(item));
    const [hidden]=await as(userB,q`select * from app.read_records()`);
    expect(hidden).toEqual([]);
    await expect(as(userA,save({...item,previous:crypto.randomUUID()}))).rejects.toThrow();
    await as(userA,save({...item,previous:item.revision,payload:null}));
    const [rows]=await as(userA,q`select * from app.read_records()`);
    expect(rows).toEqual([]);
  });

  it("deduplicates chat retries and denies foreign workspaces and unapproved devices",async()=>{
    const cid="c-"+tag, keyId=crypto.randomUUID();
    await as(userA,newKey(cid,keyId));
    await expect(as(userA,q`select app.chat(${cid},null,${JSON.stringify({op:"send",kind:"normal",text:"hello",id:crypto.randomUUID()})}::jsonb)`)).rejects.toThrow(/message_not_encrypted/);
    const msg={op:"send",kind:"normal",text:sealed(keyId),id:crypto.randomUUID()};
    const send=q`select app.chat(${cid},null,${JSON.stringify(msg)}::jsonb) as page`;
    await as(userA,send);
    const [again]=await as(userA,send);
    expect(again![0]!["page"].messages).toHaveLength(1);
    await expect(as(userB,send)).rejects.toThrow();
    await expect(Promise.resolve(sql!`select app.chat(${cid},'bad','{"op":"read"}')`)).rejects.toThrow();
  });

  it("sees nothing at all without a verified user", async () => {
    expect(await sql!`select id from projects`).toEqual([]);
  });
});

describe.skipIf(!sql)("teammate invites (RLS)", () => {
  const owner = crypto.randomUUID(), mate = crypto.randomUUID(), stranger = crypto.randomUUID();
  const mateEmail = `mate-${tag}@example.com`;
  const hash = `hash-${tag}`;

  it("lets an owner add a teammate only as not-yet-joined", async () => {
    await as(owner, q`select app.ensure_workspace('Cara', ${`cara-${tag}@example.com`}, 'Cara Studio')`,
      q`insert into members (workspace_id, id, name, email, role, title) values (app.workspace_id(), 'm-mate', 'Mo', ${mateEmail}, 'designer', 'Designer')`);
    await expect(as(owner, q`insert into members (workspace_id, id, name, email, role, title, status) values (app.workspace_id(), 'm-active', 'A', 'a@x.in', 'designer', 'D', 'active')`)).rejects.toThrow();
    await expect(as(owner, q`update members set status = 'active' where id = 'm-mate'`)).rejects.toThrow();
  });

  it("keeps invite links to the workspace's owners and admins", async () => {
    await as(owner, q`insert into member_invites (workspace_id, id, member_id, token, token_hash, created_by, expires_at)
      values (app.workspace_id(), 'i-1', 'm-mate', 'tok', ${hash}, app.user_id(), now() + interval '7 days')`);
    const [seen] = await as(stranger, q`select id from member_invites`);
    expect(seen).toEqual([]);
    const [info] = await as(stranger, q`select studio, member_email, state from app.invite_info(${hash})`);
    expect(info).toEqual([{ studio: "Cara Studio", member_email: mateEmail, state: "open" }]);
  });

  it("refuses an account whose email doesn't match", async () => {
    await expect(as(stranger, q`select * from app.accept_invite(${hash}, 'someone@else.in')`)).rejects.toThrow(/wrong_email/);
  });

  it("joins the invited account, giving up its own empty workspace", async () => {
    await as(mate, q`select app.ensure_workspace('Mo', ${mateEmail}, 'Mo Studio')`);
    const [joined] = await as(mate, q`select joined_studio, joined_member from app.accept_invite(${hash}, ${mateEmail.toUpperCase()})`);
    expect(joined).toEqual([{ joined_studio: "Cara Studio", joined_member: "m-mate" }]);

    const [[me], [ownerWs]] = await Promise.all([as(mate, q`select workspace_id, member_id, role from app.me()`), as(owner, q`select app.workspace_id() as id`)]);
    expect(me![0]).toEqual({ workspace_id: ownerWs![0]!["id"], member_id: "m-mate", role: "designer" });
    const [team] = await as(owner, q`select id, status from members order by id`);
    expect(team).toEqual([{ id: "m-mate", status: "active" }, { id: "owner", status: "active" }]);
    const [own] = await as(mate, q`select id from workspaces where owner_user_id = ${mate}`);
    expect(own).toEqual([]);
  });

  it("works once, and lets the same person back in", async () => {
    const [info] = await as(stranger, q`select state from app.invite_info(${hash})`);
    expect(info).toEqual([{ state: "used" }]);
    const [again] = await as(mate, q`select joined_member from app.accept_invite(${hash}, ${mateEmail})`);
    expect(again).toEqual([{ joined_member: "m-mate" }]);
    await expect(as(stranger, q`select * from app.accept_invite(${hash}, ${mateEmail})`)).rejects.toThrow(/invite_inactive/);
  });

  it("gives the teammate their role, not the owner's", async () => {
    await expect(as(mate, q`insert into members (workspace_id, id, name, email, role, title) values (app.workspace_id(), 'm-y', 'Y', 'y@x.in', 'admin', 'Y')`)).rejects.toThrow();
    const [invites] = await as(mate, q`select id from member_invites`);
    expect(invites).toEqual([]);
    // No new link for someone who already joined.
    await expect(as(owner, q`insert into member_invites (workspace_id, id, member_id, token, token_hash, expires_at)
      values (app.workspace_id(), 'i-2', 'm-mate', 't2', ${`${hash}-2`}, now() + interval '7 days')`)).rejects.toThrow();
  });

  it("applies changes to section access on the next transaction",async()=>{
    const change=JSON.stringify([{bucket:"leads",id:"l",revision:crypto.randomUUID(),payload:{id:"l"}}]);
    await expect(as(mate,q`select app.write_records(${change}::jsonb)`)).rejects.toThrow();
    await as(owner,q`update members set sections=array['leads'] where id='m-mate'`);
    await as(mate,q`select app.write_records(${change}::jsonb)`);
    await as(owner,q`update members set sections='{}' where id='m-mate'`);
    const [hidden]=await as(mate,q`select * from app.read_records()`);
    expect(hidden).toEqual([]);
  });

  it("shows everyone the business settings but lets only the owner and admins change them", async () => {
    const row = (previous: string | null, revision: string, gst: boolean) => JSON.stringify([{ bucket: "business", id: "single", previous, revision, payload: { gst } }]);
    const first = crypto.randomUUID();
    await expect(as(mate, q`select app.write_records(${row(null, first, false)}::jsonb)`)).rejects.toThrow();
    await as(owner, q`select app.write_records(${row(null, first, true)}::jsonb)`);
    const [seen] = await as(mate, q`select payload from app.read_records() where bucket='business'`);
    expect(seen).toEqual([{ payload: { gst: true } }]);
    await expect(as(mate, q`select app.write_records(${row(first, crypto.randomUUID(), false)}::jsonb)`)).rejects.toThrow();
  });

  it("puts the saved services on the public page, and the page's own until then", async () => {
    const save = (bucket: string, payload: unknown, previous: string | null = null, revision: string = crypto.randomUUID()) =>
      as(owner, q`select app.write_records(${JSON.stringify([{ bucket, id: "single", previous, revision, payload }])}::jsonb)`);
    const slug = `studio-${crypto.randomUUID().slice(0, 8)}`;
    const shown = async () => (await q`select app.public_page(${slug}, false) as page`)[0]!["page"].services;
    await as(owner, q`select app.claim_page(${slug})`);
    await save("marketing", { page: { published: true, services: ["Old list"] } });
    expect(await shown()).toEqual(["Old list"]);
    const [[row]] = (await as(owner, q`select revision from app.read_records() where bucket='business'`)) as { revision: string }[][];
    await save("business", { gst: true, services: ["Video editing"] }, row!.revision);
    expect(await shown()).toEqual(["Video editing"]);
  });

  it("keeps personal tasks private from other members", async () => {
    const change = JSON.stringify([{ bucket: "profile", id: "single", revision: crypto.randomUUID(),
      payload: { todos: [{ id: "task", text: "Review contract", done: false }] } }]);
    await as(owner, q`select app.write_records(${change}::jsonb)`);
    const [mine] = await as(owner, q`select payload from app.read_records() where bucket='profile'`);
    const [theirs] = await as(mate, q`select payload from app.read_records() where bucket='profile'`);
    expect(mine).toHaveLength(1);
    expect(theirs).toEqual([]);
  });

  it("ends access when the owner removes them", async () => {
    await as(owner, q`delete from members where id = 'm-mate'`);
    // app.me() finds no member row: one row of nulls, so every policy sees no workspace.
    const [me, clients] = await as(mate, q`select workspace_id from app.me()`, q`select id from clients`);
    expect(me).toEqual([{ workspace_id: null }]);
    expect(clients).toEqual([]);
  });
});


describe.skipIf(!sql)("messages (RLS)", () => {
  const studio = crypto.randomUUID(), outsider = crypto.randomUUID();
  const client = `c-msg-${tag}`, msgKey = crypto.randomUUID();

  it("lets the studio write only as itself, and fills in what it shouldn't choose", async () => {
    await as(studio, q`select app.ensure_workspace('Arjun', ${`arjun-${tag}@example.com`}, 'Arjun Studio')`,
      q`insert into clients (workspace_id, id, name, company) values (app.workspace_id(), ${client}, 'Asha', 'Asha Foods')`, newKey(client, msgKey));
    const [sent] = await as(studio, q`insert into messages (workspace_id, id, client_id, sender, member_id, author, kind, body, read_at)
      values (app.workspace_id(), ${`m1-${tag}`}, ${client}, 'studio', app.member_id(), 'Someone else', 'revision', ${sealed(msgKey)}, now()) returning author, round, status, read_at`);
    expect(sent).toEqual([{ author: "Arjun", round: 1, status: "open", read_at: null }]);
    await expect(as(studio, q`insert into messages (workspace_id, id, client_id, sender, member_id, kind, body) values (app.workspace_id(), ${`m2-${tag}`}, ${client}, 'client', app.member_id(), 'text', ${sealed(msgKey)})`)).rejects.toThrow();
  });

  it("never edits, deletes or fakes read receipts", async () => {
    await expect(as(studio, q`update messages set body = 'changed' where id = ${`m1-${tag}`}`)).rejects.toThrow();
    await expect(as(studio, q`update messages set read_at = now() where id = ${`m1-${tag}`}`)).rejects.toThrow();
    await expect(as(studio, q`delete from messages where id = ${`m1-${tag}`}`)).rejects.toThrow();
    const [done] = await as(studio, q`update messages set status = 'done' where id = ${`m1-${tag}`} returning status`);
    expect(done).toEqual([{ status: "done" }]);
  });

  it("keeps threads inside the workspace", async () => {
    await as(outsider, q`select app.ensure_workspace('Zed', ${`zed-${tag}@example.com`}, 'Zed Studio')`);
    const [seen] = await as(outsider, q`select id from messages`);
    expect(seen).toEqual([]);
  });

  it("lets a client device in only with the messages permission", async () => {
    await expect(as(outsider, q`select app.client_messages('no-such-device')`)).rejects.toThrow(/not_allowed/);
  });
});

describe.skipIf(!sql)("document delivery", () => {
  it("shows only published documents to the approved recipient and stops after link revocation", async () => {
    const owner = crypto.randomUUID();
    const cid = `recipient-${tag}`;
    const hash = crypto.randomUUID(), device = crypto.randomUUID();
    await as(owner,
      q`select app.ensure_workspace('Owner', 'owner@example.org', 'Studio')`,
      q`insert into clients(workspace_id,id,name,company,portal)
        values(app.workspace_id(),${cid},'Test','Agency','{"enabled":true,"permissions":["documents"]}')`,
      q`insert into client_links(workspace_id,id,client_id,token,token_hash,created_by)
        values(app.workspace_id(),'link',${cid},'test',${hash},app.user_id())`);
    await as(owner, project("private", cid),
      q`select app.project_files('{"op":"portal","project":"private","shared":false}'::jsonb)`);
    const [projects] = await as(owner, q`select portal_shared from projects where id='private'`);
    expect(projects).toEqual([{ portal_shared: false }]);
    const rows = ["draft", "sent", "void", "invoice"].map((id) => ({
      bucket: "docs", id, previous: null, revision: crypto.randomUUID(),
      payload: { id, clientId: cid, kind: id === "invoice" ? "invoice" : "contract",
        stage: id === "invoice" ? "sent" : id, needsSignature: true, history: [] },
    }));
    await as(owner, q`select app.write_records(${JSON.stringify(rows)}::jsonb)`);
    await sql!`select app.request_device(${hash},'browser',${device},'1234','Test browser','')`;
    const read = async () => (await sql!`select app.portal_documents(${device}) as docs`)[0]!.docs;
    expect(await read()).toEqual([]);
    await as(owner, q`update client_devices set status='approved',pair_code=null where id='browser'`);
    expect(await read()).toMatchObject([{ id: "sent" }]);
    await sql!`select app.portal_documents(${device},'sent','sign','Test Signer')`;
    expect(await read()).toMatchObject([{ stage: "signed", signedBy: "Test Signer" }]);
    await as(owner, q`update client_links set revoked_at=now() where id='link'`);
    expect(await read()).toEqual([]);
  });
});
