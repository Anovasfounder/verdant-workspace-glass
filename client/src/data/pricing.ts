/**
 * The plans as sold on the marketing site (/pricing): two audiences, three plans each.
 * Prices are in rupees a month. Paying for a year up front costs ten months (two months free),
 * shown on the cards as the lower monthly figure it works out to. The in-app Plan & billing screen
 * and the server's charges (src/server/billing.ts) read this list too.
 */

/**
 * Is Quicklee itself registered for GST? A business without a GSTIN must not charge GST, so while
 * this is false the price shown is the whole price. Turn it on once there is a GSTIN: 18% is then
 * added to every charge and the wording changes with it.
 */
export const GST_REGISTERED: boolean = false;
export const GST_NOTE = GST_REGISTERED ? "Prices in rupees, plus 18% GST" : "Prices in rupees, nothing added on top";

export type Audience = "freelancer" | "agency";
export type Cycle = "monthly" | "yearly";

export interface SitePlan {
  id: string;
  name: string;
  tag: string;
  monthly: number;
  /** Shown as the recommended plan, the middle card. */
  pick?: boolean;
  /** "Everything in …" line above the list, if the plan builds on another. */
  base?: string;
  features: string[];
  /** What the plan allows. null = no limit. The database enforces the same numbers (app.plan_limits, drizzle/0030): change both together. */
  limits: PlanLimits;
}
export interface PlanLimits {
  /** Active clients, and projects neither archived nor completed. */
  clients: number | null; projects: number | null;
  /** Teammates besides the owner. */
  seats: number;
  storageGb: number;
  /** Lee answers in a calendar month, for the whole workspace. */
  lee: number;
  /** Client portal links, the meeting scheduler (with Google and Zoom), and an own name and logo on the portal. */
  portal: boolean; meetings: boolean; brand: boolean;
}

export const YEAR_MONTHS = 10; // a year paid up front costs this many months
export const yearlyTotal = (p: SitePlan) => p.monthly * YEAR_MONTHS;
export const yearlyPerMonth = (p: SitePlan) => Math.round(yearlyTotal(p) / 12);
/** What Razorpay charges for one period, in paise. */
export const chargeOf = (p: SitePlan, cycle: Cycle) => Math.round((cycle === "yearly" ? yearlyTotal(p) : p.monthly) * (GST_REGISTERED ? 118 : 100));
export const yearlySavingPct = Math.round((1 - YEAR_MONTHS / 12) * 100); // 17

export const SITE_PLANS: Record<Audience, SitePlan[]> = {
  freelancer: [
    { id: "starter", name: "Starter", tag: "For your first clients", monthly: 0,
      features: ["3 active clients", "2 projects at a time", "GST documents & invoices", "20 Lee answers a month", "1 GB storage"], limits: { clients: 3, projects: 2, seats: 0, storageGb: 1, lee: 20, portal: false, meetings: false, brand: false } },
    { id: "pro", name: "Pro", tag: "For full-time freelancers", monthly: 799, pick: true, base: "Everything in Starter, plus",
      features: ["Unlimited clients & projects", "Client portal & welcome kit", "Meetings with Google Calendar & Meet", "500 Lee answers a month", "20 GB storage"], limits: { clients: null, projects: null, seats: 0, storageGb: 20, lee: 500, portal: true, meetings: true, brand: false } },
    { id: "pro-plus", name: "Pro Plus", tag: "For busy solo studios", monthly: 1499, base: "Everything in Pro, plus",
      features: ["1,500 Lee answers a month", "100 GB storage", "Your brand name and logo on the portal"], limits: { clients: null, projects: null, seats: 0, storageGb: 100, lee: 1500, portal: true, meetings: true, brand: true } },
  ],
  agency: [
    { id: "studio", name: "Studio", tag: "For small teams", monthly: 2499, base: "Everything in Pro Plus, plus",
      features: ["Up to 10 teammates", "Roles, access & view-as", "Shared pipeline and inbox", "2,000 Lee answers a month", "100 GB storage"], limits: { clients: null, projects: null, seats: 10, storageGb: 100, lee: 2000, portal: true, meetings: true, brand: true } },
    { id: "agency", name: "Agency", tag: "For growing agencies", monthly: 4999, pick: true, base: "Everything in Studio, plus",
      features: ["Up to 25 teammates", "5,000 Lee answers a month", "250 GB storage"], limits: { clients: null, projects: null, seats: 25, storageGb: 250, lee: 5000, portal: true, meetings: true, brand: true } },
    { id: "scale", name: "Scale", tag: "For large client books", monthly: 9999, base: "Everything in Agency, plus",
      features: ["Up to 60 teammates", "12,000 Lee answers a month", "1 TB storage"], limits: { clients: null, projects: null, seats: 60, storageGb: 1000, lee: 12000, portal: true, meetings: true, brand: true } },
  ],
};

/* ---------------- changes made in Admin → Pricing (drizzle/0047_pricing.sql) ---------------- */

/** What a founder may change on a card. Limits are not here: the database enforces them (app.plan_limits). */
export interface PlanEdit { monthly?: number; name?: string; tag?: string; base?: string; features?: string[]; pick?: boolean }
export type PricingEdits = Partial<Record<string, PlanEdit>>;
export const EDITABLE = ["monthly", "name", "tag", "base", "features", "pick"] as const;
/** No lowest price (owner's choice): ₹0 switches a plan on without Razorpay. The top is only a typing guard. */
export const PRICE_MIN = 0, PRICE_MAX = 999_999;
/** Plans from smallest to biggest, whatever they cost now (prices can be edited, even to ₹0). Same as app.plan_rank. */
export const PLAN_ORDER = ["starter", "pro", "pro-plus", "studio", "agency", "scale"] as const;
export const planRank = (id: string) => (PLAN_ORDER as readonly string[]).indexOf(id);
/** Starter is the free plan with no end; a paid plan set to ₹0 is still a plan you take. */
export const isStarter = (p: { id: string }) => p.id === "starter";

