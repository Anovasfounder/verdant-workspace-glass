// Row-level security against a real database. Skipped unless DATABASE_URL_TEST is set:
// point it at a throwaway Neon branch that has the migrations applied, connected as
// app_user (the same role the app uses). Run: DATABASE_URL_TEST=... bun run test
import { describe, expect, it } from "bun:test";
import { neon } from "@neondatabase/serverless";
import { allPlans } from "@/data/billing";

const url = process.env["DATABASE_URL_TEST"];
const sql = url ? neon(url) : null;
const userA = crypto.randomUUID(), userB = crypto.randomUUID();
const tag = crypto.randomUUID().slice(0, 8);
/** Lee's hourly run token, claimed once (45 minutes apart) and shared by the tests that need it. */
let runToken: string | null = null;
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

/** Puts the caller's workspace on a paid plan the way a real purchase does (live keys). */
const buy = (plan: string, days = 0) => {
  const id = `order_${crypto.randomUUID().replaceAll("-", "")}`;
  const paid = [{ id: `pay_${id}`, amount: 100, at: Math.floor(Date.now() / 1000) - days * 86_400, receipt: null }];
  return [q`select app.billing_start(${id}, ${plan}, 'monthly', 100, false, null)`, q`select app.billing_apply(${id}, 'paid', null, ${JSON.stringify(paid)}::jsonb)`] as const;
};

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

  it("shares rate limits and clears only sign-in and email-code counts", async () => {
    const key = `signin:account:1.2.3.4:${tag}@example.com`;
    const check = JSON.stringify([{ k: key, l: 2, w: 60_000 }]);
    const hit = async () => Number((await sql!`select app.rate_hit(${check}::jsonb) as w`)[0]!["w"]);
    expect(await hit()).toBe(0);
    expect(await hit()).toBe(0);
    expect(await hit()).toBeGreaterThan(0);
    await sql!`select app.rate_clear(${key})`;
    expect(await hit()).toBe(0);
    for (const bad of [`2fa:${tag}`, `signin:ip:${tag}`, `enquiry:${tag}`, "%", ""]) {
      await expect(Promise.resolve(sql!`select app.rate_clear(${bad})`)).rejects.toThrow();
    }
    await expect(Promise.resolve(sql!`select * from app.rate_limits`)).rejects.toThrow();
  });
});

