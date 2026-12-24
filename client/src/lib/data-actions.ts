// Every change to projects, clients and the team goes through here.
// The screen updates at once (optimistic). On a signed-in account the change is then saved
// by a server action; if that fails, the stores roll back and a toast explains why.
// On /demo (and before the database is connected) the change stays in the browser.
import { playSound } from "@/lib/chime";
import { toast } from "sonner";
import { unstable_isUnrecognizedActionError as isOldTab } from "next/navigation";
import {
  deleteClientAction, createClientAction, createMemberAction, createProjectAction, deleteMemberAction, deleteProjectAction,
  setProjectTeamAction, setRequirementAction, updateClientAction, updateMemberAction, updateProjectAction,
} from "@/app/actions/data";
import type { ClientProfile } from "@/data/clients";
import { settleMilestone, type ProjectFull, type ProjectPatch } from "@/data/projects";
import { stageNames } from "@/data/project-stages";
import type { Member } from "@/data/team";
import type { ActionResult } from "./action-result";
import { dayMonth } from "./dates";
import { planToast } from "./plan-limits";
import { clientsStore, membersStore, projectsStore } from "./session";
import { usesServerData } from "./store";

type Snapshot = { projects: ProjectFull[]; clients: ClientProfile[]; members: Member[] };
const snapshot = (): Snapshot => ({ projects: projectsStore.get(), clients: clientsStore.get(), members: membersStore.get() });
const restore = (s: Snapshot) => { projectsStore.set(s.projects); clientsStore.set(s.clients); membersStore.set(s.members); };

/** Applies `change` now; saves it with `save` when the account uses the database. Resolves to success. */
async function commit<T>(change: () => void, save: () => Promise<ActionResult<T>>, saved?: (data: T) => void): Promise<boolean> {
  const before = snapshot();
  change();
  if (!usesServerData()) return true;
  let r: ActionResult<T>;
  try { r = await save(); } catch (e) { r = reachError(e); }
  if (r.ok) { saved?.(r.data); return true; }
  restore(before);
  if (r.latest !== undefined) saved?.(r.latest);
  explain(r);
  return false;
}

const reachError = (e: unknown): ActionResult<never> => ({ ok: false, error: "failed", message: isOldTab(e) ? "Not saved. Quicklee was updated: reload the page, then try again." : "Couldn't reach the server. Check your connection." });

function explain(r: Extract<ActionResult<unknown>, { ok: false }>) {
  if (r.error === "plan") planToast(r.message); else toast.error(r.message);
  if (r.error === "unauthorized") window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
}

/**
 * A delete that waits for the Undo toast (`removeWithUndo`): `remove` takes it off the screen,
 * `undo` puts it back, `commit` saves the delete once the toast is gone and puts it back if that fails.
 */
function later(take: () => () => void, save: () => Promise<ActionResult<unknown>>) {
  let putBack = () => {};
  return {
    remove: () => { putBack = take(); },
    undo: () => putBack(),
    commit: async () => {
      if (!usesServerData()) return;
      let r: ActionResult<unknown>;
      try { r = await save(); } catch (e) { r = reachError(e); }
      if (r.ok) return;
      putBack();
      explain(r);
    },
  };
}

const insertAt = <T,>(list: T[], i: number, item: T) => (i < 0 || i > list.length ? [item, ...list] : [...list.slice(0, i), item, ...list.slice(i)]);

const putProject = (p: ProjectFull) => projectsStore.set((l) => l.map((x) => (x.id === p.id ? p : x)));
const putClient = (c: ClientProfile) => clientsStore.set((l) => (l.some((x) => x.id === c.id) ? l.map((x) => (x.id === c.id ? c : x)) : [c, ...l]));
const editProject = (id: string, fn: (p: ProjectFull) => ProjectFull) => projectsStore.set((l) => l.map((p) => (p.id === id ? fn(p) : p)));
/** Keeps each member's project list in step with project teams (the database has one copy; the UI reads both). */
const syncMemberProjects = (projectId: string, team: string[]) =>
  membersStore.set((ms) => ms.map((m) => {
    const on = team.includes(m.id), was = m.projects.includes(projectId);
    return on === was ? m : { ...m, projects: on ? [...m.projects, projectId] : m.projects.filter((x) => x !== projectId) };
  }));

/** A fresh id for a new record. */
export const newId = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;

/* ---------------- projects ---------------- */

