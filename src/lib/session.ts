import { persisted } from "./store";
import { roles, seedMembers, type Member } from "@/data/team";
import { seedProjects, type ProjectFull } from "@/data/projects";
import { clientProfiles, type ClientProfile } from "@/data/clients";

/**
 * Front-end session (dummy auth; no backend yet).
 * - freelancer: one person, sees every section except Team.
 * - agency: a workspace with members. `userId` is who signed in (the owner or a member);
 *   the owner (or an admin) can "view as" another member with `actingAs`.
 * - client: signed in to the client portal with the credentials set in Clients.
 */
export type AccountKind = "freelancer" | "agency" | "client";
export interface Session {
  kind: AccountKind; name: string; email: string; workspace: string;
  userId: string | null; actingAs: string | null; clientId?: string;
  teamSize?: string | undefined; services?: string[];
}

export const sessionStore = persisted<Session | null>("verdant-session:v1", null);
export const membersStore = persisted<Member[]>("verdant-members:v1", seedMembers);
export const projectsStore = persisted<ProjectFull[]>("verdant-projects:v1", seedProjects);
export const clientsStore = persisted<ClientProfile[]>("verdant-clients:v1", clientProfiles);

export const useSession = () => sessionStore.use();

/** The member whose access applies right now (null for a solo freelancer). */
export function actorOf(s: Session | null, members: Member[]): Member | null {
  if (!s || s.kind !== "agency") return null;
  const id = s.actingAs ?? s.userId ?? "owner";
  return members.find((m) => m.id === id) ?? members.find((m) => m.id === s.userId) ?? null;
}
export function useActor() {
  const s = useSession();
  const members = membersStore.use();
  return actorOf(s, members);
}
/** The person who actually signed in (for the account switcher). */
export function useSignedInMember() {
  const s = useSession();
  const members = membersStore.use();
  return s?.kind === "agency" ? members.find((m) => m.id === s.userId) ?? null : null;
}

const first = (n: string) => n.trim().split(/\s+/)[0] ?? n;
const nameFromEmail = (e: string) => first(e.split("@")[0]!.replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()));

/** Workspace sign-in. Known member emails sign in as that member; anything else as a freelancer. */
export function signInWorkspace(email: string): Session {
  const m = membersStore.get().find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
  const s: Session = m
    ? { kind: "agency", name: m.name, email: m.email, workspace: "Arjun Studio", userId: m.id, actingAs: null }
    : { kind: "freelancer", name: nameFromEmail(email), email: email.trim(), workspace: `${nameFromEmail(email)} Studio`, userId: null, actingAs: null };
  sessionStore.set(s);
  return s;
}

/** Client portal sign-in with the credentials set up for that client. Returns null when they don't match. */
export function signInClient(email: string, password: string): Session | null {
  const c = clientsStore.get().find((x) => x.portal?.enabled && x.portal.email.toLowerCase() === email.trim().toLowerCase());
  if (!c || c.portal!.password !== password) return null;
  const s: Session = { kind: "client", name: c.name, email: c.portal!.email, workspace: c.company, userId: null, actingAs: null, clientId: c.id };
  sessionStore.set(s);
  return s;
}

export const demo = {
  freelancer: (): Session => { const s: Session = { kind: "freelancer", name: "Arjun Mehta", email: "arjun@arjunstudio.in", workspace: "Arjun Studio", userId: null, actingAs: null }; sessionStore.set(s); return s; },
  agency: (): Session => { const s: Session = { kind: "agency", name: "Arjun Mehta", email: "arjun@arjunstudio.in", workspace: "Arjun Studio", userId: "owner", actingAs: null }; sessionStore.set(s); return s; },
  member: (): Session => signInWorkspace("rohan@arjunstudio.in"),
  client: (): Session => signInClient("asha@ashafoods.in", "asha2026")!,
};

/** Finish sign-up: create the workspace. An agency's owner record takes the new person's name. */
export function createWorkspace(p: { name: string; email: string; kind: "freelancer" | "agency"; workspace: string; teamSize?: string | undefined; services: string[]; invites?: { email: string; role: Member["role"] }[] }) {
  if (p.kind === "agency") {
    membersStore.set((ms) => {
      const owner = { ...ms.find((m) => m.id === "owner")!, name: p.name, email: p.email };
      const invited: Member[] = (p.invites ?? []).filter((i) => i.email.includes("@")).map((i, k) => ({
        id: `m-inv-${Date.now()}-${k}`, name: nameFromEmail(i.email), email: i.email, role: i.role, title: roles[i.role].label, sections: [...roles[i.role].sections], projects: [], status: "invited", tint: "lime", joined: "Invited today",
      }));
      return [owner, ...ms.filter((m) => m.id !== "owner"), ...invited];
    });
  }
  sessionStore.set({ kind: p.kind, name: p.name, email: p.email, workspace: p.workspace, userId: p.kind === "agency" ? "owner" : null, actingAs: null, teamSize: p.teamSize, services: p.services });
}

export const viewAs = (memberId: string | null) => sessionStore.set((s) => (s ? { ...s, actingAs: memberId && memberId !== s.userId ? memberId : null } : s));
export const signOut = () => sessionStore.set(null);
export { first as firstName };