describe.skipIf(!sql)("teammate invites (RLS)", () => {
  const owner = crypto.randomUUID(), mate = crypto.randomUUID(), stranger = crypto.randomUUID();
  const mateEmail = `mate-${tag}@example.com`;
  const hash = `hash-${tag}`;

  it("lets an owner add a teammate only as not-yet-joined", async () => {
    await as(owner, q`select app.ensure_workspace('Cara', ${`cara-${tag}@example.com`}, 'Cara Studio')`, ...buy("studio"),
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
    // A designer can't make invite links or change anyone's role, their own included. "View as" in
    // the browser never reaches the server, so this is what limits a teammate whatever the screen shows.
    await expect(as(mate, q`insert into member_invites (workspace_id, id, member_id, token, token_hash, created_by, expires_at)
      values (app.workspace_id(), 'i-mate', 'm-mate', 'tm', ${`${hash}-mate`}, app.user_id(), now() + interval '7 days')`)).rejects.toThrow();
    await as(mate, q`update members set role = 'admin' where id = 'm-mate'`).catch(() => null);
    await as(mate, q`update members set role = 'designer', sections = '{}' where id = 'owner'`).catch(() => null);
    await as(mate, q`delete from members where id = 'owner'`).catch(() => null);
    const [roles] = await as(owner, q`select id, role from members order by id`);
    expect(roles).toEqual([{ id: "m-mate", role: "designer" }, { id: "owner", role: "owner" }]);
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
      q`select app.ensure_workspace('Owner', 'owner@example.org', 'Studio')`, ...buy("pro"),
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

describe.skipIf(!sql)("plan limits", () => {
  const over = (what: string) => new RegExp(`plan_limit:${what}:`);
  const client = (id: string, status = "active") => q`insert into clients (workspace_id, id, name, company, status) values (app.workspace_id(), ${`${id}-${tag}`}, 'N', 'C', ${status}::client_status)`;
  const work = (id: string, c: string) => project(`${id}-${tag}`, `${c}-${tag}`);
  const mate = (id: string) => q`insert into members (workspace_id, id, name, email, role, title) values (app.workspace_id(), ${id}, 'M', ${`${id}@x.in`}, 'designer', 'D')`;
  const link = (id: string, c: string) => q`insert into client_links (workspace_id, id, client_id, token, token_hash, created_by) values (app.workspace_id(), ${id}, ${`${c}-${tag}`}, 't', ${`${id}-${tag}`}, app.user_id())`;
  const record = (bucket: string, id: string) => q`select app.write_records(${JSON.stringify([{ bucket, id, previous: null, revision: crypto.randomUUID(), payload: { id } }])}::jsonb)`;
  const file = (id: string, size: number) => q`select app.project_files(${JSON.stringify({ op: "add", project: `p1-${tag}`, id, name: "a.png", size, kind: "design", key: id })}::jsonb)`;
  const studio = async (name: string) => { const id = crypto.randomUUID(); await as(id, q`select app.ensure_workspace(${name}, ${`${name}-${tag}@example.com`}, ${name})`); return id; };

  it("has the same numbers as the pricing page", async () => {
    for (const { id, limits: l } of allPlans) {
      const [row] = await sql!`select clients, projects, seats, storage::text, lee, portal, meetings, brand from app.plan_limits(${id})`;
      expect(row).toEqual({ clients: l.clients, projects: l.projects, seats: l.seats, storage: String(l.storageGb * 1e9), lee: l.lee, portal: l.portal, meetings: l.meetings, brand: l.brand });
    }
    expect(await sql!`select clients from app.plan_limits('no-such-plan')`).toEqual([{ clients: 3 }]);
  });

  it("holds Starter to 3 active clients and 2 running projects, however they become active", async () => {
    const u = await studio("Starter");
    await as(u, client("a"), client("b"), client("c"), client("d", "lead"));
    await expect(as(u, client("e"))).rejects.toThrow(over("clients"));
    await expect(as(u, q`update clients set status = 'active' where id = ${`d-${tag}`}`)).rejects.toThrow(over("clients"));
    await as(u, q`update clients set status = 'past' where id = ${`a-${tag}`}`, q`update clients set status = 'active' where id = ${`d-${tag}`}`);
    await as(u, work("p1", "b"), work("p2", "b"));
    await expect(as(u, work("p3", "b"))).rejects.toThrow(over("projects"));
    await as(u, q`update projects set archived_at = now() where id = ${`p1-${tag}`}`, work("p3", "b"));
    await expect(as(u, q`update projects set archived_at = null where id = ${`p1-${tag}`}`)).rejects.toThrow(over("projects"));
    await as(u, q`update projects set status = 'completed' where id = ${`p2-${tag}`}`);
    await as(u, q`update projects set archived_at = null where id = ${`p1-${tag}`}`);
    await expect(as(u, q`update projects set status = 'active' where id = ${`p2-${tag}`}`)).rejects.toThrow(over("projects"));
    // What it already has can still be worked on.
    await as(u, q`update projects set name = 'New name', status = 'review' where id = ${`p1-${tag}`}`);
  });

  it("keeps teammates, portals, meetings and branding to the plans that have them", async () => {
    const u = await studio("Solo");
    await as(u, client("s1"));
    await expect(as(u, mate("m1"))).rejects.toThrow(over("seats"));
    await expect(as(u, link("l1", "s1"))).rejects.toThrow(over("portal"));
    await expect(as(u, record("meetings", "mt1"))).rejects.toThrow(over("meetings"));
    await expect(as(u, q`select app.plan_check('meetings')`)).rejects.toThrow(over("meetings"));
    await expect(as(u, q`select app.set_brand('Other', null)`)).rejects.toThrow(over("brand"));
    await as(u, record("leads", "ld1"));

    await as(u, ...buy("pro"));
    await as(u, link("l1", "s1"), record("meetings", "mt1"));
    for (let i = 0; i < 5; i++) await as(u, client(`more${i}`));
    await expect(as(u, mate("m1"))).rejects.toThrow(over("seats"));
    await expect(as(u, q`select app.set_brand('Other', null)`)).rejects.toThrow(over("brand"));

    await as(u, ...buy("studio"));
    await as(u, q`select app.set_brand('Other', null)`);
    for (let i = 0; i < 10; i++) await as(u, mate(`t${i}`));
    await expect(as(u, mate("t10"))).rejects.toThrow(over("seats"));
    // Taking the brand off, and a new link for a client who had one, need no plan.
    await as(u, q`select app.set_brand('', null)`, q`update client_links set revoked_at = now() where id = 'l1'`, link("l2", "s1"));
  });

  it("counts test purchases only while the server says it runs on test keys", async () => {
    const u = await studio("Tester");
    const id = `order_${crypto.randomUUID().replaceAll("-", "")}`;
    await as(u, client("k1"), q`select app.billing_start(${id}, 'pro', 'monthly', 100, true, null)`,
      q`select app.billing_apply(${id}, 'paid', null, ${JSON.stringify([{ id: `pay_${id}`, amount: 100, at: Math.floor(Date.now() / 1000), receipt: null }])}::jsonb)`);
    await expect(as(u, link("k-l1", "k1"))).rejects.toThrow(over("portal"));
    await as(u, q`select set_config('app.test_keys', '1', true)`, link("k-l1", "k1"));
  });

  it("refuses files that don't fit, for the studio and for a client's device", async () => {
    const u = await studio("Files"), device = `dev-${crypto.randomUUID()}`;
    await as(u, ...buy("pro"), client("f1"), q`update clients set portal = '{"enabled":true,"permissions":["messages"]}' where id = ${`f1-${tag}`}`, q`insert into projects (workspace_id, id, client_id, name, type, commitments, quote) values (app.workspace_id(), ${`p1-${tag}`}, ${`f1-${tag}`}, 'S', 'W', '{}'::jsonb, '{"items":[]}'::jsonb)`, link("f-l1", "f1"));
    await sql!`select app.request_device(${`f-l1-${tag}`}, 'f-dev', ${device}, '1234', 'Test', '')`;
    await expect(Promise.resolve(sql!`select app.storage_check(10, ${device})`)).rejects.toThrow(); // not allowed in yet
    await as(u, q`update client_devices set status = 'approved', pair_code = null where id = 'f-dev'`);
    for (let i = 0; i < 39; i++) await as(u, file(crypto.randomUUID(), 5e8));
    await sql!`select app.storage_check(500000000, ${device})`;
    await as(u, q`select app.storage_check(500000000)`);
    await as(u, file(crypto.randomUUID(), 5e8));
    await expect(as(u, file(crypto.randomUUID(), 1))).rejects.toThrow(over("storage"));
    await expect(as(u, q`select app.storage_check(1)`)).rejects.toThrow(over("storage"));
    await expect(Promise.resolve(sql!`select app.storage_check(1, ${device})`)).rejects.toThrow(over("storage"));
    const [[usage]] = await as(u, q`select app.plan_usage() as v`) as [[{ v: unknown }]];
    expect(usage.v).toEqual({ plan: "pro", storage: 2e10, lee: 0 });
  });

  it("gives each workspace its month of Lee answers, clients included, and stops there", async () => {
    const u = await studio("Lee"), other = await studio("Quiet");
    const take = async () => ((await as(u, q`select app.lee_take() as v`))[0]![0]!["v"]) as { ok: boolean; used: number; limit: number };
    for (let i = 1; i <= 20; i++) expect(await take()).toMatchObject({ ok: true, used: i, limit: 20 });
    expect(await take()).toMatchObject({ ok: false, used: 20 });
    await as(u, q`select app.lee_return()`);
    expect(await take()).toMatchObject({ ok: true, used: 20 });
    expect((await as(other, q`select app.lee_take() as v`))[0]![0]!["v"]).toMatchObject({ ok: true, used: 1 });
    await as(u, ...buy("pro"));
    expect(await take()).toMatchObject({ ok: true, used: 21, limit: 500 });
    await expect(as(crypto.randomUUID(), q`select app.lee_take()`)).rejects.toThrow();
    await expect(Promise.resolve(sql!`select app.lee_take('no-such-device')`)).rejects.toThrow();
    await expect(as(u, q`update app.lee_use set used = 0`)).rejects.toThrow();
  });

  it("gives no Lee answers once paid time has run out", async () => {
    const u = await studio("Lapsed");
    await as(u, ...buy("pro", 60));
    expect((await as(u, q`select app.lee_take() as v`))[0]![0]!["v"]).toMatchObject({ ok: false, plan: "pro" });
  });

  it("takes 👍/👎 on Lee's answers but lets nobody read them except founders", async () => {
    await as(userA, q`select app.lee_rate(true, 'quick', 'groq/x', 'Money', 'ignored', 'ignored')`, q`select app.lee_rate(false, 'deep', 'groq/x', 'Plan', 'What now?', 'Do this.')`);
    // A 👎 needs the question it's about.
    await expect(as(userA, q`select app.lee_rate(false, 'quick', 'groq/x', '', null, null)`)).rejects.toThrow();
    await expect(as(userA, q`select app.lee_rate(true, 'slow', 'groq/x', '', null, null)`)).rejects.toThrow();
    await expect(as(userB, q`select * from app.lee_feedback`)).rejects.toThrow();
    await expect(as(userA, q`select app.founder_lee_feedback()`)).rejects.toThrow();
    await expect(as(userA, q`select app.founder_lee_forget(1)`)).rejects.toThrow();
    // Signed out: refused.
    await expect((async () => await sql!`select app.lee_rate(true, 'quick', 'groq/x', '', null, null)`)()).rejects.toThrow();
  });

  it("gives each owner Lee's Today list for their own workspace only", async () => {
    const v = (rows: Record<string, unknown>[][]) => rows[0]![0]!["v"];
    const doc = { id: `inv-${tag}`, bucket: "docs", previous: null, revision: crypto.randomUUID(),
      payload: { id: `inv-${tag}`, kind: "invoice", number: "INV-901", stage: "sent", client: "Asha Foods", contact: "Asha", lines: [], gstRate: 0, history: [] } };
    await as(userA, q`select app.write_records(${JSON.stringify([doc])}::jsonb)`);
    // The owner's refresh reads only their own workspace.
    expect(JSON.stringify(v(await as(userA, q`select app.my_brain_facts() as v`)))).toContain("INV-901");
    expect(JSON.stringify(v(await as(userB, q`select app.my_brain_facts() as v`)))).not.toContain("INV-901");
    const item = (key: string, rank = 90) => ({ key, kind: "invoice_late", rank, title: "Asha owes ₹1", detail: "x", ask: null });
    await as(userA, q`select app.my_brain_save(${JSON.stringify([item("late:a"), item("meet:b", 70)])}::jsonb)`);
    expect((v(await as(userA, q`select app.lee_today() as v`)) as { items: { key: string }[] }).items.map((i) => i.key)).toEqual(["late:a", "meet:b"]);
    expect((v(await as(userB, q`select app.lee_today() as v`)) as { items: unknown[] }).items).toEqual([]);
    expect(v(await as(userB, q`select app.lee_today_set('late:a', 'done', null) as v`))).toBe(false);
    // Later hides it until then; done hides it; a situation that ends is gone and can't be reopened.
    expect(v(await as(userA, q`select app.lee_today_set('late:a', 'later', now() + interval '1 day') as v`))).toBe(true);
    await expect(as(userA, q`select app.lee_today_set('late:a', 'later', now() + interval '90 days')`)).rejects.toThrow(/lee_today:until/);
    await as(userA, q`select app.my_brain_save(${JSON.stringify([item("late:a")])}::jsonb)`);
    expect((v(await as(userA, q`select app.lee_today() as v`)) as { items: unknown[] }).items).toEqual([]);
    expect(v(await as(userA, q`select app.lee_today_set('meet:b', 'open', null) as v`))).toBe(false);
    // The tables and the any-workspace reader are closed; the hourly functions need a live token.
    await expect(as(userA, q`select * from app.lee_today`)).rejects.toThrow();
    await expect(as(userA, q`select app.brain_facts_for(app.workspace_id())`)).rejects.toThrow();
    await expect(as(userB, q`select app.brain_facts(${crypto.randomUUID()}::uuid, (select workspace_id from app.me()))`)).rejects.toThrow(/lee_brain:token/);
    await expect(as(userB, q`select app.brain_queue(null, 10)`)).rejects.toThrow(/lee_brain:token/);
    const token = runToken = v(await as(userB, q`select app.brain_claim() as v`)) as string | null;
    if (token) {
      expect(v(await as(userB, q`select app.brain_claim() as v`))).toBeNull(); // once per 45 minutes
      const [queue] = await as(userB, q`select * from app.brain_queue(${token}::uuid, 500)`);
      const mine = queue!.find((r) => r["user_id"] === userA)!;
      expect(mine).toBeDefined();
      expect(JSON.stringify(v(await as(userB, q`select app.brain_facts(${token}::uuid, ${mine["workspace_id"]}::uuid) as v`)))).toContain("INV-901");
      await expect(as(userB, q`select app.brain_save(${token}::uuid, ${mine["workspace_id"]}::uuid, ${userB}::uuid, '[]'::jsonb)`)).rejects.toThrow(/lee_brain:owner/);
    }
  });

  it("keeps Lee's outbox to the run that holds a token, once per reminder step, stoppable by the owner", async () => {
    const v = (rows: Record<string, unknown>[][]) => rows[0]![0]!["v"];
    const ws = v(await as(userA, q`select app.workspace_id() as v`)) as string;
    const mail = (ref: string, step = 1, sendAfter = new Date(Date.now() - 60_000).toISOString()) =>
      ({ kind: "reminder", ref, step, to: "asha@example.com", client: "Asha Foods", subject: "Friendly reminder", text: "Hi Asha", sendAfter });
    await expect(as(userA, q`select app.brain_outbox_add(${crypto.randomUUID()}::uuid, ${ws}::uuid, '[]'::jsonb)`)).rejects.toThrow(/lee_brain:token/);
    // The run token the brain test above claimed (a fresh database always has one).
    const token = runToken;
    expect(token).toBeTruthy();
    if (!token) return;
    const add = (mails: unknown[]) => as(userB, q`select app.brain_outbox_add(${token}::uuid, ${ws}::uuid, ${JSON.stringify(mails)}::jsonb) as v`);
    expect(v(await add([mail("inv-1"), mail("inv-1")]))).toBe(1); // the same step only once
    expect(v(await add([mail("inv-1", 2, new Date(Date.now() + 3_600_000).toISOString())]))).toBe(1);
    // Nobody reads it but the owner and admins; the table is closed.
    await expect(as(userA, q`select * from app.lee_outbox`)).rejects.toThrow();
    expect(v(await as(userB, q`select app.lee_outbox() as v`))).toEqual([]);
    const list = v(await as(userA, q`select app.lee_outbox() as v`)) as { id: string; step: number; status: string }[];
    expect(list.map((r) => [r.step, r.status]).sort()).toEqual([[1, "queued"], [2, "queued"]]);
    // The owner stops step 2; the run takes only what's due (step 1), once.
    const later = list.find((r) => r.step === 2)!;
    expect(v(await as(userB, q`select app.lee_outbox_stop(${later.id}::uuid) as v`))).toBe(false);
    expect(v(await as(userA, q`select app.lee_outbox_stop(${later.id}::uuid) as v`))).toBe(true);
    const taken = v(await as(userB, q`select app.brain_outbox_take(${token}::uuid, ${ws}::uuid) as v`)) as { id: string; ref: string }[];
    expect(taken.map((r) => r.ref)).toEqual(["inv-1"]);
    expect(v(await as(userB, q`select app.brain_outbox_take(${token}::uuid, ${ws}::uuid) as v`))).toEqual([]);
    expect(v(await as(userB, q`select app.brain_outbox_done(${token}::uuid, ${taken[0]!.id}::uuid, 'sent', 're_1', null) as v`))).toBe(true);
    expect(v(await as(userB, q`select app.brain_outbox_done(${token}::uuid, ${taken[0]!.id}::uuid, 'sent', 're_1', null) as v`))).toBe(false);
    // The brain sees what was emailed, so it never repeats a step.
    expect(JSON.stringify(v(await as(userA, q`select app.my_brain_facts() as v`)))).toContain('"status":"sent"');
    // At most 10 reminders a day per workspace.
    expect(v(await add(Array.from({ length: 12 }, (_, i) => mail(`cap-${i}`))))).toBe(8);
  });

  it("sends Quicklee's welcome once, only for a new workspace's owner", async () => {
    const v = (rows: Record<string, unknown>[][]) => rows[0]![0]!["v"];
    const first = v(await as(userA, q`select app.welcome_mail() as v`)) as { email: string } | null;
    const again = v(await as(userA, q`select app.welcome_mail() as v`));
    expect(again).toBeNull();
    if (first) expect(first.email).toBe("a@example.com"); // null when an earlier run of this suite already sent it
    expect(v(await as(userB, q`select app.thanks_mail('pay_none') as v`))).toBeNull();
    await expect(as(userA, q`select * from app.brand_mail`)).rejects.toThrow();
  });

  it("ties a client's reply to the email Lee sent, keeps only what Lee understood, once", async () => {
    const v = (rows: Record<string, unknown>[][]) => rows[0]![0]!["v"];
    const sent = (v(await as(userA, q`select app.lee_outbox() as v`)) as { id: string; status: string; ref: string }[]).find((r) => r.status === "sent")!;
    expect(sent).toBeTruthy(); // the outbox test above sent one
    const t = v(await as(userB, q`select app.lee_inbound_target(${sent.id}::uuid) as v`)) as { kind: string; ref: string; ownerEmail: string };
    expect(t).toMatchObject({ kind: "reminder", ref: sent.ref, ownerEmail: "a@example.com" });
    expect(v(await as(userB, q`select app.lee_inbound_target(${crypto.randomUUID()}::uuid) as v`))).toBeNull();
    const save = (provider: string) => as(userB, q`select app.lee_inbound_save(${sent.id}::uuid, ${provider}, 'will_pay', (current_date + 3), 'Will pay by Friday.') as v`);
    const provider = `re_${crypto.randomUUID()}`;
    expect(v(await save(provider))).toBe(true);
    expect(v(await save(provider))).toBe(false); // Resend retried the webhook
    expect(v(await as(userB, q`select app.lee_inbound_seen(${provider}) as v`))).toBe(true);
    expect(v(await as(userB, q`select app.lee_inbound_seen(${`re_${crypto.randomUUID()}`}) as v`))).toBe(false);
    await expect(as(userA, q`select * from app.lee_replies`)).rejects.toThrow();
    const facts = v(await as(userA, q`select app.my_brain_facts() as v`)) as { replies: { verdict: string; ref: string }[] };
    expect(facts.replies).toContainEqual(expect.objectContaining({ verdict: "will_pay", ref: sent.ref }));
    const list = v(await as(userA, q`select app.lee_outbox() as v`)) as { id: string; reply: { verdict: string } | null }[];
    expect(list.find((r) => r.id === sent.id)!.reply).toMatchObject({ verdict: "will_pay" });
  });

  it("gives an enquiry its own short token for its workspace only, holds Ask-me emails and makes review links", async () => {
    const v = (rows: Record<string, unknown>[][]) => rows[0]![0]!["v"];
    const ws = v(await as(userA, q`select app.workspace_id() as v`)) as string;
    const other = v(await as(userB, q`select app.workspace_id() as v`)) as string;
    const slug = `lee-${crypto.randomUUID().slice(0, 8)}`;
    await as(userA, q`select app.claim_page(${slug})`);
    expect(v(await as(userB, q`select app.brain_page_token(${"nobody-" + slug}) as v`))).toBeNull();
    const got = v(await as(userB, q`select app.brain_page_token(${slug}) as v`)) as { token: string; workspace: string };
    expect(got.workspace).toBe(ws);
    // Good for that workspace's facts and outbox, refused for any other, and for the hourly-only Today save.
    expect(v(await as(userB, q`select app.brain_facts(${got.token}::uuid, ${ws}::uuid) as v`))).toHaveProperty("done");
    await expect(as(userB, q`select app.brain_facts(${got.token}::uuid, ${other}::uuid)`)).rejects.toThrow(/lee_brain:token/);
    await expect(as(userB, q`select app.brain_save(${got.token}::uuid, ${ws}::uuid, ${userA}::uuid, '[]'::jsonb)`)).rejects.toThrow(/lee_brain:token/);
    // An Ask-me email waits as held: never taken by a run until the owner taps Send.
    // (The test above used up the day's 10 client emails, which is the cap working; a summary isn't counted.)
    const held = { kind: "summary", ref: `day-${slug}`, step: 1, to: "x@example.com", subject: "Following up", text: "Hi", sendAfter: new Date().toISOString(), hold: true };
    await as(userB, q`select app.brain_outbox_take(${got.token}::uuid, ${ws}::uuid)`); // the test above left due emails
    expect(v(await as(userB, q`select app.brain_outbox_add(${got.token}::uuid, ${ws}::uuid, ${JSON.stringify([held])}::jsonb) as v`))).toBe(1);
    expect(v(await as(userB, q`select app.brain_outbox_take(${got.token}::uuid, ${ws}::uuid) as v`))).toEqual([]);
    const row = (v(await as(userA, q`select app.lee_outbox() as v`)) as { id: string; ref: string; status: string }[]).find((r) => r.ref === held.ref)!;
    expect(row.status).toBe("held");
    expect(v(await as(userB, q`select app.lee_outbox_send(${row.id}::uuid) as v`))).toBe(false);
    expect(v(await as(userA, q`select app.lee_outbox_send(${row.id}::uuid) as v`))).toBe(true);
    const taken = v(await as(userB, q`select app.brain_outbox_take(${got.token}::uuid, ${ws}::uuid) as v`)) as { id: string }[];
    expect(taken.map((t) => t.id)).toEqual([row.id]);
    // Taken outside working hours: handed back, not lost.
    expect(v(await as(userB, q`select app.brain_outbox_done(${got.token}::uuid, ${row.id}::uuid, 'queued', null, null) as v`))).toBe(true);
    // A review link for one of the workspace's own clients only.
    const hash = "a".repeat(64);
    expect(v(await as(userB, q`select app.brain_review_ask(${got.token}::uuid, ${ws}::uuid, 'no-such-client', ${hash}) as v`))).toBe(false);
    await expect(as(userB, q`select app.brain_review_ask(${got.token}::uuid, ${other}::uuid, 'c', ${hash})`)).rejects.toThrow(/lee_brain:token/);
  });

  it("lets the owner email a client from Lee's chat and send it at once, with their own run token", async () => {
    const v = (rows: Record<string, unknown>[][]) => rows[0]![0]!["v"];
    const ws = v(await as(userA, q`select app.workspace_id() as v`)) as string;
    const other = v(await as(userB, q`select app.workspace_id() as v`)) as string;
    const cid = `mail-${crypto.randomUUID().slice(0, 8)}`;
    await as(userA, q`insert into clients (workspace_id, id, name, company, email) values (app.workspace_id(), ${cid}, 'Rahul', 'Acme', 'rahul@acme.in')`,
      q`insert into clients (workspace_id, id, name, company) values (app.workspace_id(), ${`${cid}-x`}, 'No', 'Mail')`);
    // Only to a client of this workspace with an email saved, with a subject and text.
    await expect(as(userA, q`select app.lee_mail_client(${`${cid}-x`}, 'Hi', 'Hello')`)).rejects.toThrow(/lee_outbox:client/);
    await expect(as(userB, q`select app.lee_mail_client(${cid}, 'Hi', 'Hello')`)).rejects.toThrow(/lee_outbox:client/);
    await expect(as(userA, q`select app.lee_mail_client(${cid}, '', 'Hello')`)).rejects.toThrow(/lee_outbox:text/);
    const id = v(await as(userA, q`select app.lee_mail_client(${cid}, 'Tuesday works', 'Hi Rahul, Tuesday at 4 works.') as v`)) as string;
    const row = (v(await as(userA, q`select app.lee_outbox() as v`)) as { id: string; kind: string; status: string; to: string; client: string }[]).find((r) => r.id === id);
    expect(row).toMatchObject({ kind: "direct", status: "queued", to: "rahul@acme.in", client: "Acme" });
    // The owner's token works for their own workspace only, and hands the email to this run.
    const got = v(await as(userA, q`select app.brain_owner_token() as v`)) as { token: string; workspace: string };
    expect(got.workspace).toBe(ws);
    await expect(as(userA, q`select app.brain_facts(${got.token}::uuid, ${other}::uuid)`)).rejects.toThrow(/lee_brain:token/);
    const taken = v(await as(userA, q`select app.brain_outbox_take(${got.token}::uuid, ${ws}::uuid) as v`)) as { id: string; text: string }[];
    const mine = taken.find((t) => t.id === id)!;
    expect(mine.text).toContain("Sent by Lee for");
    // Nobody else can hurry it, and once it's being sent it can't be sent again.
    expect(v(await as(userB, q`select app.lee_outbox_now(${id}::uuid) as v`))).toBe(false);
    expect(v(await as(userA, q`select app.lee_outbox_now(${id}::uuid) as v`))).toBe(false);
    for (const t of taken) await as(userA, q`select app.brain_outbox_done(${got.token}::uuid, ${t.id}::uuid, 'skipped', null, null)`);
    // A lead: the email they typed on the page, never one with only a phone number.
    const lid = `web-${crypto.randomUUID()}`;
    const lead = (id: string, note: string) => ({ bucket: "leads", id, previous: null, revision: crypto.randomUUID(), payload: { id, name: id === lid ? "Zody" : "Phone", stage: "new", note } });
    await as(userA, q`select app.write_records(${JSON.stringify([lead(lid, "Contact: zody@mail.com"), lead(`${lid}-p`, "Contact: 98765 43210")])}::jsonb)`);
    const lmail = v(await as(userA, q`select app.lee_mail_lead(${lid}, 'Hello', 'Hi Zody') as v`)) as string;
    expect((v(await as(userA, q`select app.lee_outbox() as v`)) as { id: string; to: string; client: string }[]).find((r) => r.id === lmail)).toMatchObject({ to: "zody@mail.com", client: "Zody" });
    await expect(as(userA, q`select app.lee_mail_lead(${`${lid}-p`}, 'Hello', 'Hi')`)).rejects.toThrow(/lee_outbox:client/);
    await expect(as(userB, q`select app.lee_mail_lead(${lid}, 'Hello', 'Hi')`)).rejects.toThrow(/lee_outbox:client/);
    // Autopilot's own run can't make one up.
    const fake = { kind: "direct", ref: "x", step: 0, to: "x@example.com", subject: "Hi", text: "Hi", sendAfter: new Date().toISOString() };
    await expect(as(userA, q`select app.brain_outbox_add(${got.token}::uuid, ${ws}::uuid, ${JSON.stringify([fake])}::jsonb)`)).rejects.toThrow(/lee_outbox:kind/);
  });

  it("keeps Lee's jobs for later private to the person who made them", async () => {
    const v = (rows: Record<string, unknown>[][]) => rows[0]![0]!["v"];
    const job = q`select app.lee_job_add(now() - interval '1 minute', 'Remind Acme', '{"kind":"todo"}'::jsonb) as v`;
    const id = v(await as(userA, job)) as string;
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    // Not in the past or more than a year ahead.
    await expect(as(userA, q`select app.lee_job_add(now() - interval '1 day', 'x', '{}'::jsonb)`)).rejects.toThrow(/lee_jobs:when/);
    await expect(as(userA, q`select app.lee_job_add(now() + interval '400 days', 'x', '{}'::jsonb)`)).rejects.toThrow(/lee_jobs:when/);
    // Nobody else sees, takes or closes it; the table itself is closed.
    expect(v(await as(userB, q`select app.lee_jobs() as v`))).toEqual([]);
    expect(v(await as(userB, q`select app.lee_job_take(${id}::uuid) as v`))).toBe(false);
    expect(v(await as(userB, q`select app.lee_job_close(${id}::uuid, 'cancelled', null) as v`))).toBe(false);
    await expect(as(userA, q`select * from app.lee_jobs`)).rejects.toThrow();
    // One browser takes it once; then it can be closed once.
    expect(v(await as(userA, q`select app.lee_job_take(${id}::uuid) as v`))).toBe(true);
    expect(v(await as(userA, q`select app.lee_job_take(${id}::uuid) as v`))).toBe(false);
    await expect(as(userA, q`select app.lee_job_close(${id}::uuid, 'waiting', null)`)).rejects.toThrow(/lee_jobs:status/);
    expect(v(await as(userA, q`select app.lee_job_close(${id}::uuid, 'skipped', 'INV-104 was paid') as v`))).toBe(true);
    expect(v(await as(userA, q`select app.lee_job_close(${id}::uuid, 'done', null) as v`))).toBe(false);
    expect(v(await as(userA, q`select app.lee_jobs() as v`))).toMatchObject([{ id, status: "skipped", note: "INV-104 was paid" }]);
    // At most 30 open at once.
    for (let i = 0; i < 30; i++) await as(userA, q`select app.lee_job_add(now() + interval '1 day', 'x', '{}'::jsonb)`);
    await expect(as(userA, q`select app.lee_job_add(now() + interval '1 day', 'x', '{}'::jsonb)`)).rejects.toThrow(/lee_jobs:full/);
    // Signed out: nothing to see, nothing to add.
    expect((await sql!`select app.lee_jobs() as v`)[0]!["v"]).toEqual([]);
    await expect((async () => await sql!`select app.lee_job_add(now(), 'x', '{}'::jsonb)`)()).rejects.toThrow();
  });

  it("sends an error alert once per kind, then stays quiet, and keeps its table closed", async () => {
    const sig = `test|${crypto.randomUUID()}`;
    const alert = async () => (await sql!`select app.error_alert(${sig}) as v`)[0]!["v"];
    expect(await alert()).toBe(1);
    expect(await alert()).toBeNull();
    expect(await alert()).toBeNull();
    expect((await sql!`select app.error_alert('') as v`)[0]!["v"]).toBeNull();
    // The table itself is closed to the app.
    await expect((async () => await as(userA, q`select * from app.error_alerts`))()).rejects.toThrow();
  });
});
