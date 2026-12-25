import "server-only";
import { sql } from "drizzle-orm";
import { asUser, db } from "@/db/client";
import { razorpay } from "./razorpay";
import { sha256, TOKEN_RE } from "./client-access";

// Gift links (drizzle/0034_gift_links.sql). 256-bit tokens looked up by SHA-256, like invite links.

export type GiftState = "open" | "used" | "expired" | "off";
export interface GiftInfo { plan: string; days: number; for: string | null; from: string; message: string | null; expires: string; state: GiftState; claimed: boolean }

/** What's inside a gift, for /gift/<token>. Needs no account; `claimed` says whether this account already has it. */
export async function giftInfo(token: string, userId?: string | null): Promise<GiftInfo | null> {
  if (!TOKEN_RE.test(token)) return null;
  const hash = await sha256(token);
  const q = sql`select app.gift_info(${hash}) as v`;
  const r = userId ? (await asUser(userId, (d) => [d.execute(q)]))[0] : await db().execute(q);
  return ((r.rows[0] as { v: GiftInfo | null } | undefined)?.v) ?? null;
}

/** Gifts count with the same keys as purchases (test keys → test rows), like app.test_keys. */
export const giftTest = () => razorpay()?.test ?? false;

export type ClaimError = "missing" | "off" | "expired" | "used" | "claimed" | "owner" | "subscription" | "better" | "failed";

/** Makes sure the account has its workspace (a brand-new account may not have opened it yet), then unwraps. */
export async function claimGift(userId: string, owner: { name: string; email: string; studio: string }, token: string):
  Promise<{ ok: true; plan: string; days: number; ends: string } | { ok: false; error: ClaimError }> {
  if (!TOKEN_RE.test(token)) return { ok: false, error: "missing" };
  const hash = await sha256(token);
  try {
    const [, r] = await asUser(userId, (d) => [
      d.execute(sql`select app.ensure_workspace(${owner.name}, ${owner.email}, ${owner.studio})`),
      d.execute(sql`select app.claim_gift(${hash}, ${giftTest()}) as v`),
    ]);
    const v = (r.rows[0] as { v: { plan: string; days: number; ends: string } }).v;
    return { ok: true, ...v };
  } catch (e) {
    const m = /gift:([a-z]+)/.exec(String((e as Error)?.message ?? ""))?.[1] as ClaimError | undefined;
    if (!m) console.error("[gift] claim", String((e as Error)?.message ?? "").slice(0, 200));
    return { ok: false, error: m ?? "failed" };
  }
}
