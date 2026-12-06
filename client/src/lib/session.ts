import { createContext, useContext } from "react";
import { persisted } from "./store";
import { seedMembers, type Member } from "@/data/team";
import { seedProjects, type ProjectFull } from "@/data/projects";
import { clientProfiles, type ClientProfile } from "@/data/clients";
import { seedMeetings, type Meeting } from "@/data/meetings";
import { seedAutomations, seedConnections, seedSubscription, seedTickets, type AutomationId, type Connection, type IntegrationId, type Subscription, type Ticket } from "@/data/settings";
import type { Session } from "./identity";

export { firstName } from "./identity";

export const membersStore = persisted<Member[]>("verdant-members:v1", seedMembers);
export const projectsStore = persisted<ProjectFull[]>("verdant-projects:v1", seedProjects);
export const clientsStore = persisted<ClientProfile[]>("verdant-clients:v1", clientProfiles);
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