/** `newClient` is set when the wizard added the client in the same flow. */
export function createProject(p: ProjectFull, newClient: ClientProfile | null, portalShared = true) {
  return commit(() => {
    if (newClient) clientsStore.set((l) => [newClient, ...l]);
    projectsStore.set((l) => [p, ...l]);
    syncMemberProjects(p.id, p.team);
    clientsStore.set((l) => l.map((c) => (c.id === p.clientId ? { ...c, status: "active", updates: [{ id: newId("u"), text: `Project “${p.name}” started`, time: "Just now", kind: "project", at: new Date().toISOString() }, ...c.updates] } : c)));
  }, () => createProjectAction({
    id: p.id, clientId: p.clientId, name: p.name, type: p.type, status: p.status, priority: p.priority,
    startDate: p.startDate ?? null, dueDate: p.dueDate ?? "", brief: p.brief, deliverables: p.deliverables,
    requirements: p.requirements.map(({ id, text }) => ({ id, text })), links: p.links, tags: p.tags,
    commitments: p.commitments, quote: p.quote, milestones: p.milestones, paymentTerms: p.paymentTerms,
    portalShared, files: p.files, team: p.team, lead: p.lead, stages: stageNames(p),
  }, newClient && { id: newClient.id, name: newClient.name, company: newClient.company, email: newClient.email, phone: newClient.phone, type: p.type }),
  (saved) => { putProject(saved.project); putClient(saved.client); });
}

/** Changes project fields. `guard` makes the save fail if someone else edited the project meanwhile. */
export function updateProject(id: string, patch: ProjectPatch, guard: boolean | number = false) {
  const version = typeof guard === "number" ? guard : guard ? projectsStore.get().find((p) => p.id === id)?.version : undefined;
  return commit(() => editProject(id, (p) => {
    const { startDate, ...rest } = patch;
    const next: ProjectFull = { ...p, ...rest };
    if (startDate !== undefined) { next.startDate = startDate ?? undefined; next.start = dayMonth(startDate) || p.start; }
    if (patch.dueDate !== undefined) next.due = dayMonth(patch.dueDate);
    if (patch.clientId !== undefined) next.client = clientsStore.get().find((c) => c.id === patch.clientId)?.company ?? p.client;
    return next;
  }), () => updateProjectAction(id, patch, version), putProject);
}

/**
 * Marks a project's payment paid after its invoice was paid. Quiet on purpose: someone who may
 * confirm money but not edit projects still confirms the payment, and the project keeps its status.
 */
export async function markMilestonePaid(projectId: string, milestoneId: string) {
  const p = projectsStore.get().find((x) => x.id === projectId);
  if (!p) return;
  const milestones = settleMilestone(p.milestones, milestoneId);
  if (milestones === p.milestones) return;
  if (!usesServerData()) return editProject(projectId, (x) => ({ ...x, milestones }));
  const r = await updateProjectAction(projectId, { milestones }).catch(() => null);
  if (r?.ok) putProject(r.data);
}

export function toggleRequirement(projectId: string, requirementId: string) {
  const done = !projectsStore.get().find((p) => p.id === projectId)?.requirements.find((r) => r.id === requirementId)?.done;
  return commit(() => editProject(projectId, (p) => ({ ...p, requirements: p.requirements.map((r) => (r.id === requirementId ? { ...r, done } : r)) })),
    () => setRequirementAction(projectId, requirementId, done), putProject);
}

/** Sets who works on the project and who leads it. */
export function setProjectTeam(projectId: string, team: string[], lead: string | null) {
  const l = lead && team.includes(lead) ? lead : null;
  return commit(() => { editProject(projectId, (p) => ({ ...p, team, lead: l })); syncMemberProjects(projectId, team); },
    () => setProjectTeamAction(projectId, { team, lead: l }), putProject);
}

function deletionResult(ok: boolean) {
  if (ok) playSound("delete");
  return ok;
}

export function deleteProject(id: string) {
  return commit(() => {
    projectsStore.set((l) => l.filter((p) => p.id !== id));
    syncMemberProjects(id, []);
  }, () => deleteProjectAction(id)).then(deletionResult);
}

/** Deletes a project behind the Undo toast. */
export function projectRemoval(id: string) {
  return later(() => {
    const list = projectsStore.get(), i = list.findIndex((p) => p.id === id), p = list[i];
    projectsStore.set((l) => l.filter((x) => x.id !== id));
    syncMemberProjects(id, []);
    return () => {
      if (!p) return;
      projectsStore.set((l) => (l.some((x) => x.id === id) ? l : insertAt(l, i, p)));
      syncMemberProjects(id, p.team);
    };
  }, () => deleteProjectAction(id));
}

/* ---------------- clients ---------------- */

