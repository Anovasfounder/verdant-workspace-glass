import "server-only";
import { and, desc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { asUser, db } from "@/db/client";
import { clientDevices, clientLinks, clients } from "@/db/schema";
import type { ClientView } from "@/lib/client-view";
import { Forbidden } from "./data";

// Client access by shared link + device approval (see drizzle/0003_client_access_security.sql).
// Secrets are random 256-bit values; the database only stores their SHA-256.

const mine = sql`(select app.workspace_id())`;
const bytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const b64url = (b: Uint8Array) => Buffer.from(b).toString("base64url");
export const newSecret = () => b64url(bytes(32));
export async function sha256(s: string) {
  return Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))).toString("hex");
}
/** Four digits shown on both screens so the freelancer can check who is asking. */
export const pairCode = () => String(new Uint32Array(bytes(4).buffer)[0]! % 10_000).padStart(4, "0");
/** The httpOnly cookie holding an allowed device's secret. */
export const DEVICE_COOKIE = "ql_device";
/** Link tokens: 32 random bytes, base64url. */
export const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export interface DeviceInfo { id: string; status: "pending" | "approved"; code: string | null; label: string; place: string; createdAt: string; lastSeenAt: string | null }
export interface ClientAccess { token: string | null; createdAt: string | null; devices: DeviceInfo[];
  /** Has had a link before, so it can get a new one on any plan (app.limit_portal). */
  hadLink: boolean }
export interface AccessRequest extends DeviceInfo { clientId: string; company: string }

const iso = (d: Date | string | null) => (d instanceof Date ? d.toISOString() : d);
/** Waiting (and not yet timed out) or allowed (and not yet expired). */
const liveDevice = and(inArray(clientDevices.status, ["pending", "approved"]), gt(clientDevices.expiresAt, sql`now()`));
const toDevice = (d: typeof clientDevices.$inferSelect): DeviceInfo => ({
  id: d.id, status: d.status as DeviceInfo["status"], code: d.status === "pending" ? d.pairCode : null,
  label: d.label, place: d.place, createdAt: iso(d.createdAt)!, lastSeenAt: iso(d.lastSeenAt),
});

/* ---------------- freelancer side (runs as the signed-in user, under RLS) ---------------- */

/** The client's active link and the devices that are waiting or allowed through it. */
export async function getClientAccess(userId: string, clientId: string): Promise<ClientAccess> {
  const [links, devices, any] = await asUser(userId, (d) => [
    d.select().from(clientLinks).where(and(eq(clientLinks.workspaceId, mine), eq(clientLinks.clientId, clientId), isNull(clientLinks.revokedAt))).orderBy(desc(clientLinks.createdAt)).limit(1),
    d.select().from(clientDevices).where(and(eq(clientDevices.workspaceId, mine), eq(clientDevices.clientId, clientId), liveDevice)).orderBy(desc(clientDevices.createdAt)),
    d.select({ id: clientLinks.id }).from(clientLinks).where(and(eq(clientLinks.workspaceId, mine), eq(clientLinks.clientId, clientId))).limit(1),
  ] as const);
  const link = (links as (typeof clientLinks.$inferSelect)[])[0];
  return { token: link?.token ?? null, createdAt: iso(link?.createdAt ?? null), devices: (devices as (typeof clientDevices.$inferSelect)[]).map(toDevice), hadLink: (any as unknown[]).length > 0 };
}

/**
 * Makes a fresh link for the client (the old one stops working, and devices that came in
 * through it are signed out) and switches their portal on.
 */
