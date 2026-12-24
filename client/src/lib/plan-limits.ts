// The plan's limits on screen: a word before someone fills in a form that can't be saved, and "See
// plans" next to every refusal. The database enforces the limits (drizzle/0030_plan_limits.sql).
// /demo has none, and neither does a workspace kept only in the browser.
import { toast } from "sonner";
import { intent } from "@/components/portal/formIntent";
import { atLimit, limitMessage, type PlanLimitKind } from "@/data/billing";
import { navigateSheet } from "./navigate-sheet";
import { currentPlan, useCurrentPlan } from "./plan-badge";
import { clientsStore, membersStore, projectsStore } from "./session";

export function planUse() {
  return {
    clients: clientsStore.get().filter((c) => c.status === "active").length,
    projects: projectsStore.get().filter((p) => !p.archived && p.status !== "completed").length,
    seats: membersStore.get().filter((m) => m.role !== "owner").length,
  };
}

export function seePlans() {
  intent.set("settings:plan");
  navigateSheet("settings", { replace: false });
}

export const planToast = (message: string) => toast.error(message, { id: "plan-limit", duration: 8000, action: { label: "See plans", onClick: seePlans } });

/** Says so and returns true when the plan has no room for one more, or doesn't include it. */
export function planStops(what: PlanLimitKind): boolean {
  const plan = currentPlan();
  if (!plan || !atLimit(what, plan, planUse())) return false;
  planToast(limitMessage(what, plan));
  return true;
}

/** For screens that show it in place: why the plan doesn't include this, or null when it does. */
export function usePlanGap(what: "portal" | "meetings" | "brand"): string | null {
  const plan = useCurrentPlan();
  return plan && atLimit(what, plan, { clients: 0, projects: 0, seats: 0 }) ? limitMessage(what, plan) : null;
}

/** Why another active client can't be added, or null while there is room. Leads always can. */
export function useClientsFull(): string | null {
  const plan = useCurrentPlan();
  const clients = clientsStore.use().filter((c) => c.status === "active").length;
  return plan && atLimit("clients", plan, { clients, projects: 0, seats: 0 }) ? limitMessage("clients", plan) : null;
}
