import { servicesOf, type Business } from "@/data/business";
import { businessStore, marketingStore, useActor, useSession } from "./session";

export const useBusiness = () => businessStore.use();
export const setBusiness = (patch: Business) => businessStore.set((b) => ({ ...b, ...patch }));

/** Owners, admins and solo freelancers change it; the database enforces the same (drizzle/0028_business.sql). */
export function useCanEditBusiness() {
  const actor = useActor();
  return !actor || actor.role === "owner" || actor.role === "admin";
}

/** What the studio offers, wherever it was last written down. */
export function useServices(): string[] {
  const s = useSession();
  // A teammate's own sign-up answers say nothing about this studio.
  const signup = s && (s.kind === "freelancer" || s.userId === "owner") ? s.services ?? [] : [];
  return servicesOf(businessStore.use(), marketingStore.use().page?.services ?? [], signup);
}