/** Deletes a client behind the Undo toast. */
export function clientRemoval(id: string) {
  return later(() => {
    const list = clientsStore.get(), i = list.findIndex((c) => c.id === id), c = list[i];
    clientsStore.set((l) => l.filter((x) => x.id !== id));
    return () => { if (c) clientsStore.set((l) => (l.some((x) => x.id === id) ? l : insertAt(l, i, c))); };
  }, () => deleteClientAction(id));
}

export function deleteClient(id:string) {
  return commit(()=>clientsStore.set(list=>list.filter(c=>c.id!==id)),()=>deleteClientAction(id)).then(deletionResult);
}

export function addClient(c: ClientProfile) {
  // The chat isn't part of the client record on the server (it's the messages table).
  const { project: _snapshot, updates: _updates, chat: _chat, ...fields } = c;
  return commit(() => clientsStore.set((l) => [c, ...l]), () => createClientAction(fields), putClient);
}

/** Changes client fields (profile, portal settings, chat). */
export function updateClient(id: string, patch: Partial<Omit<ClientProfile, "id" | "updates" | "project">>) {
  const { chat: _chat, ...fields } = patch;
  const change = () => clientsStore.set((l) => l.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  // A chat-only change (the /demo chat) has nothing to save on the server.
  if (!Object.keys(fields).length) { change(); return Promise.resolve(true); }
  return commit(change, () => updateClientAction(id, fields), putClient);
}

/** Shows portal settings the server already saved (e.g. making a portal link switches the portal on). */
export function setClientPortal(id: string, portal: ClientProfile["portal"]) {
  clientsStore.set((l) => l.map((c) => (c.id === id ? { ...c, ...(portal ? { portal } : {}) } : c)));
}

/* ---------------- team ---------------- */

const memberInput = (m: Member) => ({ name: m.name, email: m.email, role: m.role, title: m.title, sections: m.sections, status: m.status, tint: m.tint, projects: m.projects });

/** Adds a teammate and puts them on `m.projects`. */
export function addMember(m: Member) {
  return commit(() => {
    membersStore.set((ms) => [...ms, m]);
    projectsStore.set((ps) => ps.map((p) => (m.projects.includes(p.id) && !p.team.includes(m.id) ? { ...p, team: [...p.team, m.id] } : p)));
  }, () => createMemberAction({ id: m.id, ...memberInput(m) }), (list) => membersStore.set(list));
}

/** Saves a teammate; their projects become exactly `m.projects`. */
export function saveMember(m: Member) {
  return commit(() => {
    membersStore.set((ms) => ms.map((x) => (x.id === m.id ? m : x)));
    projectsStore.set((ps) => ps.map((p) => {
      const on = m.projects.includes(p.id), was = p.team.includes(m.id);
      if (on === was) return p;
      return on ? { ...p, team: [...p.team, m.id] } : { ...p, team: p.team.filter((t) => t !== m.id), lead: p.lead === m.id ? null : p.lead };
    }));
  }, () => updateMemberAction(m.id, memberInput(m)), (list) => membersStore.set(list));
}

export function removeMember(id: string) {
  return commit(() => {
    membersStore.set((ms) => ms.filter((x) => x.id !== id));
    projectsStore.set((ps) => ps.map((p) => ({ ...p, team: p.team.filter((t) => t !== id), lead: p.lead === id ? null : p.lead })));
  }, () => deleteMemberAction(id)).then(deletionResult);
}

/** Removes a teammate behind the Undo toast; Undo puts them back on their projects too. */
export function memberRemoval(id: string) {
  return later(() => {
    const list = membersStore.get(), i = list.findIndex((m) => m.id === id), m = list[i];
    const on = projectsStore.get().filter((p) => p.team.includes(id) || p.lead === id).map((p) => ({ id: p.id, lead: p.lead === id }));
    membersStore.set((ms) => ms.filter((x) => x.id !== id));
    projectsStore.set((ps) => ps.map((p) => ({ ...p, team: p.team.filter((t) => t !== id), lead: p.lead === id ? null : p.lead })));
    return () => {
      if (!m) return;
      membersStore.set((ms) => (ms.some((x) => x.id === id) ? ms : insertAt(ms, i, m)));
      projectsStore.set((ps) => ps.map((p) => {
        const was = on.find((x) => x.id === p.id);
        if (!was) return p;
        return { ...p, team: p.team.includes(id) ? p.team : [...p.team, id], lead: was.lead && !p.lead ? id : p.lead };
      }));
    };
  }, () => deleteMemberAction(id));
}
