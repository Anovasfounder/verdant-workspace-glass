import { accounts, arrGoal, cashInBank, cmgr, cogsIds, costs, defaultAlive, finance, last, logoChurn, momGrowth, monthsToGoal, movement, mrrBridge, mrrSeries, unitEconomics } from "@/data/admin";

/** Every headline number on the console, derived once from the sample data. */
const mrr = last(mrrSeries);
const bridge = mrrBridge(movement);
const growth = momGrowth(mrrSeries);
const pace = cmgr(mrrSeries.slice(-6));
const fin = finance(mrr, costs, cogsIds, cashInBank);
const unit = unitEconomics(mrr, accounts.paying, bridge.revenueChurn, fin.grossMargin);
const toGoal = monthsToGoal(mrr, arrGoal, pace);
const alive = defaultAlive(mrr, pace, fin.total, cashInBank);

/** "Mar 2027" for n months after Dec 2026. */
export function monthLabel(n: number) {
  if (!Number.isFinite(n)) return "not at this pace";
  const d = new Date(2026, 11 + n, 1);
  return d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

export const m = {
  mrr, arr: mrr * 12, bridge, growth, pace, fin, unit, toGoal, alive,
  logoChurn: logoChurn(accounts),
  projectedArr3: mrr * Math.pow(1 + pace, 3) * 12,
  goalEta: monthLabel(toGoal),
};
