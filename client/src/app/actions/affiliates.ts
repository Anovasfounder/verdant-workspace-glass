"use server";

// Founder side of coupons and the affiliate program (Admin → Coupons, Admin → Affiliates,
// drizzle/0045_coupons_affiliates.sql). Every call checks the founder here and in the database.
import { sql } from "drizzle-orm";
import { z } from "zod";
import { asUser } from "@/db/client";
import { requireFounder } from "@/server/auth";
import { newSecret, sha256 } from "@/server/client-access";
import { testMode, type Money, type Payout } from "@/server/affiliates";
import { COUPON_RE, REF_RE, cleanCoupon, cleanRef, type CouponKind, type PayoutMethod } from "@/data/coupons";

const PLANS = ["pro", "pro-plus", "studio", "agency", "scale"] as const;
const short = (e: unknown) => String((e as Error)?.message ?? "").slice(0, 200);

/* ---------------- coupons ---------------- */

export interface Coupon {
  code: string; kind: CouponKind; value: number; plans: string[] | null; max: number | null; used: number;
  note: string | null; created: string; expires: string | null; state: "open" | "off" | "expired" | "used"; off: number;
}

export async function loadCoupons(): Promise<Coupon[] | null> {
  try {
    const { userId } = await requireFounder();
    const [r] = await asUser(userId, (d) => [d.execute(sql`select app.founder_coupons() as v`)]);
    return (r.rows[0]?.["v"] as Coupon[]) ?? [];
  } catch (e) {
    console.error("[founder] coupons", short(e));
    return null;
  }
}

const couponInput = z.strictObject({
  code: z.string().max(40).transform(cleanCoupon).pipe(z.string().regex(COUPON_RE)),
  kind: z.enum(["percent", "amount"]),
  value: z.number().int().positive(), // percent, or rupees for "amount"
  plans: z.array(z.enum(PLANS)).max(PLANS.length).optional(),
  max: z.number().int().min(1).max(100_000).optional(),
  valid: z.number().int().min(1).max(730).optional(),
  note: z.string().max(200).optional(),
}).refine((c) => (c.kind === "percent" ? c.value <= 90 : c.value <= 100_000), { message: "value" });

export async function makeCoupon(data: z.input<typeof couponInput>): Promise<{ ok: true } | { error: string }> {
  try {
    const { userId } = await requireFounder();
    const parsed = couponInput.safeParse(data);
    if (!parsed.success) return { error: "Check the code (3–24 letters or digits) and the discount (1–90%)." };
    const c = parsed.data;
    const value = c.kind === "amount" ? c.value * 100 : c.value;
    await asUser(userId, (d) => [d.execute(sql`select app.founder_make_coupon(${c.code}, ${c.kind}, ${value}, ${c.plans?.length ? c.plans : null}::text[],
      ${c.max ?? null}::int, ${c.valid ?? null}::int, ${c.note ?? null})`)]);
    return { ok: true };
  } catch (e) {
    if (short(e).includes("coupon:taken")) return { error: "That code is taken. Pick another." };
    console.error("[founder] make coupon", short(e));
    return { error: "Couldn't make the code. Try again." };
  }
}

export async function endCoupon(code: string): Promise<boolean> {
  try {
    const { userId } = await requireFounder();
    const c = z.string().regex(COUPON_RE).parse(code);
    await asUser(userId, (d) => [d.execute(sql`select app.founder_end_coupon(${c})`)]);
    return true;
  } catch {
    return false;
  }
}

/* ---------------- affiliates ---------------- */

export interface AffiliateDevice { id: string; status: "pending" | "approved"; code: string | null; label: string; place: string; created: string; seen: string | null }
export interface Affiliate {
  id: string; name: string; email: string | null; code: string; pct: number; note: string | null; token: string | null;
  created: string; off: boolean; money: Money; clicks: number; signups: number;
  customers: { studio: string; email: string; at: string; paid: number }[];
  devices: AffiliateDevice[];
}
export interface AffiliatePayout extends Payout { affiliate: string; affiliateId: string; method: PayoutMethod }
export interface AffiliateData { affiliates: Affiliate[]; payouts: AffiliatePayout[]; test: boolean }

