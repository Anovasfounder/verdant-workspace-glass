"use server";

import { z } from "zod";
import { MAX_SERVICES, SERVICE_LENGTH } from "@/data/business";
import { choice, isAgencyPlan, planOf, type BillingState } from "@/data/billing";
import { TEAM_SIZES } from "@/data/onboarding";
import { dbConfigured } from "@/db/client";
import { serverAuth, verifiedUser } from "@/lib/auth-server";
import { requireDbActor } from "@/server/auth";
import { billingState, startPurchase, stopRenewal, syncPurchase } from "@/server/billing";
import { checkoutSigned } from "@/server/razorpay";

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

const pick = z.strictObject({ plan: z.string().refine((id) => planOf(id).id === id && planOf(id).monthly > 0), cycle: z.enum(["monthly", "yearly"]) });
export interface Checkout { key: string; id: string; amount: number; email: string }

/** Starts a purchase. The price always comes from data/pricing.ts, never from the browser. */
export async function startPlanAction(data: z.input<typeof pick>): Promise<{ checkout: Checkout } | { error: string }> {
  try {
    const { plan, cycle } = pick.parse(data);
    const { userId } = await requireDbActor({ evenIfEnded: true });
    const s = await billingState(userId);
    if (!s.owner) return { error: "Only the workspace owner can change the plan." };
    if (!s.open) return { error: "Payments aren't open yet." };
    if (!["buy", "renew"].includes(choice(s.current, plan, cycle))) return { error: "You can move to that plan when your current one ends." };
    const user = await verifiedUser();
    return { checkout: { ...(await startPurchase(userId, plan, cycle)), email: user?.email ?? "" } };
  } catch (e) {
    console.error("billing: start", e);
    return { error: "Couldn't open the payment page. Nothing was charged. Try again." };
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
