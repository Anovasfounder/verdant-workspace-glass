import "server-only";
import { and, eq, sql, type SQL } from "drizzle-orm";
import { asUser, db, type Db } from "@/db/client";
import { clients, messages } from "@/db/schema";
import type { Message, MessageKind, ThreadData } from "@/lib/messages";
import { sha256 } from "./client-access";
import { Forbidden } from "./data";

// Messages (see drizzle/0009_messages_security.sql). The studio reads and writes under RLS;
// a client's device only through the app.client_* functions.

const mine = sql`(select app.workspace_id())`;

/** A client's latest 100 messages, oldest first, as JSON. */
const threadMessages = sql`coalesce((
  select json_agg(json_build_object('id', x.id, 'sender', x.sender, 'author', x.author, 'kind', x.kind, 'body', x.body,
    'round', x.round, 'status', x.status, 'createdAt', x.created_at, 'readAt', x.read_at) order by x.created_at, x.id)
  from (select * from messages m where m.workspace_id = ${clients.workspaceId} and m.client_id = ${clients.id}
        order by m.created_at desc, m.id desc limit 100) x), '[]'::json)`;

/** The client's current project: the newest one still open, else the newest. */
const currentProject = sql`(select p.name from projects p where p.workspace_id = ${clients.workspaceId} and p.client_id = ${clients.id} and p.archived_at is null
  order by (p.status = 'completed'), p.created_at desc limit 1)`;

const threadQuery = (d: Db, where: SQL) => d.select({
  clientId: clients.id, name: clients.name, company: clients.company, tint: clients.tint,
  project: sql<string | null>`${currentProject}`, messages: sql<Message[]>`${threadMessages}`,
}).from(clients).where(where);

/* ---------------- studio ---------------- */

/** Every thread: clients with messages, plus active clients (so a chat can be started). */
export async function listThreads(userId: string): Promise<ThreadData[]> {
  const [rows] = await asUser(userId, (d) => [
    threadQuery(d, and(eq(clients.workspaceId, mine), sql`(${clients.status} = 'active' or exists (select 1 from messages m where m.workspace_id = ${clients.workspaceId} and m.client_id = ${clients.id}))`)!),
  ] as const);
  return rows as ThreadData[];
}

export async function getThread(userId: string, clientId: string): Promise<ThreadData> {
  const [rows] = await asUser(userId, (d) => [threadQuery(d, and(eq(clients.workspaceId, mine), eq(clients.id, clientId))!)] as const);
  const t = (rows as ThreadData[])[0];
  if (!t) throw new Forbidden();
  return t;
}

const row = (r: typeof messages.$inferSelect): Message => ({
  id: r.id, sender: r.sender, author: r.author, kind: r.kind, body: r.body, round: r.round, status: r.status,
  createdAt: (r.createdAt as Date | string) instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
  readAt: r.readAt ? ((r.readAt as Date | string) instanceof Date ? r.readAt.toISOString() : String(r.readAt)) : null,
});

/** Sends as the signed-in member. The database fills in author, round, status and time. */
export async function sendMessage(userId: string, clientId: string, m: { id: string; kind: MessageKind; body: string }): Promise<Message> {
  const [rows] = await asUser(userId, (d) => [
    d.insert(messages).values({ workspaceId: mine, id: m.id, clientId, sender: "studio", memberId: sql`app.member_id()`, kind: m.kind, body: m.body }).returning(),
  ] as const);
  const r = (rows as (typeof messages.$inferSelect)[])[0];
  if (!r) throw new Forbidden();
  return row(r);
}

export async function setRevisionStatus(userId: string, messageId: string, status: "open" | "done"): Promise<Message> {
  const [rows] = await asUser(userId, (d) => [
    d.update(messages).set({ status }).where(and(eq(messages.workspaceId, mine), eq(messages.id, messageId), eq(messages.kind, "revision"))).returning(),
  ] as const);
  const r = (rows as (typeof messages.$inferSelect)[])[0];
  if (!r) throw new Forbidden();
  return row(r);
}

export async function markThreadRead(userId: string, clientId: string): Promise<null> {
  await asUser(userId, (d) => [d.execute(sql`select app.mark_thread_read(${clientId})`)] as const);
  return null;
}

/* ---------------- client device ---------------- */

export async function deviceMessages(secret: string): Promise<Message[]> {
  const r = await db().execute(sql`select app.client_messages(${await sha256(secret)}) as v`);
  return ((r.rows[0] as { v: Message[] } | undefined)?.v) ?? [];
}

export async function deviceSend(secret: string, m: { id: string; kind: "text" | "revision"; body: string }): Promise<Message> {
  const r = await db().execute(sql`select app.client_send_message(${await sha256(secret)}, ${m.id}, ${m.kind}, ${m.body}) as v`);
  return (r.rows[0] as { v: Message }).v;
}

export async function deviceMarkRead(secret: string): Promise<null> {
  await db().execute(sql`select app.client_mark_read(${await sha256(secret)})`);
  return null;
}
