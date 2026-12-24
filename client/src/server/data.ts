import "server-only";
import { and, desc, eq, notInArray, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { z } from "zod";
import { asUser, type Db } from "@/db/client";
import { toClient, toMember, toProject, type ClientRow, type MemberRow, type ProjectRow } from "@/db/mappers";
import { clients, clientUpdates, members, projectMembers, projectRequirements, projects, workspaces } from "@/db/schema";
import type { ClientProfile } from "@/data/clients";
import type { ProjectFull } from "@/data/projects";
import { newProjectStages, stagesForType } from "@/data/project-stages";
import type { Member } from "@/data/team";
import type { PlanStatus } from "@/data/billing";
import type { clientCreate, clientPatch, memberCreate, memberUpdate, newClientInput, projectCreate, projectPatch, projectTeam } from "./schemas";

// Every query below names its workspace explicitly (`mine`) AND runs under the RLS policies,
// so a missing filter can't leak another workspace's rows. Each function is one round trip.

/** The caller's workspace, worked out in the database from the verified user id. */
const mine = sql`(select app.workspace_id())`;
const uid = () => crypto.randomUUID();
/** A batch whose length depends on the input (results are read by position). */
type Batch = [BatchItem<"pg">, ...BatchItem<"pg">[]];

/* ---------------- reads ---------------- */

function projectQuery(d: Db) {
  return d.select({
    id: projects.id, clientId: projects.clientId,
    clientName: sql<string | null>`(select c.company from clients c where c.workspace_id = ${projects.workspaceId} and c.id = ${projects.clientId})`,
    name: projects.name, type: projects.type, status: projects.status, stage: projects.stage,
    progress: projects.progress, stageDetails: projects.stageDetails, priority: projects.priority, startDate: projects.startDate, dueDate: projects.dueDate,
    brief: projects.brief, deliverables: projects.deliverables, links: projects.links, tags: projects.tags,
    commitments: projects.commitments, quote: projects.quote, milestones: projects.milestones,
    paymentTerms: projects.paymentTerms, files: projects.files, leadMemberId: projects.leadMemberId,
    version: projects.version, archivedAt: projects.archivedAt, createdAt: projects.createdAt,
    team: sql<string[]>`coalesce((select array_agg(pm.member_id order by pm.member_id) from project_members pm where pm.workspace_id = ${projects.workspaceId} and pm.project_id = ${projects.id}), '{}'::text[])`,
    requirements: sql<{ id: string; text: string; done: boolean }[]>`coalesce((select json_agg(json_build_object('id', r.id, 'text', r.text, 'done', r.done) order by r.position, r.id) from project_requirements r where r.workspace_id = ${projects.workspaceId} and r.project_id = ${projects.id}), '[]'::json)`,
  }).from(projects);
}
const oneProject = (d: Db, id: string) => projectQuery(d).where(and(eq(projects.workspaceId, mine), eq(projects.id, id)));

function clientQuery(d: Db) {
  return d.select({
    id: clients.id, name: clients.name, company: clients.company, email: clients.email, phone: clients.phone,
    city: clients.city, status: clients.status, tint: clients.tint, since: clients.since,
    billed: clients.billed, outstanding: clients.outstanding, contacts: clients.contacts, tags: clients.tags,
    notes: clients.notes, details: clients.details, portal: clients.portal,
    updates: sql<ClientRow["updates"]>`(select json_agg(u) from (select cu.id, cu.text, cu.kind, cu.created_at as at from client_updates cu where cu.workspace_id = ${clients.workspaceId} and cu.client_id = ${clients.id} order by cu.created_at desc limit 50) u)`,
  }).from(clients);
}
const oneClient = (d: Db, id: string) => clientQuery(d).where(and(eq(clients.workspaceId, mine), eq(clients.id, id)));

function memberQuery(d: Db) {
  return d.select({
    id: members.id, name: members.name, email: members.email, role: members.role, title: members.title,
    sections: members.sections, status: members.status, tint: members.tint, joinedAt: members.joinedAt,
    projects: sql<string[]>`coalesce((select array_agg(pm.project_id order by pm.project_id) from project_members pm where pm.workspace_id = ${members.workspaceId} and pm.member_id = ${members.id}), '{}'::text[])`,
  }).from(members).where(eq(members.workspaceId, mine)).orderBy(members.createdAt);
}

/**
 * Who the signed-in user is in their workspace: the owner, or a teammate who joined through
 * an invite. Read from the database, never from Supabase metadata.
 */
export interface Membership { memberId: string; studio: string; owner: boolean }
export interface WorkspaceData { workspaceId: string; records: import('@/lib/records').Stored[]; projects: ProjectFull[]; clients: ClientProfile[]; members: Member[]; me: Membership | null; /** May open the founder console. */ founder?: boolean; /** The seasonal scene chosen in the founder console. */ season?: import("@/data/season").SeasonSetting; /** The paid plan, if there ever was one. */ plan?: PlanStatus | null }

/** Page load: make sure the workspace exists, then read projects, clients and team. One round trip. */
export async function loadWorkspace(userId: string, owner: { name: string; email: string; studio: string }): Promise<WorkspaceData> {
  const [, me, ps, cs, ms, records] = await asUser(userId, (d) => [
    d.execute(sql`select app.ensure_workspace(${owner.name}, ${owner.email}, ${owner.studio})`),
    d.select({ workspaceId: members.workspaceId, memberId: members.id, studio: workspaces.studio, owner: sql<boolean>`${workspaces.ownerUserId} = app.user_id()` })
      .from(members).innerJoin(workspaces, eq(workspaces.id, members.workspaceId))
      .where(eq(members.userId, sql`app.user_id()`)).limit(1),
    projectQuery(d).where(eq(projects.workspaceId, mine)).orderBy(desc(projects.createdAt)),
    clientQuery(d).where(eq(clients.workspaceId, mine)).orderBy(desc(clients.createdAt)),
    memberQuery(d),
    d.execute(sql`select bucket,id,revision,payload from app.read_records() where bucket <> 'tickets'`),
  ] as const);
  return {
    records: records.rows as import('@/lib/records').Stored[], workspaceId: me[0]!.workspaceId,
    projects: (ps as ProjectRow[]).map(toProject), clients: (cs as ClientRow[]).map((c) => toClient(c)), members: (ms as MemberRow[]).map(toMember),
    me: (me as Membership[])[0] ?? null,
  };
}

/* ---------------- projects ---------------- */

export class NotFound extends Error {}
export class Conflict extends Error { constructor(readonly current: ProjectFull) { super("conflict"); } }
export class Forbidden extends Error {}

const firstProject = (rows: unknown) => {
  const r = (rows as ProjectRow[])[0];
  if (!r) throw new NotFound();
  return toProject(r);
};

const firstClient = (rows: unknown) => {
  const r = (rows as ClientRow[])[0];
  if (!r) throw new NotFound();
  return toClient(r);
};

/** Creates a project (and its new client, when the wizard added one) in one transaction. */
export async function createProject(userId: string, p: z.infer<typeof projectCreate>, nc: z.infer<typeof newClientInput> | null) {
  const res = await asUser(userId, (d) => {
    const q: unknown[] = [];
    if (nc) {
      q.push(d.insert(clients).values({
        workspaceId: mine, id: nc.id, name: nc.name, company: nc.company, email: nc.email, phone: nc.phone,
        status: "active", since: sql`to_char(now(), 'Mon YYYY')`,
        contacts: [{ name: nc.name, role: "Primary contact" }], tags: nc.type ? [nc.type] : [], notes: "Added while creating a project.",
      }));
      q.push(d.insert(clientUpdates).values({ workspaceId: mine, id: uid(), clientId: nc.id, text: "Client profile created", kind: "project" }));
    }
    const stages = p.stages ?? stagesForType(p.type);
    q.push(d.insert(projects).values({
      workspaceId: mine, id: p.id, clientId: p.clientId, name: p.name, type: p.type, status: p.status, stage: stages[0]!,
      stageDetails: newProjectStages(stages, p.status),
      progress: 0, priority: p.priority, startDate: p.startDate, dueDate: p.dueDate, brief: p.brief,
      deliverables: p.deliverables, links: p.links, tags: p.tags,
      commitments: { ...p.commitments, revisionsUsed: 0 }, quote: p.quote, milestones: p.milestones,
      paymentTerms: p.paymentTerms, files: p.files, leadMemberId: p.lead, createdBy: sql`app.user_id()`,
    }));
    if (p.requirements.length) q.push(d.insert(projectRequirements).values(p.requirements.map((r, i) => ({ workspaceId: mine, id: r.id, projectId: p.id, text: r.text, position: i }))));
    if (p.team.length) q.push(d.insert(projectMembers).values(p.team.map((m) => ({ workspaceId: mine, projectId: p.id, memberId: m }))));
    q.push(d.update(clients).set({ status: "active" }).where(and(eq(clients.workspaceId, mine), eq(clients.id, p.clientId))));
    q.push(d.insert(clientUpdates).values({ workspaceId: mine, id: uid(), clientId: p.clientId, text: `Project “${p.name}” started`, kind: "project" }));
    // The project and its visibility commit together, including when the client was just created.
    if (p.portalShared === false) {
      const cmd = JSON.stringify({ op: "portal", project: p.id, shared: false });
      q.push(d.execute(sql`select app.project_files(${cmd}::jsonb)`));
    }
    q.push(oneProject(d, p.id));
    q.push(oneClient(d, p.clientId));
    return q as unknown as Batch;
  });
  const all = res as unknown[];
  return { project: firstProject(all.at(-2)), client: firstClient(all.at(-1)) };
}

/** Edit fields. With `version`, the edit only applies if nobody changed the project since. */
export async function updateProject(userId: string, id: string, patch: z.infer<typeof projectPatch>, version?: number) {
  const { archived, ...fields } = patch;
  const [updated, rows] = await asUser(userId, (d) => [
    d.update(projects)
      .set({ ...fields, ...(archived === undefined ? {} : { archivedAt: archived ? sql`now()` : null }), version: sql`${projects.version} + 1` })
      .where(and(eq(projects.workspaceId, mine), eq(projects.id, id), ...(version === undefined ? [] : [eq(projects.version, version)])))
      .returning({ id: projects.id }),
    oneProject(d, id),
  ] as const);
  const current = firstProject(rows);
  if (!(updated as unknown[]).length) throw version !== undefined && current.version !== version ? new Conflict(current) : new Forbidden();
  return current;
}

export async function setRequirement(userId: string, projectId: string, requirementId: string, done: boolean) {
  const [updated, rows] = await asUser(userId, (d) => [
    d.update(projectRequirements).set({ done })
      .where(and(eq(projectRequirements.workspaceId, mine), eq(projectRequirements.projectId, projectId), eq(projectRequirements.id, requirementId)))
      .returning({ id: projectRequirements.id }),
    oneProject(d, projectId),
  ] as const);
  const current = firstProject(rows);
  if (!(updated as unknown[]).length) throw new Forbidden();
  return current;
}

/** Makes the project's team exactly `t.team`, led by `t.lead`. */
export async function setProjectTeam(userId: string, projectId: string, t: z.infer<typeof projectTeam>) {
  const res = await asUser(userId, (d) => {
    const q: unknown[] = [d.delete(projectMembers).where(and(eq(projectMembers.workspaceId, mine), eq(projectMembers.projectId, projectId), notInArray(projectMembers.memberId, t.team)))];
    if (t.team.length) q.push(d.insert(projectMembers).values(t.team.map((m) => ({ workspaceId: mine, projectId, memberId: m }))).onConflictDoNothing());
    q.push(d.update(projects).set({ leadMemberId: t.lead, version: sql`${projects.version} + 1` }).where(and(eq(projects.workspaceId, mine), eq(projects.id, projectId))).returning({ id: projects.id }));
    q.push(oneProject(d, projectId));
    return q as unknown as Batch;
  });
  const all = res as unknown[];
  const current = firstProject(all.at(-1));
  if (!(all.at(-2) as unknown[]).length) throw new Forbidden();
  return current;
}

export async function deleteProject(userId: string, id: string) {
  const [deleted] = await asUser(userId, (d) => [
    d.delete(projects).where(and(eq(projects.workspaceId, mine), eq(projects.id, id))).returning({ id: projects.id }),
  ] as const);
  if (!(deleted as unknown[]).length) throw new Forbidden();
  return { id };
}

/* ---------------- clients ---------------- */


export async function deleteClient(userId:string,id:string) {
  const [deleted]=await asUser(userId,d=>[d.delete(clients).where(and(eq(clients.workspaceId,mine),eq(clients.id,id))).returning({id:clients.id})]);
  if(!deleted.length) throw new Forbidden();
  return {id};
}

export async function createClient(userId: string, c: z.infer<typeof clientCreate>) {
  const [, , rows] = await asUser(userId, (d) => [
    d.insert(clients).values({ ...c, workspaceId: mine, details: c.details ?? null, portal: c.portal ?? null }),
    d.insert(clientUpdates).values({ workspaceId: mine, id: uid(), clientId: c.id, text: "Client profile created", kind: "project" }),
    oneClient(d, c.id),
  ] as const);
  return firstClient(rows);
}

export async function updateClient(userId: string, id: string, patch: z.infer<typeof clientPatch>) {
  const [updated, rows] = await asUser(userId, (d) => [
    d.update(clients).set(patch).where(and(eq(clients.workspaceId, mine), eq(clients.id, id))).returning({ id: clients.id }),
    oneClient(d, id),
  ] as const);
  const current = firstClient(rows);
  if (!(updated as unknown[]).length) throw new Forbidden();
  return current;
}

/* ---------------- team ---------------- */

/** Status isn't written here: a member is "invited" until they accept an invite (app.accept_invite). */
const memberValues = (m: z.infer<typeof memberUpdate>) => ({ name: m.name, email: m.email, role: m.role as Member["role"], title: m.title, sections: m.sections, tint: m.tint });

export async function createMember(userId: string, m: z.infer<typeof memberCreate>) {
  const res = await asUser(userId, (d) => {
    // Raw insert on purpose: Drizzle names every column (user_id and created_at as DEFAULT), and
    // app_user has no INSERT grant on those two, so Postgres refused every new teammate (42501).
    const v = memberValues(m);
    const sections = sql`array[${sql.join(v.sections.map((s) => sql`${s}`), sql`, `)}]::text[]`;
    const q: unknown[] = [d.execute(sql`insert into public.members (workspace_id, id, name, email, role, title, sections, status, tint)
      values (${mine}, ${m.id}, ${v.name}, ${v.email}, ${v.role}, ${v.title}, ${sections}, 'invited', ${v.tint})`)];
    if (m.projects.length) q.push(d.insert(projectMembers).values(m.projects.map((p) => ({ workspaceId: mine, projectId: p, memberId: m.id }))));
    q.push(memberQuery(d));
    return q as unknown as Batch;
  });
  return ((res as unknown[]).at(-1) as MemberRow[]).map(toMember);
}

/** Saves a member and makes their project assignments exactly `m.projects`. */
export async function updateMember(userId: string, id: string, m: z.infer<typeof memberUpdate>) {
  const res = await asUser(userId, (d) => {
    const q: unknown[] = [
      d.update(members).set(memberValues(m)).where(and(eq(members.workspaceId, mine), eq(members.id, id))).returning({ id: members.id }),
      d.update(projects).set({ leadMemberId: null }).where(and(eq(projects.workspaceId, mine), eq(projects.leadMemberId, id), notInArray(projects.id, m.projects))),
      d.delete(projectMembers).where(and(eq(projectMembers.workspaceId, mine), eq(projectMembers.memberId, id), notInArray(projectMembers.projectId, m.projects))),
    ];
    if (m.projects.length) q.push(d.insert(projectMembers).values(m.projects.map((p) => ({ workspaceId: mine, projectId: p, memberId: id }))).onConflictDoNothing());
    q.push(memberQuery(d));
    return q as unknown as Batch;
  });
  const all = res as unknown[];
  if (!(all[0] as unknown[]).length) throw new Forbidden();
  return (all.at(-1) as MemberRow[]).map(toMember);
}

export async function deleteMember(userId: string, id: string) {
  const [, deleted] = await asUser(userId, (d) => [
    d.update(projects).set({ leadMemberId: null }).where(and(eq(projects.workspaceId, mine), eq(projects.leadMemberId, id))),
    d.delete(members).where(and(eq(members.workspaceId, mine), eq(members.id, id))).returning({ id: members.id }),
  ] as const);
  if (!(deleted as unknown[]).length) throw new Forbidden();
  return { id };
}
