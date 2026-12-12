// Database rows → the shapes the portal already renders (ProjectFull, ClientProfile, Member).
// Pure functions with no "server-only" import, so they are unit-tested.
import type { ClientDetails, ClientProfile, ClientStatus, ClientUpdate, PortalAccess } from "@/data/clients";
import type { Tint } from "@/data/home";
import { projectProgress } from "@/data/project-stages";
import type { Commitments, PayMilestone, Priority, ProjectFile, ProjectFull, ProjectStages, ProjectStatus, Quote } from "@/data/projects";
import type { Member, Role, SectionId } from "@/data/team";
import { dayMonth, monthYear, timeAgo } from "@/lib/dates";

const iso = (v: Date | string | null | undefined) => (v instanceof Date ? v.toISOString() : v ?? "");

export interface ProjectRow {
  id: string; clientId: string; clientName: string | null; name: string; type: string;
  status: ProjectStatus; stage: string; progress: number; priority: Priority;
  stageDetails?: ProjectStages;
  startDate: string | null; dueDate: string | null; brief: string; deliverables: string[];
  links: { label: string; url: string }[]; tags: string[];
  commitments: Commitments; quote: Quote; milestones: PayMilestone[]; paymentTerms: string;
  files: ProjectFile[]; leadMemberId: string | null; version: number;
  archivedAt: Date | string | null; createdAt: Date | string;
  team: string[] | null; requirements: { id: string; text: string; done: boolean }[] | null;
}

export function toProject(r: ProjectRow): ProjectFull {
  const created = iso(r.createdAt).slice(0, 10);
  return {
    id: r.id, name: r.name, clientId: r.clientId, client: r.clientName ?? "", type: r.type,
    status: r.status, stage: r.stage, progress: r.progress, priority: r.priority,
    stageDetails: r.stageDetails ?? {},
    start: dayMonth(r.startDate) || dayMonth(created), due: dayMonth(r.dueDate),
    startDate: r.startDate ?? undefined, dueDate: r.dueDate ?? undefined,
    brief: r.brief, deliverables: r.deliverables, requirements: r.requirements ?? [],
    links: r.links, tags: r.tags, commitments: r.commitments, quote: r.quote,
    milestones: r.milestones, paymentTerms: r.paymentTerms, files: r.files,
    team: r.team ?? [], lead: r.leadMemberId, createdAt: dayMonth(created),
    version: r.version, archived: !!r.archivedAt,
  };
}

export interface ClientRow {
  id: string; name: string; company: string; email: string; phone: string; city: string;
  status: ClientStatus; tint: Tint; since: string; billed: number | string; outstanding: number | string;
  contacts: { name: string; role: string }[]; tags: string[]; notes: string;
  details: ClientDetails | null; portal: PortalAccess | null;
  updates: { id: string; text: string; kind: ClientUpdate["kind"]; at: string }[] | null;
}

export function toClient(r: ClientRow, now = new Date()): ClientProfile {
  return {
    id: r.id, name: r.name, company: r.company, email: r.email, phone: r.phone, city: r.city,
    status: r.status, tint: r.tint, since: r.since, billed: Number(r.billed), outstanding: Number(r.outstanding),
    // Conversations live in the messages table now (src/lib/messages.ts); this stays empty.
    contacts: r.contacts, tags: r.tags, notes: r.notes, chat: [],
    updates: (r.updates ?? []).map((u) => ({ id: u.id, text: u.text, kind: u.kind, at: u.at, time: timeAgo(u.at, now) })),
    ...(r.details ? { details: r.details } : {}),
    ...(r.portal ? { portal: r.portal } : {}),
  };
}

export interface MemberRow {
  id: string; name: string; email: string; role: Role; title: string; sections: string[];
  status: "active" | "invited"; tint: Tint; joinedAt: string | null; projects: string[] | null;
}

export function toMember(r: MemberRow): Member {
  return {
    id: r.id, name: r.name, email: r.email, role: r.role, title: r.title,
    sections: r.sections as SectionId[], projects: r.projects ?? [],
    status: r.status, tint: r.tint, joined: monthYear(r.joinedAt),
  };
}

/** A client's current project, worked out from the projects list (replaces the stored snapshot). */
export function currentProjectOf(clientId: string, list: ProjectFull[]): ClientProfile["project"] {
  const open = list.filter((p) => p.clientId === clientId && !p.archived);
  const p = open.find((x) => x.status !== "completed") ?? open[0];
  return p ? { name: p.name, stage: p.stage, progress: projectProgress(p), due: p.due } : undefined;
}
