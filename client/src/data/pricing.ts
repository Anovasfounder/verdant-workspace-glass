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
  /** What the plan is sized for (shown as usage meters; not enforced yet). null = no limit. */
  limits: PlanLimits;
}
export interface PlanLimits { clients: number | null; projects: number | null; seats: number; storageGb: number; lee: number }

export const YEAR_MONTHS = 10; // a year paid up front costs this many months
export const yearlyTotal = (p: SitePlan) => p.monthly * YEAR_MONTHS;
export const yearlyPerMonth = (p: SitePlan) => Math.round(yearlyTotal(p) / 12);
/** What Razorpay charges for one period, in paise. */
export const chargeOf = (p: SitePlan, cycle: Cycle) => Math.round((cycle === "yearly" ? yearlyTotal(p) : p.monthly) * (GST_REGISTERED ? 118 : 100));
export const yearlySavingPct = Math.round((1 - YEAR_MONTHS / 12) * 100); // 17

export const SITE_PLANS: Record<Audience, SitePlan[]> = {
  freelancer: [
    { id: "starter", name: "Starter", tag: "For your first clients", monthly: 0,
      features: ["3 active clients", "2 projects at a time", "GST documents & invoices", "20 Lee answers a month", "1 GB storage"], limits: { clients: 3, projects: 2, seats: 1, storageGb: 1, lee: 20 } },
    { id: "pro", name: "Pro", tag: "For full-time freelancers", monthly: 799, pick: true, base: "Everything in Starter, plus",
      features: ["Unlimited clients & projects", "Client portal & welcome kit", "Connections & automations", "Meeting scheduler", "500 Lee answers a month", "20 GB storage"], limits: { clients: null, projects: null, seats: 1, storageGb: 20, lee: 500 } },
    { id: "pro-plus", name: "Pro Plus", tag: "For busy solo studios", monthly: 1499, base: "Everything in Pro, plus",
      features: ["1,500 Lee answers a month", "5,000 automation runs a month", "100 GB storage", "Your brand name and logo on the portal"], limits: { clients: null, projects: null, seats: 1, storageGb: 100, lee: 1500 } },
  ],
  agency: [
    { id: "studio", name: "Studio", tag: "For small teams", monthly: 2499, base: "Everything in Pro Plus, plus",
      features: ["Up to 10 teammates", "Roles, access & view-as", "Shared pipeline and inbox", "2,000 Lee answers a month", "100 GB storage"], limits: { clients: null, projects: null, seats: 10, storageGb: 100, lee: 2000 } },
    { id: "agency", name: "Agency", tag: "For growing agencies", monthly: 4999, pick: true, base: "Everything in Studio, plus",
      features: ["Up to 25 teammates", "5,000 Lee answers a month", "15,000 automation runs a month", "250 GB storage"], limits: { clients: null, projects: null, seats: 25, storageGb: 250, lee: 5000 } },
    { id: "scale", name: "Scale", tag: "For large client books", monthly: 9999, base: "Everything in Agency, plus",
      features: ["Up to 60 teammates", "12,000 Lee answers a month", "50,000 automation runs a month", "1 TB storage"], limits: { clients: null, projects: null, seats: 60, storageGb: 1000, lee: 12000 } },
  ],
};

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
    { title: "Lee & automations", rows: [
      ["Lee answers a month", "20", "500", "1,500"],
      ["Connections & automations", false, true, true],
      ["Automation runs a month", false, "1,000", "5,000"],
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
    { title: "Lee & automations", rows: [
      ["Lee answers a month", "2,000", "5,000", "12,000"],
      ["Automation runs a month", "5,000", "15,000", "50,000"],
    ] },
    { title: "Limits", rows: [
      ["Storage", "100 GB", "250 GB", "1 TB"],
    ] },
  ],
};

export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
