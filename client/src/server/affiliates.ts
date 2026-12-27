import "server-only";
import { sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { asUser, db } from "@/db/client";
import { PARTNER_COOKIE, REF_COOKIE, REF_RE, type PayoutMethod } from "@/data/coupons";
import { newSecret, pairCode, sha256 } from "./client-access";
import { razorpay } from "./razorpay";

// The affiliate program (drizzle/0045_coupons_affiliates.sql). Partners have no Supabase account:
// a founder sends them /a/<token>, their browser asks in with a 4-digit code, a founder allows it,
// and an httpOnly cookie then holds the browser's secret (the database keeps only its SHA-256).

const SECRET_RE = /^[A-Za-z0-9_-]{43}$/;
export const testMode = () => razorpay()?.test ?? false;

/** /go/<code>: counts the visit. True when the code is an active affiliate's. */
export async function countClick(code: string) {
  if (!REF_RE.test(code)) return false;
  const r = await db().execute(sql`select app.affiliate_click(${code}) as v`);
  return r.rows[0]?.["v"] === true;
}

/** Ties the signed-in owner's workspace to the affiliate whose link they came through, if any. */
export async function attachReferral(userId: string) {
  const code = (await cookies()).get(REF_COOKIE)?.value;
  if (!code || !REF_RE.test(code)) return;
  await asUser(userId, (d) => [d.execute(sql`select app.affiliate_attach(${code})`)])
    .catch((e: unknown) => console.error("[affiliate] attach", (e as Error)?.message?.slice(0, 120)));
}

/* ---------------- the partner's browser ---------------- */

export async function partnerSecret() {
  const v = (await cookies()).get(PARTNER_COOKIE)?.value;
  return v && SECRET_RE.test(v) ? v : null;
}

export async function partnerLinkInfo(token: string): Promise<{ name: string } | null> {
  if (!SECRET_RE.test(token)) return null;
  const r = await db().execute(sql`select app.partner_link_info(${await sha256(token)}) as v`);
  return (r.rows[0]?.["v"] as { name: string } | null) ?? null;
}

export async function partnerRequest(token: string, label: string, place: string) {
  const secret = newSecret();
  const code = pairCode();
  await db().execute(sql`select app.partner_request(${await sha256(token)}, ${await sha256(secret)}, ${code}, ${label}, ${place})`);
  return { secret, code };
}

export type PartnerStatus = "pending" | "approved" | "denied" | "expired" | "revoked" | "unknown";
export async function partnerState(secret: string): Promise<{ status: PartnerStatus; code: string | null; name: string | null }> {
  const r = await db().execute(sql`select app.partner_state(${await sha256(secret)}) as v`);
  const v = (r.rows[0]?.["v"] ?? {}) as { status?: PartnerStatus; code?: string | null; name?: string | null };
  return { status: v.status ?? "unknown", code: v.code ?? null, name: v.name ?? null };
}

export interface Money { earned: number; ready: number; pending: number; paid: number; asked: number; available: number }
export interface Payout { id: string; amount: number; method: PayoutMethod; status: "requested" | "paid" | "rejected"; reference: string | null; requested: string; decided: string | null }
export interface PartnerView {
  name: string; code: string; pct: number; payout: PayoutMethod | null; money: Money;
  clicks: number; clicksAll: number; signups: number; customers: number;
  earnings: { at: string; plan: string; base: number; pct: number; amount: number; ready: string; reversed: boolean }[];
  payouts: Payout[];
  test: boolean;
}

export async function partnerView(secret: string): Promise<PartnerView | null> {
  const test = testMode();
  const r = await db().execute(sql`select app.partner_view(${await sha256(secret)}, ${test}) as v`);
  const v = r.rows[0]?.["v"] as Omit<PartnerView, "test"> | null;
  return v ? { ...v, test } : null;
}

export async function partnerPayout(secret: string, amount: number, method: PayoutMethod) {
  await db().execute(sql`select app.partner_request_payout(${await sha256(secret)}, ${testMode()}, ${amount}, ${JSON.stringify(method)}::jsonb)`);
}
