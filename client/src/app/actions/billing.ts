"use server";

import { z } from "zod";
import { MAX_SERVICES, SERVICE_LENGTH } from "@/data/business";
import { choice, isAgencyPlan, planOf, type BillingState } from "@/data/billing";
import { TEAM_SIZES } from "@/data/onboarding";
import { dbConfigured } from "@/db/client";
import { serverAuth, verifiedUser } from "@/lib/auth-server";
import { requireDbActor } from "@/server/auth";
import { billingState, checkCoupon, CouponError, startPurchase, startWhopPurchase, stopRenewal, syncPurchase } from "@/server/billing";
import { attachReferral } from "@/server/affiliates";
import { COUPON_RE, cleanCoupon } from "@/data/coupons";
import { checkoutSigned } from "@/server/razorpay";
import { hit } from "@/lib/rate-limit";
import { couponLabel } from "@/data/coupons";

/** The workspace's plan and payments, or null when they can't be loaded. */
export async function billingAction(): Promise<BillingState | null> {
  if (!dbConfigured) return null;
  try {
    return await billingState((await requireDbActor({ evenIfEnded: true })).userId);
  } catch (e) {
    console.error("billing: load", e);
    return null;
  }
}

const couponCode = z.string().max(40).transform(cleanCoupon).pipe(z.string().regex(COUPON_RE));
const pick = z.strictObject({ plan: z.string().refine((id) => planOf(id).id === id && id !== "starter"), cycle: z.enum(["monthly", "yearly"]), coupon: couponCode.optional() });

/** Checks a coupon for the plan: the price after it, or why it doesn't work. Nothing is used up yet. */
export async function checkCouponAction(data: z.input<typeof pick>): Promise<{ code: string; label: string; list: number; amount: number } | { error: string }> {
  try {
    const p = pick.safeParse(data);
    if (!p.success || !p.data.coupon) return { error: "That code doesn't exist. Check the spelling." };
    const { userId } = await requireDbActor({ evenIfEnded: true });
    if (!hit(`coupon:${userId}`, { limit: 20, windowMs: 10 * 60 * 1000 }).ok) return { error: "Too many tries. Wait a few minutes." };
    const c = await checkCoupon(userId, p.data.coupon, p.data.plan, p.data.cycle);
    return { code: c.code, label: couponLabel(c), list: c.list, amount: c.amount };
  } catch (e) {
    if (e instanceof CouponError) return { error: e.message };
    console.error("billing: coupon", e);
    return { error: "Couldn't check that code. Try again." };
  }
}
/** `free`: the plan is ₹0 right now and is already switched on; no Razorpay window. */
export interface Checkout { key: string; id: string; amount: number; email: string; free?: boolean }

/** Starts a purchase. The price always comes from data/pricing.ts, never from the browser. */
export async function startPlanAction(data: z.input<typeof pick>): Promise<{ checkout: Checkout } | { error: string }> {
  try {
    const { plan, cycle, coupon } = pick.parse(data);
    const { userId } = await requireDbActor({ evenIfEnded: true });
    const s = await billingState(userId);
    if (!s.owner) return { error: "Only the workspace owner can change the plan." };
    if (!s.open) return { error: "Payments aren't open yet." };
    if (!["buy", "renew"].includes(choice(s.current, plan, cycle))) return { error: "You can move to that plan when your current one ends." };
    const user = await verifiedUser();
    await attachReferral(userId); // an affiliate's link, before the first payment
    return { checkout: { ...(await startPurchase(userId, plan, cycle, coupon)), email: user?.email ?? "" } };
  } catch (e) {
    if (e instanceof CouponError) return { error: e.message };
    console.error("billing: start", e);
    return { error: "Couldn't open the payment page. Nothing was charged. Try again." };
  }
}

