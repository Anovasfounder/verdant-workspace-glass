// What the Plan & billing screen and the server both need to know about a workspace's Quicklee plan.
import { SITE_PLANS, isStarter, planRank, type Audience, type Cycle, type SitePlan } from "./pricing";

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
  /** Given by Quicklee (Admin → Give a plan), not paid for. */
  gift?: boolean;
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
  /** Whop is offered as a second checkout (cards from outside India). */
  whop?: boolean;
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
  if (isStarter(planOf(plan))) return current ? "wait" : "current";
  if (!current) return "buy";
  // Bigger or smaller by the plan itself, not today's price: a price can be edited (even to ₹0).
  const a = planRank(current.plan), b = planRank(plan);
  if (b > a) return "buy";
  if (b < a) return "wait";
  if (cycle === current.cycle) {
    const oneTime = /^(order|free|whop)_/.test(current.id);
    return oneTime && new Date(current.ends).getTime() - now < RENEW_DAYS * 86_400_000 ? "renew" : "current";
  }
  return cycle === "yearly" ? "buy" : "wait";
}

/** Which plans an account is offered: agency workspaces, or anyone already on an agency plan, see the agency ones. */
export const isAgencyPlan = (plan: string) => SITE_PLANS.agency.some((p) => p.id === plan);
export const audienceOf = (kind: string | undefined, plan: string): Audience => (kind === "agency" || isAgencyPlan(plan) ? "agency" : "freelancer");

/** The agency plan that fits a team size picked at sign-up or in the agency setup. */
export const planForTeam = (size: string) => (size === "6–15" ? "agency" : size === "16–50" || size === "50+" ? "scale" : "studio");

/** What the workspace actually uses, for the meters and the recommendation. `seats`: teammates besides the owner. Storage in bytes; it and Lee's answers this month are null while loading. */
export interface Usage { clients: number; projects: number; seats: number; storage: number | null; lee: number | null }
export interface Advice { plan: string; why: string }

const nextUp = (plan: string, audience: Audience) => {
  const list = SITE_PLANS[audience];
  const i = list.findIndex((p) => p.id === plan);
  return i >= 0 ? list[i + 1] ?? null : list.find((p) => !isStarter(p)) ?? null;
};

/**
 * A plan worth moving to, from real usage only (nothing is guessed): a limit nearly reached, or an
 * agency workspace still on the free plan. Null when the current plan fits.
 */
export function recommend(plan: string, audience: Audience, u: Usage): Advice | null {
  const cur = planOf(plan), up = nextUp(plan, audience);
  if (!up) return null;
  const { clients, projects, seats, storageGb } = cur.limits;
  const gb = u.storage === null ? 0 : u.storage / 1e9;
  if (audience === "agency" && !isAgencyPlan(cur.id)) return { plan: up.id, why: u.seats > 0 ? `${u.seats + 1} people share this workspace and ${cur.name} is a one-person plan.` : "Teammates, roles and the shared inbox come with an agency plan." };
  if (clients !== null && u.clients >= clients) return { plan: up.id, why: `You have ${u.clients} active clients and ${cur.name} is sized for ${clients}.` };
  if (projects !== null && u.projects >= projects) return { plan: up.id, why: `${u.projects} projects are running and ${cur.name} is sized for ${projects} at a time.` };
  if (cur.limits.seats > 0 && seats >= Math.ceil(cur.limits.seats * 0.8)) return { plan: up.id, why: `${seats} of ${cur.limits.seats} seats are taken.` };
  if (u.lee !== null && u.lee >= cur.limits.lee * 0.8) return { plan: up.id, why: `You've used ${u.lee.toLocaleString("en-IN")} of this month's ${cur.limits.lee.toLocaleString("en-IN")} Lee answers.` };
  if (gb >= storageGb * 0.8) return { plan: up.id, why: `You've used ${Math.round((gb / storageGb) * 100)}% of your ${storageGb >= 1000 ? `${storageGb / 1000} TB` : `${storageGb} GB`} storage.` };
  return null;
}

/* ---------------- limits ---------------- */

/** What a plan can run out of, or not include. The names the database uses (app.refuse_plan). */
export const planLimitKinds = ["clients", "projects", "seats", "portal", "meetings", "brand", "storage", "lee"] as const;
export type PlanLimitKind = (typeof planLimitKinds)[number];

export const gbLabel = (gb: number) => (gb >= 1000 ? `${gb / 1000} TB` : `${gb} GB`);

/** Why something was refused and what to do about it, for people in the studio. Clients never see these. */
export function limitMessage(what: PlanLimitKind, planId: string): string {
  const { name, limits: l } = planOf(planId);
  switch (what) {
    case "clients": return `${name} covers ${l.clients} active clients and you've reached that. Move a client to Past, or choose a bigger plan.`;
    case "projects": return `${name} covers ${l.projects} projects at a time and you've reached that. Complete or archive one, or choose a bigger plan.`;
    case "seats": return l.seats ? `${name} covers up to ${l.seats} teammates and you've reached that. Remove one, or choose a bigger plan.` : `Teammates come with an agency plan. You're on ${name}.`;
    case "portal": return `Client portals start with Pro. You're on ${name}.`;
    case "meetings": return `The meeting scheduler starts with Pro. You're on ${name}.`;
    case "brand": return `Your own brand name and logo start with Pro Plus. You're on ${name}.`;
    case "storage": return `This doesn't fit in ${name}'s ${gbLabel(l.storageGb)} of storage. Delete files you don't need, or choose a bigger plan.`;
    case "lee": return `This month's ${l.lee.toLocaleString("en-IN")} Lee answers are used up. More come on the 1st, or choose a bigger plan.`;
  }
}

/** Is there room for one more, going by what the screen already knows? The database has the last word. */
export function atLimit(what: PlanLimitKind, planId: string, u: Pick<Usage, "clients" | "projects" | "seats">): boolean {
  const l = planOf(planId).limits;
  if (what === "clients" || what === "projects" || what === "seats") { const cap = l[what]; return cap !== null && u[what] >= cap; }
  return what === "portal" || what === "meetings" || what === "brand" ? !l[what] : false;
}

/** Reads a database refusal, "plan_limit:clients:starter". */
export function readPlanLimit(message: string): { what: PlanLimitKind; plan: string } | null {
  const [, what, plan] = /plan_limit:([a-z]+):([a-z-]+)/.exec(message) ?? [];
  return what && plan && (planLimitKinds as readonly string[]).includes(what) ? { what: what as PlanLimitKind, plan } : null;
}
