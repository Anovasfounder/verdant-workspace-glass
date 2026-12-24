import { createContext, useContext, useMemo } from "react";
import { currentProjectOf } from "@/db/mappers";
import { persisted } from "./store";
import { roles, type Member } from "@/data/team";
import type { ProjectFull } from "@/data/projects";
import type { ClientProfile } from "@/data/clients";
import type { Meeting } from "@/data/meetings";
import type { AutomationId, Connection, IntegrationId, Subscription, Ticket } from "@/data/settings";
import type { Session } from "./identity";
import type { PayMethod } from "@/data/money";
import { emptyBusiness, type Business } from "@/data/business";
import { emptyMarketing, type MarketingState, type Review } from "@/data/marketing";

export { firstName } from "./identity";

/** A new workspace has only its owner; Gate fills in their name and email. */
export const ownerMember: Member = { id: "owner", name: "", email: "", role: "owner", title: "Owner", sections: roles.owner.sections, projects: [], status: "active", tint: "mint", joined: "" };

/** Real accounts start empty; sample records exist only in /demo (lib/sample-data.ts seeds them).
 *  v4 / v2: browsers that saved sample records under the old keys start clean. */
export const storeKeys = {
  members: "verdant-members:v4", projects: "verdant-projects:v4", clients: "verdant-clients:v4",
  meetings: "verdant-meetings:v2", connections: "verdant-connections:v2", automations: "verdant-automations:v2",
  subscription: "verdant-subscription:v2", tickets: "verdant-tickets:v2",
  pipeline: "verdant-pipeline:v1", methods: "verdant-pay-methods:v1", marketing: "verdant-marketing:v1",
  reviews: "verdant-reviews:v1", business: "verdant-business:v1",
} as const;
export const emptySubscription: Subscription = { plan: "starter", cycle: "monthly", renews: "" };
export const membersStore = persisted<Member[]>(storeKeys.members, [ownerMember]);
export const projectsStore = persisted<ProjectFull[]>(storeKeys.projects, [], { shared: true });
export const clientsStore = persisted<ClientProfile[]>(storeKeys.clients, [], { shared: true });
export const meetingsStore = persisted<Meeting[]>(storeKeys.meetings, [], { shared: true });
/** The time zone picked for each client in the meeting scheduler (client id → IANA zone), kept in this browser. */
export const meetingZonesStore = persisted<Record<string, string>>("verdant-meeting-zones:v1", {});
export const connectionsStore = persisted<Partial<Record<IntegrationId, Connection>>>(storeKeys.connections, {});
export const automationsStore = persisted<Partial<Record<AutomationId, boolean>>>(storeKeys.automations, {});
export const subscriptionStore = persisted<Subscription>(storeKeys.subscription, emptySubscription);
export const ticketsStore = persisted<Ticket[]>(storeKeys.tickets, []);
/** Where the studio gets paid (Money → Methods); clients see the UPI, bank and QR ones on invoices. */
export const methodsStore = persisted<PayMethod[]>(storeKeys.methods, [], { shared: true });
/** Marketing on a real account: planned posts, review asks, page and referral switches. */
export const marketingStore = persisted<MarketingState>(storeKeys.marketing, emptyMarketing);
/** What the studio offers and whether it charges GST (Settings → Business). Read and change it through lib/business.ts. */
export const businessStore = persisted<Business>(storeKeys.business, emptyBusiness);
/** Reviews clients wrote through their review links. Read-only here: only the server writes them. */
export const reviewsStore = persisted<Review[]>(storeKeys.reviews, []);

export const SessionContext = createContext<{
  session: Session | null;
  viewAs: (memberId: string | null) => void;
}>({ session: null, viewAs: () => {} });

export const useSession = () => useContext(SessionContext).session;
export const useViewAs = () => useContext(SessionContext).viewAs;

/** The member whose access applies in the workspace preview. */
export function actorOf(s: Session | null, members: Member[]): Member | null {
  if (!s || s.kind !== "agency") return null;
  return members.find((m) => m.id === (s.actingAs ?? s.userId)) ?? members.find((m) => m.id === s.userId) ?? null;
}

export function useActor() {
  const s = useSession();
  const members = membersStore.use();
  return actorOf(s, members);
}

export function useSignedInMember() {
  const s = useSession();
  const members = membersStore.use();
  return s?.kind === "agency" ? members.find((m) => m.id === s.userId) ?? null : null;
}

/** Clients with their current project worked out from the projects list (stays right as projects change). */
export function useClientsWithProjects(): ClientProfile[] {
  const clients = clientsStore.use();
  const projects = projectsStore.use();
  return useMemo(() => clients.map((c) => {
    const project = currentProjectOf(c.id, projects) ?? c.project;
    return project ? { ...c, project } : c;
  }), [clients, projects]);
}