/** The second checkout: Whop's page for buyers paying from outside India. Same checks as startPlanAction. */
export async function startWhopAction(data: z.input<typeof pick>): Promise<{ url: string; id: string } | { error: string }> {
  try {
    const { plan, cycle, coupon } = pick.parse(data);
    const { userId } = await requireDbActor({ evenIfEnded: true });
    if (!hit(`whop:start:${userId}`, { limit: 10, windowMs: 10 * 60_000 }).ok) return { error: "Too many tries. Wait a few minutes." };
    const s = await billingState(userId);
    if (!s.owner) return { error: "Only the workspace owner can change the plan." };
    if (!s.whop) return { error: "Paying from outside India isn't open yet." };
    if (!["buy", "renew"].includes(choice(s.current, plan, cycle))) return { error: "You can move to that plan when your current one ends." };
    await attachReferral(userId);
    return await startWhopPurchase(userId, plan, cycle, coupon);
  } catch (e) {
    if (e instanceof CouponError) return { error: e.message };
    console.error("billing: whop start", (e as Error)?.message?.slice(0, 200));
    return { error: "Couldn't open Whop's payment page. Nothing was charged. Try again." };
  }
}

/** Back from Whop: reads that purchase from Whop. True once the plan is on; false = not yet (the webhook finishes it). */
export async function confirmWhopAction(id: string): Promise<boolean> {
  try {
    if (!/^whop_[A-Za-z0-9]{1,60}$/.test(id)) return false;
    const { userId } = await requireDbActor({ evenIfEnded: true });
    if (!hit(`whop:confirm:${userId}`, { limit: 20, windowMs: 10 * 60_000 }).ok) return false;
    await syncPurchase(id);
    return (await billingState(userId)).current?.id === id;
  } catch (e) {
    console.error("billing: whop confirm", (e as Error)?.message?.slice(0, 200));
    return false;
  }
}

const result = z.strictObject({ id: z.string().regex(/^(sub|order)_[A-Za-z0-9]+$/), payment: z.string().regex(/^pay_[A-Za-z0-9]+$/), signature: z.string().max(200) });

/** After checkout: check the signature, then read the purchase back from Razorpay. False = not confirmed yet (the webhook will finish it). */
export async function confirmPlanAction(data: z.input<typeof result>): Promise<boolean> {
  try {
    const r = result.parse(data);
    const { userId } = await requireDbActor({ evenIfEnded: true });
    if (!checkoutSigned(r.id, r.payment, r.signature)) return false;
    await syncPurchase(r.id);
    return (await billingState(userId)).current?.id === r.id;
  } catch (e) {
    console.error("billing: confirm", e);
    return false;
  }
}

export async function cancelRenewalAction(): Promise<boolean> {
  try {
    await stopRenewal((await requireDbActor({ evenIfEnded: true })).userId);
    return true;
  } catch (e) {
    console.error("billing: cancel", e);
    return false;
  }
}

const agencySetup = z.strictObject({
  workspace: z.string().trim().min(2).max(120),
  size: z.enum(TEAM_SIZES),
  services: z.array(z.string().trim().min(1).max(SERVICE_LENGTH)).max(MAX_SERVICES),
});

/**
 * Turns a freelancer workspace into an agency one (Team, roles, view-as), with the details from the
 * agency setup. Only the owner, and only once an agency plan is paid for: the plan is read from the
 * database, never taken from the browser.
 */
export async function becomeAgencyAction(data: z.input<typeof agencySetup>): Promise<{ ok: true } | { error: string }> {
  const parsed = agencySetup.safeParse(data);
  if (!parsed.success) return { error: "Add your agency name and team size." };
  try {
    const { userId } = await requireDbActor({ evenIfEnded: true });
    const s = await billingState(userId);
    if (!s.owner) return { error: "Only the workspace owner can set up the agency." };
    if (!s.current || !isAgencyPlan(s.current.plan)) return { error: "Pay for an agency plan first." };
    const auth = await serverAuth(true);
    if (!auth) return { error: "Couldn't save your agency. Try again." };
    const { workspace, size, services } = parsed.data;
    const { error } = await auth.auth.updateUser({ data: { workspace_kind: "agency", workspace_name: workspace, team_size: size, services } });
    if (error) throw error;
    return { ok: true };
  } catch (e) {
    console.error("billing: become agency", e);
    return { error: "Couldn't save your agency. Your plan is paid; try again from Plan & billing." };
  }
}