export async function createClientLink(userId: string, clientId: string) {
  const token = newSecret();
  const tokenHash = await sha256(token);
  const [, , updated] = await asUser(userId, (d) => [
    d.update(clientLinks).set({ revokedAt: sql`now()` }).where(and(eq(clientLinks.workspaceId, mine), eq(clientLinks.clientId, clientId), isNull(clientLinks.revokedAt))),
    d.insert(clientLinks).values({ workspaceId: mine, id: `l-${crypto.randomUUID()}`, clientId, token, tokenHash, createdBy: sql`app.user_id()` }),
    d.update(clients)
      .set({ portal: sql`jsonb_build_object('enabled', true, 'email', coalesce(${clients.portal} ->> 'email', ${clients.email}), 'permissions', coalesce(${clients.portal} -> 'permissions', '["projects","documents","payments","messages","revisions"]'::jsonb)) || (coalesce(${clients.portal}, '{}'::jsonb) - 'enabled' - 'email' - 'permissions')` })
      .where(and(eq(clients.workspaceId, mine), eq(clients.id, clientId)))
      .returning({ portal: clients.portal }),
  ] as const);
  const portal = (updated as { portal: unknown }[])[0]?.portal;
  if (!portal) throw new Forbidden();
  return { access: await getClientAccess(userId, clientId), portal };
}

/** Turns the client's link off: nobody new can ask, and allowed devices are signed out. */
export async function revokeClientLink(userId: string, clientId: string) {
  await asUser(userId, (d) => [
    d.update(clientLinks).set({ revokedAt: sql`now()` }).where(and(eq(clientLinks.workspaceId, mine), eq(clientLinks.clientId, clientId), isNull(clientLinks.revokedAt))),
  ] as const);
  return getClientAccess(userId, clientId);
}

/** Allow or deny a waiting device. Only works while the request is still open (15 minutes). */
export async function decideDevice(userId: string, deviceId: string, allow: boolean) {
  const [rows] = await asUser(userId, (d) => [
    d.update(clientDevices)
      .set({ status: allow ? "approved" : "denied", pairCode: null, decidedBy: sql`app.user_id()`, decidedAt: sql`now()`, ...(allow ? { expiresAt: sql`now() + interval '90 days'` } : {}) })
      .where(and(eq(clientDevices.workspaceId, mine), eq(clientDevices.id, deviceId), eq(clientDevices.status, "pending"), gt(clientDevices.expiresAt, sql`now()`)))
      .returning({ clientId: clientDevices.clientId }),
  ] as const);
  const row = (rows as { clientId: string }[])[0];
  if (!row) throw new Forbidden(); // already decided, expired, or not ours
  return getClientAccess(userId, row.clientId);
}

/** Signs an allowed device out. */
export async function revokeDevice(userId: string, deviceId: string) {
  const [rows] = await asUser(userId, (d) => [
    d.update(clientDevices).set({ status: "revoked", decidedBy: sql`app.user_id()`, decidedAt: sql`now()` })
      .where(and(eq(clientDevices.workspaceId, mine), eq(clientDevices.id, deviceId), eq(clientDevices.status, "approved")))
      .returning({ clientId: clientDevices.clientId }),
  ] as const);
  const row = (rows as { clientId: string }[])[0];
  if (!row) throw new Forbidden();
  return getClientAccess(userId, row.clientId);
}

/** Every open request in the workspace, newest first (for the "wants access" prompt). */
export async function pendingRequests(userId: string): Promise<AccessRequest[]> {
  const [rows] = await asUser(userId, (d) => [
    d.select({ device: clientDevices, company: clients.company }).from(clientDevices)
      .innerJoin(clients, and(eq(clients.workspaceId, clientDevices.workspaceId), eq(clients.id, clientDevices.clientId)))
      .where(and(eq(clientDevices.workspaceId, mine), eq(clientDevices.status, "pending"), gt(clientDevices.expiresAt, sql`now()`)))
      .orderBy(desc(clientDevices.createdAt)).limit(20),
  ] as const);
  return (rows as { device: typeof clientDevices.$inferSelect; company: string }[]).map((r) => ({ ...toDevice(r.device), clientId: r.device.clientId, company: r.company }));
}

/* ---------------- device side (no Supabase user: only the app.* functions) ---------------- */

export type DeviceStatus = "pending" | "approved" | "denied" | "expired" | "ended" | "revoked" | "unknown";

