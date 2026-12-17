"use server";

import { z } from "zod";
import { choice, planOf, type BillingState } from "@/data/billing";
import { dbConfigured } from "@/db/client";
import { verifiedUser } from "@/lib/auth-server";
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
