import { roles, type Member, type Role, type SectionId } from "@/data/team";

/** Who is looking: a team member (agency workspaces), or null for a solo freelancer (sees everything but Team). */
type Viewer = Pick<Member, "role" | "sections" | "projects"> | null | undefined;

const full = (r: Role) => r === "owner" || r === "admin";

/** Can this viewer open a section? Home is always open; Team is for owners and admins of an agency. */
export function canSee(v: Viewer, s: SectionId, agency = !!v): boolean {
  if (s === "home") return true;
  if (s === "team") return agency && !!v && full(v.role);
  if (!v) return true;
  if (full(v.role)) return true;
  return v.sections.includes(s);
}

export const canManageTeam = (v: Viewer) => !!v && full(v.role);

/** Projects a viewer works on: all for owners, admins and roles that see every project; else only assigned ones. */
export function visibleProjects<P extends { id: string }>(v: Viewer, list: P[]): P[] {
  if (!v || roles[v.role].allProjects) return list;
  return list.filter((p) => v.projects.includes(p.id));
}

/** A role's default sections (used when inviting or resetting a member). */
export const defaultSections = (r: Role): SectionId[] => [...roles[r].sections];
