import "server-only";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { asUser, db } from "@/db/client";
import { memberInvites } from "@/db/schema";
import { newSecret, sha256, TOKEN_RE } from "./client-access";
import { Forbidden } from "./data";

// Teammate invite links (see drizzle/0007_team_invites_security.sql). Same secret handling as
// client links: 256-bit tokens, looked up by SHA-256; the link itself is kept so owners and
// admins can copy it again.

const mine = sql`(select app.workspace_id())`;
const INVITE_DAYS = 7;

export interface MemberInvite { token: string; createdAt: string; expiresAt: string }

const iso = (d: Date | string) => (d instanceof Date ? d.toISOString() : d);
const open = and(isNull(memberInvites.acceptedAt), isNull(memberInvites.revokedAt), gt(memberInvites.expiresAt, sql`now()`));
const toInvite = (r: typeof memberInvites.$inferSelect | undefined): MemberInvite | null =>
  r ? { token: r.token, createdAt: iso(r.createdAt), expiresAt: iso(r.expiresAt) } : null;

/* ---------------- owner / admin side (under RLS) ---------------- */

/** The member's open invite, if there is one. */
export async function getInvite(userId: string, memberId: string): Promise<MemberInvite | null> {
  const [rows] = await asUser(userId, (d) => [
    d.select().from(memberInvites)
      .where(and(eq(memberInvites.workspaceId, mine), eq(memberInvites.memberId, memberId), open))
      .orderBy(desc(memberInvites.createdAt)).limit(1),
  ] as const);
  return toInvite((rows as (typeof memberInvites.$inferSelect)[])[0]);
}

/** A fresh 7-day link for a member who hasn't joined yet. Any older link stops working. */
export async function createInvite(userId: string, memberId: string): Promise<MemberInvite> {
  const token = newSecret();
  const tokenHash = await sha256(token);
  let rows: unknown;
  try {
    [, rows] = await asUser(userId, (d) => [
      d.update(memberInvites).set({ revokedAt: sql`now()` })
        .where(and(eq(memberInvites.workspaceId, mine), eq(memberInvites.memberId, memberId), isNull(memberInvites.acceptedAt), isNull(memberInvites.revokedAt))),
      // RLS only lets this in for a member of this workspace who hasn't joined and isn't the owner.
      d.insert(memberInvites).values({
        workspaceId: mine, id: `i-${crypto.randomUUID()}`, memberId, token, tokenHash,
        createdBy: sql`app.user_id()`, expiresAt: sql`now() + make_interval(days => ${INVITE_DAYS})`,
      }).returning(),
    ] as const);
  } catch (e) {
    const code = (e as { code?: unknown } | null)?.code;
    if (code === "42501" || code === "23503") throw new Forbidden(); // not allowed, already joined, or no such member
    throw e;
  }
  const invite = toInvite((rows as (typeof memberInvites.$inferSelect)[])[0]);
  if (!invite) throw new Forbidden(); // not ours, already joined, or the owner
  return invite;
}

/** Turns the member's link off. */
export async function revokeInvite(userId: string, memberId: string): Promise<null> {
  await asUser(userId, (d) => [
    d.update(memberInvites).set({ revokedAt: sql`now()` })
      .where(and(eq(memberInvites.workspaceId, mine), eq(memberInvites.memberId, memberId), isNull(memberInvites.acceptedAt), isNull(memberInvites.revokedAt))),
  ] as const);
  return null;
}

/* ---------------- the person invited ---------------- */

export type InviteState = "open" | "used" | "expired" | "revoked";
export interface InviteInfo { studio: string; name: string; email: string; role: string; inviter: string | null; state: InviteState }

/** Who the link is for. Needs no account (the token is the secret). */
export async function inviteInfo(token: string): Promise<InviteInfo | null> {
  if (!TOKEN_RE.test(token)) return null;
  const r = await db().execute(sql`select studio, member_name, member_email, member_role, inviter, state from app.invite_info(${await sha256(token)})`);
  const row = r.rows[0] as { studio: string | null; member_name: string | null; member_email: string | null; member_role: string | null; inviter: string | null; state: InviteState | null } | undefined;
  if (!row?.state) return null;
  return { studio: row.studio ?? "", name: row.member_name ?? "", email: row.member_email ?? "", role: row.member_role ?? "", inviter: row.inviter, state: row.state };
}

export type AcceptError = "invite_inactive" | "wrong_email" | "already_member" | "has_workspace";
const acceptErrors: AcceptError[] = ["invite_inactive", "wrong_email", "already_member", "has_workspace"];

/** The signed-in user joins. `email` must be the address Supabase has verified for them. */
export async function acceptInvite(userId: string, token: string, email: string): Promise<{ ok: true; studio: string; memberId: string } | { ok: false; error: AcceptError }> {
  if (!TOKEN_RE.test(token)) return { ok: false, error: "invite_inactive" };
  const hash = await sha256(token);
  try {
    const [r] = await asUser(userId, (d) => [d.execute(sql`select joined_studio, joined_member from app.accept_invite(${hash}, ${email})`)] as const);
    const row = (r as unknown as { rows: { joined_studio: string | null; joined_member: string | null }[] }).rows[0];
    if (!row?.joined_member) return { ok: false, error: "invite_inactive" };
    return { ok: true, studio: row.joined_studio ?? "", memberId: row.joined_member };
  } catch (e) {
    const msg = (e as Error)?.message ?? "";
    const known = acceptErrors.find((k) => msg.includes(k));
    if (known) return { ok: false, error: known };
    throw e;
  }
}