export async function loadAffiliates(): Promise<AffiliateData | null> {
  try {
    const { userId } = await requireFounder();
    const test = testMode();
    const [r] = await asUser(userId, (d) => [d.execute(sql`select app.founder_affiliates(${test}) as v`)]);
    const v = r.rows[0]?.["v"] as Omit<AffiliateData, "test">;
    return { ...v, test };
  } catch (e) {
    console.error("[founder] affiliates", short(e));
    return null;
  }
}

const affiliateInput = z.strictObject({
  name: z.string().trim().min(1).max(80),
  email: z.email().max(254).optional(),
  code: z.string().max(40).transform(cleanRef).pipe(z.string().regex(REF_RE)),
  pct: z.number().int().min(1).max(90),
  note: z.string().max(200).optional(),
});

/** Adds an affiliate and makes their sign-in link (returned once here; founders can copy it again). */
export async function makeAffiliate(data: z.input<typeof affiliateInput>): Promise<{ token: string } | { error: string }> {
  try {
    const { userId } = await requireFounder();
    const parsed = affiliateInput.safeParse(data);
    if (!parsed.success) return { error: "Check the name, email and link name (3–32 letters, digits or dashes)." };
    const a = parsed.data;
    const token = newSecret();
    const hash = await sha256(token);
    await asUser(userId, (d) => [d.execute(sql`select app.founder_make_affiliate(${a.name}, ${a.email ?? null}, ${a.code}, ${a.pct}, ${a.note ?? null}, ${hash}, ${token})`)]);
    return { token };
  } catch (e) {
    if (short(e).includes("affiliate:code")) return { error: "That link name is taken. Pick another." };
    console.error("[founder] make affiliate", short(e));
    return { error: "Couldn't add them. Try again." };
  }
}

const updateInput = z.strictObject({ id: z.uuid(), pct: z.number().int().min(1).max(90).optional(), newLink: z.boolean().optional(), off: z.boolean().optional() });

/** Commission %, a fresh sign-in link (signs every browser out), or turn the affiliate off / on. */
export async function updateAffiliate(data: z.input<typeof updateInput>): Promise<boolean> {
  try {
    const { userId } = await requireFounder();
    const u = updateInput.parse(data);
    const token = u.newLink ? newSecret() : null;
    const hash = token ? await sha256(token) : null;
    await asUser(userId, (d) => [d.execute(sql`select app.founder_update_affiliate(${u.id}::uuid, ${u.pct ?? null}::int, ${hash}, ${token}, ${u.off ?? null}::boolean)`)]);
    return true;
  } catch (e) {
    console.error("[founder] update affiliate", short(e));
    return false;
  }
}

/** Allow or deny a browser waiting to sign in, or sign one out. */
export async function decidePartnerDevice(id: string, action: "allow" | "deny" | "revoke"): Promise<boolean> {
  try {
    const { userId } = await requireFounder();
    const dev = z.uuid().parse(id);
    const act = z.enum(["allow", "deny", "revoke"]).parse(action);
    await asUser(userId, (d) => [d.execute(sql`select app.founder_partner_device(${dev}::uuid, ${act})`)]);
    return true;
  } catch {
    return false;
  }
}

/** Mark a payout request paid (with the UTR / transaction id) or rejected (with why). */
export async function decidePayout(id: string, paid: boolean, reference: string): Promise<boolean> {
  try {
    const { userId } = await requireFounder();
    const p = z.uuid().parse(id);
    const ref = z.string().max(120).parse(reference).trim();
    await asUser(userId, (d) => [d.execute(sql`select app.founder_decide_payout(${p}::uuid, ${!!paid}, ${ref || null})`)]);
    return true;
  } catch {
    return false;
  }
}
