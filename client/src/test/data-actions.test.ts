import { afterAll, beforeEach, describe, expect, it, mock } from "bun:test";
import type { ProjectFull } from "@/data/projects";
import type { ActionResult } from "@/lib/action-result";

// The server actions and toasts are replaced, so these tests cover the browser side:
// optimistic changes, saving, and rolling back when the server says no.
let next: ActionResult<unknown> = { ok: true, data: null };
const calls: string[] = [];
let projectSaveArgs: unknown[] = [];
const respond = (name: string) => async () => { calls.push(name); return next; };
mock.module("@/app/actions/data", () => ({
  createProjectAction: respond("createProject"), updateProjectAction: (...args: unknown[]) => { projectSaveArgs = args; return respond("updateProject")(); }, setRequirementAction: respond("setRequirement"),
  setProjectTeamAction: respond("setProjectTeam"), deleteClientAction: respond("deleteClient"), deleteProjectAction: respond("deleteProject"), createClientAction: respond("createClient"),
  updateClientAction: respond("updateClient"), createMemberAction: respond("createMember"), updateMemberAction: respond("updateMember"),
  deleteMemberAction: respond("deleteMember"),
}));
const toasts: string[] = [];
mock.module("sonner", () => ({ toast: { error: (m: string) => toasts.push(m) } }));

const { deleteProject, setProjectTeam, toggleRequirement, updateProject } = await import("@/lib/data-actions");
const { membersStore, projectsStore, storeKeys } = await import("@/lib/session");
const { setAccountScope } = await import("@/lib/store");
const { seedMembers, seedProjects } = await import("@/data/demo/records");

const project: ProjectFull = { ...seedProjects[0]!, version: 1 };
let scope = 0;
function useAccount(fromServer: boolean) {
  setAccountScope(`test-${++scope}`, { [storeKeys.projects]: [project], [storeKeys.members]: seedMembers }, fromServer);
}

afterAll(() => setAccountScope(""));
beforeEach(() => { calls.length = 0; toasts.length = 0; projectSaveArgs = []; next = { ok: true, data: null }; localStorage.clear(); });

describe("data actions in the browser (demo / not connected)", () => {
  it("changes the stores without calling the server", async () => {
    useAccount(false);
    expect(await updateProject(project.id, { status: "review" })).toBe(true);
    expect(projectsStore.get()[0]?.status).toBe("review");
    expect(calls).toEqual([]);
    expect(localStorage.length).toBeGreaterThan(0);
  });
});

describe("data actions on a database account", () => {
  it("keeps server data out of localStorage", async () => {
    useAccount(true);
    next = { ok: true, data: { ...project, status: "review", version: 2 } };
    await updateProject(project.id, { status: "review" });
    expect(localStorage.length).toBe(0);
  });
  it("shows the change at once and keeps the server's version", async () => {
    useAccount(true);
    next = { ok: true, data: { ...project, stage: "Launch", version: 2 } };
    const pending = updateProject(project.id, { stage: "Launch" });
    expect(projectsStore.get()[0]?.stage).toBe("Launch"); // optimistic
    expect(await pending).toBe(true);
    expect(projectsStore.get()[0]?.version).toBe(2);
    expect(calls).toEqual(["updateProject"]);
  });
  it("rolls back and explains when the server refuses", async () => {
    useAccount(true);
    next = { ok: false, error: "forbidden", message: "You don't have permission to change this." };
    expect(await deleteProject(project.id)).toBe(false);
    expect(projectsStore.get().map((p) => p.id)).toEqual([project.id]);
    expect(toasts).toEqual(["You don't have permission to change this."]);
  });
  it("shows the latest version after an edit conflict", async () => {
    useAccount(true);
    next = { ok: false, error: "conflict", message: "Someone else changed this.", latest: { ...project, name: "Renamed elsewhere", version: 5 } };
    expect(await updateProject(project.id, { name: "My name" }, true)).toBe(false);
    expect(projectsStore.get()[0]?.name).toBe("Renamed elsewhere");
  });
  it("saves the selected stage and its task data together using the editor's version", async () => {
    useAccount(true);
    const patch = { stage: "Design", stageDetails: { Design: { status: "review" as const, progress: 0, tasks: [{ id: "task-1", name: "Review design", done: true }] } } };
    next = { ok: true, data: { ...project, ...patch, version: 2 } };
    expect(await updateProject(project.id, patch, 1)).toBe(true);
    expect(projectSaveArgs).toEqual([project.id, patch, 1]);
    expect(projectsStore.get()[0]).toMatchObject({ ...patch, status: project.status, version: 2 });
  });
  it("keeps member project lists in step with the team", async () => {
    useAccount(true);
    const joining = seedMembers.find((m) => m.role !== "owner" && !m.projects.includes(project.id))!;
    const leaving = seedMembers.find((m) => m.projects.includes(project.id))!;
    next = { ok: true, data: { ...project, team: [joining.id], lead: joining.id, version: 2 } };
    await setProjectTeam(project.id, [joining.id], joining.id);
    expect(membersStore.get().find((m) => m.id === joining.id)?.projects).toContain(project.id);
    expect(membersStore.get().find((m) => m.id === leaving.id)?.projects).not.toContain(project.id);
  });
  it("toggles a requirement", async () => {
    useAccount(true);
    const r = project.requirements[0]!;
    next = { ok: false, error: "failed", message: "Couldn't save." };
    await toggleRequirement(project.id, r.id);
    expect(projectsStore.get()[0]?.requirements[0]?.done).toBe(r.done); // rolled back
  });
});
