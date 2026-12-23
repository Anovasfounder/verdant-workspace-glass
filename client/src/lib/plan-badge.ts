import { useSyncExternalStore } from "react";
import { planOf } from "@/data/billing";
import { subscriptionStore } from "./session";
import { usesServerData } from "./store";

/**
 * The plan shown next to "Plan & billing" in the profile menu. A real workspace learns it from the
 * page load (Gate → app.plan_status) and from Plan & billing after a payment; /demo reads its
 * sample subscription. Not persisted: it is always what the server last said.
 */
type Badge = { plan: string; ended: boolean } | null;
let badge: Badge = null;
const listeners = new Set<() => void>();

export function setPlanBadge(next: Badge) {
  if (badge?.plan === next?.plan && badge?.ended === next?.ended) return;
  badge = next;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** The real workspace's plan id. Null on /demo, in browser-only workspaces and until it is known. */
export const currentPlan = () => (usesServerData() ? badge?.plan ?? null : null);
export const useCurrentPlan = () => useSyncExternalStore(subscribe, currentPlan, () => null);

/** "Starter", "Pro", … or "Ended". Null on a real workspace until the plan is known. */
export function usePlanLabel(): string | null {
  const live = useSyncExternalStore(subscribe, () => badge, () => null);
  const demo = subscriptionStore.use();
  if (!usesServerData()) return planOf(demo.plan).name;
  if (!live) return null;
  return live.ended ? "Ended" : planOf(live.plan).name;
}

/** The workspace id, so the pass's member number is the same on every screen (Gate sets it). */
let seed = "";
export const setPassSeed = (id: string) => { seed = id; };
export const passSeed = (fallback: string) => seed || fallback;
