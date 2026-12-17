// What the Plan & billing screen and the server both need to know about a workspace's Quicklee plan.
import { SITE_PLANS, type Cycle, type SitePlan } from "./pricing";

export const allPlans: SitePlan[] = [...SITE_PLANS.freelancer, ...SITE_PLANS.agency];
export const planOf = (id: string): SitePlan => allPlans.find((p) => p.id === id) ?? allPlans[0]!;

export interface CurrentPlan {
  id: string; plan: string; cycle: Cycle; status: string;
  /** Paid up to (ISO). */
  ends: string;
  /** Paise. */
  amount: number;
  /** Charged again by itself at `ends`. */
  renews: boolean;
  /** Razorpay's page for fixing a failed payment. */
  fix?: string | null;
}
export interface PlanPayment { id: string; amount: number; at: string; plan: string; cycle: Cycle; receipt?: string | null }
export interface BillingState {
  owner: boolean;
  current: CurrentPlan | null;
  payments: PlanPayment[];
  /** Plans can be bought here right now. */
  open: boolean;
  /** Monthly plans renew by themselves. */
  autopay: boolean;
  /** Test keys: no real money moves. */
  test: boolean;
}

/** What decides whether the workspace is open (app.plan_status). */
export interface PlanStatus { plan: string; cycle: Cycle; ends: string; ended: boolean; owner: boolean; renews: boolean }

/** How long before the end people are reminded, and can pay for the next period. */
export const RENEW_DAYS = 10;

/**
 * What choosing a plan means, given the one in force:
 * buy (start or upgrade now), renew (pay for the next period early), current, or wait (a smaller
 * plan, or a shorter cycle, can start once the paid period ends).
 */
export function choice(current: CurrentPlan | null, plan: string, cycle: Cycle, now = Date.now()): "buy" | "renew" | "current" | "wait" {
  if (!planOf(plan).monthly) return current ? "wait" : "current";
  if (!current) return "buy";
  const a = planOf(current.plan), b = planOf(plan);
  if (b.monthly > a.monthly) return "buy";
  if (b.monthly < a.monthly) return "wait";
  if (cycle === current.cycle) {
    const oneTime = current.id.startsWith("order_");
    return oneTime && new Date(current.ends).getTime() - now < RENEW_DAYS * 86_400_000 ? "renew" : "current";
  }
  return cycle === "yearly" ? "buy" : "wait";
}