type Card = { monthly: number; name: string; tag: string; base: string | undefined; features: string[]; pick: boolean };
const cardOf = (p: SitePlan): Card => ({ monthly: p.monthly, name: p.name, tag: p.tag, base: p.base, features: [...p.features], pick: !!p.pick });
/** The cards as written above, before any change from the admin. */
export const DEFAULT_CARDS: Record<string, Card> = Object.fromEntries([...SITE_PLANS.freelancer, ...SITE_PLANS.agency].map((p) => [p.id, cardOf(p)]));
let applied = "{}";

/** Only the fields that differ from the defaults, for known plans; anything else is dropped. */
export function cleanEdits(edits: unknown): PricingEdits {
  const out: PricingEdits = {};
  if (!edits || typeof edits !== "object") return out;
  for (const [id, raw] of Object.entries(edits as Record<string, unknown>)) {
    const d = DEFAULT_CARDS[id];
    if (!d || !raw || typeof raw !== "object") continue;
    const e = raw as Record<string, unknown>, keep: PlanEdit = {};
    const price = e["monthly"];
    if (typeof price === "number" && Number.isInteger(price) && price !== d.monthly && (id === "starter" ? price === 0 : price >= PRICE_MIN && price <= PRICE_MAX)) keep.monthly = price;
    for (const k of ["name", "tag", "base"] as const) {
      const v = e[k];
      if (typeof v === "string" && v.trim() !== (d[k] ?? "") && (k !== "name" || v.trim())) keep[k] = v.trim();
    }
    const f = e["features"];
    if (Array.isArray(f)) {
      const list = f.filter((x): x is string => typeof x === "string").map((x) => x.trim()).filter(Boolean).slice(0, 12);
      if (list.join("\n") !== d.features.join("\n")) keep.features = list;
    }
    if (typeof e["pick"] === "boolean" && e["pick"] !== d.pick) keep.pick = e["pick"];
    if (Object.keys(keep).length) out[id] = keep;
  }
  return out;
}

/**
 * Puts the admin's changes onto the plan cards, in place, so everything that reads SITE_PLANS or
 * planOf (the pricing page, Plan & billing, the server's charges) sees the same prices. Called by
 * the server (src/server/pricing.ts) and, in the browser, by <PricingSync> in the root layout.
 * Each call starts from the defaults, so a change taken away goes back to the default.
 */
export function applyPricing(edits: PricingEdits) {
  const clean = cleanEdits(edits), key = JSON.stringify(clean);
  if (key === applied) return;
  for (const p of [...SITE_PLANS.freelancer, ...SITE_PLANS.agency]) {
    const d = DEFAULT_CARDS[p.id]!, e = clean[p.id] ?? {};
    p.monthly = e.monthly ?? d.monthly; p.name = e.name ?? d.name; p.tag = e.tag ?? d.tag;
    p.features = e.features ?? [...d.features];
    const base = e.base ?? d.base, pick = e.pick ?? d.pick;
    if (base) p.base = base; else delete p.base;
    if (pick) p.pick = true; else delete p.pick;
  }
  applied = key;
}

/* The comparison table: one row per line, one cell per plan in the order above. */
export type Cell = string | boolean;
export interface CompareGroup { title: string; rows: [string, Cell, Cell, Cell][] }

export const COMPARE: Record<Audience, CompareGroup[]> = {
  freelancer: [
    { title: "Clients & work", rows: [
      ["Active clients", "3", "Unlimited", "Unlimited"],
      ["Projects", "2 at a time", "Unlimited", "Unlimited"],
      ["Leads pipeline", true, true, true],
      ["Meeting scheduler", false, true, true],
    ] },
    { title: "Client portal", rows: [
      ["Private portal link per client", false, true, true],
      ["Device approval with a 4-digit code", false, true, true],
      ["Welcome kit", false, true, true],
      ["Encrypted chat", false, true, true],
      ["Your brand name and logo", false, false, true],
    ] },
    { title: "Money & documents", rows: [
      ["Quotes, invoices, receipts & contracts", true, true, true],
      ["GST worked out", true, true, true],
      ["Clients pay by UPI or bank transfer", false, true, true],
      ["Paid, due and late at a glance", true, true, true],
    ] },
    { title: "Lee & connections", rows: [
      ["Lee answers a month", "20", "500", "1,500"],
      ["Google Calendar & Meet", false, true, true],
    ] },
    { title: "Limits", rows: [
      ["Storage", "1 GB", "20 GB", "100 GB"],
      ["Teammates", false, false, false],
    ] },
  ],
  agency: [
    { title: "Team", rows: [
      ["Teammates", "Up to 10", "Up to 25", "Up to 60"],
      ["Roles, access & view-as", true, true, true],
      ["Shared pipeline and inbox", true, true, true],
    ] },
    { title: "Clients & portal", rows: [
      ["Clients & projects", "Unlimited", "Unlimited", "Unlimited"],
      ["Client portal, welcome kit & encrypted chat", true, true, true],
      ["Your brand name and logo", true, true, true],
      ["Meeting scheduler", true, true, true],
    ] },
    { title: "Money & documents", rows: [
      ["GST documents & invoices", true, true, true],
      ["Clients pay by UPI or bank transfer", true, true, true],
    ] },
    { title: "Lee & connections", rows: [
      ["Lee answers a month", "2,000", "5,000", "12,000"],
      ["Google Calendar & Meet", true, true, true],
    ] },
    { title: "Limits", rows: [
      ["Storage", "100 GB", "250 GB", "1 TB"],
    ] },
  ],
};

export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
