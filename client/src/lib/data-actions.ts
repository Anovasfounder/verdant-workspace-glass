// Every change to projects, clients and the team goes through here.
// The screen updates at once (optimistic). On a signed-in account the change is then saved
// by a server action; if that fails, the stores roll back and a toast explains why.
// On /demo (and before the database is connected) the change stays in the browser.
import { toast } from "sonner";
import {
  createClientAction, createMemberAction, createProjectAction, deleteMemberAction, deleteProjectAction,
  setProjectTeamAction, setRequirementAction, updateClientAction, updateMemberAction, updateProjectAction,
} from "@/app/actions/data";
import type { ClientProfile } from "@/data/clients";
import type { ProjectFull, ProjectPatch } from "@/data/projects";
import type { Member } from "@/data/team";
import type { ActionResult } from "./action-result";
import { dayMonth } from "./dates";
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
  try { r = await save(); } catch { r = { ok: false, error: "failed", message: "Couldn't reach the server. Check your connection." }; }
  if (r.ok) { saved?.(r.data); return true; }
  restore(before);
  if (r.latest !== undefined) saved?.(r.latest);
  toast.error(r.message);
  if (r.error === "unauthorized") window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  return false;
}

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
export function createProject(p: ProjectFull, newClient: ClientProfile | null) {
  return commit(() => {
    if (newClient) clientsStore.set((l) => [newClient, ...l]);
    projectsStore.set((l) => [p, ...l]);
    syncMemberProjects(p.id, p.team);
    clientsStore.set((l) => l.map((c) => (c.id === p.clientId ? { ...c, status: "active", updates: [{ id: newId("u"), text: `Project “${p.name}” started`, time: "Just now", kind: "project" }, ...c.updates] } : c)));
  }, () => createProjectAction({
    id: p.id, clientId: p.clientId, name: p.name, type: p.type, status: p.status, priority: p.priority,
    startDate: p.startDate ?? null, dueDate: p.dueDate ?? "", brief: p.brief, deliverables: p.deliverables,
    requirements: p.requirements.map(({ id, text }) => ({ id, text })), links: p.links, tags: p.tags,
    commitments: p.commitments, quote: p.quote, milestones: p.milestones, paymentTerms: p.paymentTerms,
    files: p.files, team: p.team, lead: p.lead,
  }, newClient && { id: newClient.id, name: newClient.name, company: newClient.company, email: newClient.email, phone: newClient.phone, type: p.type }),
  (saved) => { putProject(saved.project); putClient(saved.client); });
}

/** Changes project fields. `guard` makes the save fail if someone else edited the project meanwhile. */
export function updateProject(id: string, patch: ProjectPatch, guard = false) {
  const version = projectsStore.get().find((p) => p.id === id)?.version;
  return commit(() => editProject(id, (p) => {
    const { startDate, ...rest } = patch;
    const next: ProjectFull = { ...p, ...rest };
    if (startDate !== undefined) { next.startDate = startDate ?? undefined; next.start = dayMonth(startDate) || p.start; }
    if (patch.dueDate !== undefined) next.due = dayMonth(patch.dueDate);
    if (patch.clientId !== undefined) next.client = clientsStore.get().find((c) => c.id === patch.clientId)?.company ?? p.client;
    return next;
  }), () => updateProjectAction(id, patch, guard ? version : undefined), putProject);
}

/** Progress moves with a slider: the screen follows every step, the save waits until it stops. */
const progressTimers = new Map<string, { timer: ReturnType<typeof setTimeout>; before: number }>();
export function setProgress(id: string, progress: number) {
  const pending = progressTimers.get(id);
  const before = pending?.before ?? projectsStore.get().find((p) => p.id === id)?.progress ?? 0;
  if (pending) clearTimeout(pending.timer);
  editProject(id, (p) => ({ ...p, progress }));
  if (!usesServerData()) return;
  progressTimers.set(id, { before, timer: setTimeout(() => {
    progressTimers.delete(id);
    void commit(() => {}, () => updateProjectAction(id, { progress }), putProject).then((saved) => { if (!saved) editProject(id, (p) => ({ ...p, progress: before })); });
  }, 450) });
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

export function deleteProject(id: string) {
  return commit(() => {
    projectsStore.set((l) => l.filter((p) => p.id !== id));
    syncMemberProjects(id, []);
  }, () => deleteProjectAction(id));
}

/* ---------------- clients ---------------- */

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
  }, () => deleteMemberAction(id));
}