export async function linkInfo(token: string): Promise<{ company: string; studio: string } | null> {
  if (!TOKEN_RE.test(token)) return null;
  const r = await db().execute(sql`select company, studio from app.link_info(${await sha256(token)})`);
  const row = r.rows[0] as { company: string | null; studio: string | null } | undefined;
  return row?.company ? { company: row.company, studio: row.studio ?? "" } : null;
}

/** Registers this browser as a pending device. Returns the cookie secret and the code to show. */
export async function requestDevice(token: string, label: string, place: string) {
  const secret = newSecret();
  const code = pairCode();
  await db().execute(sql`select app.request_device(${await sha256(token)}, ${`d-${crypto.randomUUID()}`}, ${await sha256(secret)}, ${code}, ${label}, ${place})`);
  return { secret, code };
}

export async function deviceState(secret: string): Promise<{ status: DeviceStatus; code: string | null; company: string | null; studio: string | null }> {
  const r = await db().execute(sql`select status, pair_code, company, studio from app.device_state(${await sha256(secret)})`);
  const row = r.rows[0] as { status: DeviceStatus | null; pair_code: string | null; company: string | null; studio: string | null } | undefined;
  return { status: row?.status ?? "unknown", code: row?.pair_code ?? null, company: row?.company ?? null, studio: row?.studio ?? null };
}

export async function clientView(secret: string): Promise<ClientView | null> {
  const hash=await sha256(secret);
  const r = await db().execute(sql`select app.client_view(${hash}) || jsonb_build_object('documents',app.portal_documents(${hash})) as view`);
  const view = ((r.rows[0] as { view: ClientView | null } | undefined)?.view) ?? null;
  if (!view) return null;
  // The studio's UPI / bank details (drizzle/0015); an older database simply has none.
  const m = await db().execute(sql`select app.portal_methods(${hash}) as methods`).catch(() => null);
  // Branding and meetings (drizzle/0016); an older database simply has none.
  const bm = await db().execute(sql`select app.portal_brand(${hash}) as brand, app.portal_meetings(${hash}) as meetings`).catch(() => null);
  const extra = bm?.rows[0] as { brand?: ClientView["brand"]; meetings?: ClientView["meetings"] } | undefined;
  return { ...view, methods: (m?.rows[0] as { methods?: ClientView["methods"] } | undefined)?.methods ?? [], brand: extra?.brand ?? null, meetings: extra?.meetings ?? [] };
}

/** The client's meetings as they are now (the studio may have booked or cancelled one). */
export async function deviceMeetings(secret: string): Promise<NonNullable<ClientView["meetings"]>> {
  const r = await db().execute(sql`select app.portal_meetings(${await sha256(secret)}) as list`);
  return ((r.rows[0] as { list: ClientView["meetings"] | null } | undefined)?.list) ?? [];
}

/** The studio's logo for a portal link, shown on the link screen before the device is allowed in. */
export async function linkLogo(token: string): Promise<string | null> {
  const r = await db().execute(sql`select app.link_logo(${await sha256(token)}) as logo`).catch(() => null);
  return ((r?.rows[0] as { logo: string | null } | undefined)?.logo) ?? null;
}

/** Resolve a saved document to its recipient's current link, under both records and link permissions. */
export async function documentLink(userId: string, docId: string, clientId: string) {
  const [result] = await asUser(userId, (d) => [
    d.execute(sql`
      select l.token
      from app.read_records() r
      join public.clients c on c.workspace_id = r.workspace_id and c.id = r.recipient
      join public.client_links l on l.workspace_id = c.workspace_id and l.client_id = c.id
      where r.bucket = 'docs' and r.id = ${docId} and r.recipient = ${clientId}
        and r.payload->>'stage' not in ('draft', 'void')
        and l.revoked_at is null and c.portal->>'enabled' = 'true'
        and (c.portal->'permissions') ? (case when r.payload->>'kind' in ('invoice','receipt')
          then 'payments' else 'documents' end)
      order by l.created_at desc limit 1
    `),
  ]);
  const token = result.rows[0]?.["token"];
  return typeof token === "string" && TOKEN_RE.test(token) ? token : null;
}
