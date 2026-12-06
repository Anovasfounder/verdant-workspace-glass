import { createContext, useContext } from "react";
import { persisted } from "./store";
import { roles, type Member } from "@/data/team";
import type { ProjectFull } from "@/data/projects";
import type { ClientProfile } from "@/data/clients";
import { seedMeetings, type Meeting } from "@/data/meetings";
import { seedAutomations, seedConnections, seedSubscription, seedTickets, type AutomationId, type Connection, type IntegrationId, type Subscription, type Ticket } from "@/data/settings";
import type { Session } from "./identity";

export { firstName } from "./identity";

/** A new workspace has only its owner; Gate fills in their name and email. */
export const ownerMember: Member = { id: "owner", name: "", email: "", role: "owner", title: "Owner", sections: roles.owner.sections, projects: [], status: "active", tint: "mint", joined: "" };

// v2: empty starting stores (samples only in /demo). v3: samples are back on the real
// dashboard while SAMPLE_DATA (lib/site.ts) is on; v2 browsers had saved an owner-only team.
export const storeKeys = { members: "verdant-members:v3", projects: "verdant-projects:v3", clients: "verdant-clients:v3" } as const;
export const membersStore = persisted<Member[]>(storeKeys.members, [ownerMember]);
export const projectsStore = persisted<ProjectFull[]>(storeKeys.projects, []);
export const clientsStore = persisted<ClientProfile[]>(storeKeys.clients, []);
export const meetingsStore = persisted<Meeting[]>("verdant-meetings:v1", seedMeetings());
export const connectionsStore = persisted<Partial<Record<IntegrationId, Connection>>>("verdant-connections:v1", seedConnections);
export const automationsStore = persisted<Partial<Record<AutomationId, boolean>>>("verdant-automations:v1", seedAutomations);
export const subscriptionStore = persisted<Subscription>("verdant-subscription:v1", seedSubscription);
export const ticketsStore = persisted<Ticket[]>("verdant-tickets:v1", seedTickets);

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
