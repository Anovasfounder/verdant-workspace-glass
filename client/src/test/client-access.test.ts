import { describe, expect, it } from "bun:test";
import { phaseLabel, phaseProgress } from "@/data/clientProjects";
import { draftProblems, draftToStages, newProjectStages, savedStageDetails, stageDetailsFor, stageDraft, stageListOk, stageNames, stagesForType } from "@/data/project-stages";
import { deviceSession, stageSteps, toClientWorkspace, type ClientView } from "@/lib/client-view";
import { deviceLabel, placeFrom } from "@/lib/device-label";
import { newSecret, pairCode, sha256, TOKEN_RE } from "@/server/client-access";

const view: ClientView = {
  studio: "Arjun Studio",
  permissions: ["projects", "payments"],
  client: { id: "c-1", name: "Asha Rao", company: "Asha Foods", email: "asha@ashafoods.in" },
  projects: [{
    id: "p-1", name: "Online store", type: "E-commerce", status: "active", stage: "Frontend", progress: 55,
    startDate: "2026-11-02", dueDate: "2027-01-12", createdAt: "2026-11-01T10:00:00Z", deliverables: ["Store"],
    revisions: 3, revisionsUsed: 1, lead: "Priya Nair", requirements: [{ text: "UPI checkout", done: true }, { text: "Order emails", done: false }],
    quote: { items: [{ id: "q", label: "Build", qty: 1, rate: 100000 }], gst: true, discount: 0 },
    milestones: [{ id: "m1", label: "Advance", share: 50, due: "", status: "paid" }, { id: "m2", label: "Launch", share: 50, due: "12 Jan", status: "due" }],
    paymentTerms: "Net 7",
  }],
};

describe("client portal from a shared link", () => {
  it("only exposes the conversation to clients with message permission",()=>{
    expect(toClientWorkspace({...view,permissions:[]}).clientMessages.with).toBeNull();
    expect(toClientWorkspace({...view,permissions:["messages"]}).clientMessages.with?.studio).toBe(view.studio);
  });

  it("shows the client's live project", () => {
    const w = toClientWorkspace(view);
    expect(w.client.user).toEqual({ name: "Asha Rao", company: "Asha Foods", freelancer: "Arjun Studio", email: "asha@ashafoods.in", logo: null });
    expect(w.client.project).toEqual({ name: "Online store", progress: 55, start: "2 Nov", due: "12 Jan", revisionsUsed: 1, revisionsIncluded: 3 });
    expect(w.clientProjects.project?.lead).toBe("Priya Nair");
  });
  it("turns stages into steps, with the must-haves on the current one", () => {
    const w = toClientWorkspace(view);
    expect(w.client.milestones.filter((s) => s.done).map((s) => s.name)).toEqual(["Discovery", "Design"]);
    const current = w.clientProjects.phases.find((p) => p.status === "current")!;
    expect(current.name).toBe("Frontend");
    expect(current.tasks.map((t) => t.name)).toEqual(["UPI checkout", "Order emails"]);
    expect(stageSteps("Launch", "completed").every((s) => s.done)).toBe(true);
    expect(stageSteps("Copywriting", "active").at(-1)).toMatchObject({ name: "Copywriting", current: true });
  });
  it("adds the payment plan only when money is shared", () => {
    const w = toClientWorkspace(view);
    expect(w.clientPayments.plan.map((i) => i.amount)).toEqual([59000, 59000]);
    expect(w.client.amountDue).toEqual({ amount: 59000, invoice: "Launch", due: "12 Jan", paid: 59000 });
    const noMoney = toClientWorkspace({ ...view, projects: [{ ...view.projects[0]!, quote: null, milestones: null }] });
    expect(noMoney.clientPayments.plan).toEqual([]);
    expect(noMoney.client.amountDue).toBeNull();
    expect(noMoney.clientPayments.project).toBeNull();
  });
  it("shows each saved stage's own status and tasks in the client portal", () => {
    const project = view.projects[0]!;
    const w = toClientWorkspace({ ...view, projects: [{
      ...project,
      stageDetails: {
        Discovery: { status: "completed", progress: 100, tasks: [] },
        Design: { status: "on-hold", progress: 10, tasks: [{ id: "design", name: "Review wireframes", done: false, progress: 50 }] },
        Frontend: { status: "review", progress: 0, tasks: [{ id: "build", name: "Build checkout", done: true }, { id: "qa", name: "Test mobile checkout", done: false, progress: 50 }] },
        Backend: { status: "active", progress: 35, tasks: [] },
      },
    }] });
    const [design, frontend, backend] = ["Design", "Frontend", "Backend"].map((name) => w.clientProjects.phases.find((phase) => phase.name === name)!);
    expect(design!.tasks.map((task) => task.name)).toEqual(["Review wireframes"]);
    expect(frontend!.tasks.map((task) => task.name)).toEqual(["Build checkout", "Test mobile checkout"]);
    expect(frontend!.current).toBe(true);
    expect(phaseLabel(frontend!)).toBe("In review");
    expect(phaseLabel(design!)).toBe("On hold");
    expect(phaseProgress(frontend!)).toBe(75);
    expect(phaseProgress(backend!)).toBe(35);
    expect(w.client.milestones.find((step) => step.name === "Design")?.done).toBe(false);
    // Started stages away from the current one still read as in progress, not "Up next".
    expect(design!.status).toBe("current");
    expect(backend!.status).toBe("current");
    expect(phaseLabel(backend!)).toBe("In progress");
    const content = w.clientProjects.phases.find((phase) => phase.name === "Content")!;
    expect([content.status, phaseLabel(content)]).toEqual(["next", "Up next"]);
    expect(w.client.project?.progress).toBe(37);
    expect(w.clientProjects.requirements?.map((task) => task.name)).toEqual(["UPI checkout", "Order emails"]);
  });
  it("counts a stage with every task finished as done", () => {
    const project = view.projects[0]!;
    const w = toClientWorkspace({ ...view, projects: [{
      ...project,
      stageDetails: { Design: { status: "active", progress: 0, tasks: [{ id: "a", name: "Wireframes", done: true }] } },
    }] });
    const design = w.clientProjects.phases.find((phase) => phase.name === "Design")!;
    expect([design.status, phaseLabel(design), phaseProgress(design)]).toEqual(["done", "Completed", 100]);
  });
  it("trusts each saved stage's status over the project's overall status", () => {
    const project = view.projects[0]!;
    const w = toClientWorkspace({ ...view, projects: [{
      ...project, status: "completed",
      stageDetails: { Discovery: { status: "completed", progress: 100, tasks: [] }, Frontend: { status: "active", progress: 40, tasks: [] } },
    }] });
    const done = w.clientProjects.phases.filter((phase) => phase.status === "done").map((phase) => phase.name);
    expect(done).toEqual(["Discovery"]);
    expect(w.clientProjects.phases.find((phase) => phase.name === "Frontend")!.status).toBe("current");
  });
  it("keeps a legacy project's values when its stages are first saved, and keeps skipped stages open", () => {
    const project = view.projects[0]!;
    const switched = { ...project, stage: "Launch", stageDetails: savedStageDetails(project) };
    expect(stageNames(switched)).toEqual(["Discovery", "Design", "Frontend", "Backend", "Content", "Testing", "Launch"]);
    expect(stageDetailsFor(switched, "Discovery")).toMatchObject({ status: "completed", position: 0 });
    expect(stageDetailsFor(switched, "Frontend")).toMatchObject({ status: "active", progress: 55 });
    expect(stageDetailsFor(switched, "Testing")).toMatchObject({ status: "planning", progress: 0 });
  });
  it("saves the studio's own stage names and order", () => {
    const project = view.projects[0]!;
    const draft = stageDraft(project);
    // Rename Frontend (the current stage), drop Content, and move Launch to the front.
    const rows = draft.rows.filter((r) => r.name !== "Content").map((r) => (r.name === "Frontend" ? { ...r, name: "Storefront" } : r));
    const reordered = { rows: [rows.at(-1)!, ...rows.slice(0, -1)], current: draft.current };
    const saved = { ...project, ...draftToStages(reordered) };
    expect(saved.stage).toBe("Storefront");
    expect(stageNames(saved)).toEqual(["Launch", "Discovery", "Design", "Storefront", "Backend", "Testing"]);
    expect(stageDetailsFor(saved, "Storefront")).toMatchObject({ status: "active", progress: 55 });
    const w = toClientWorkspace({ ...view, projects: [saved] });
    expect(w.clientProjects.phases.map((p) => p.name)).toEqual(["Launch", "Discovery", "Design", "Storefront", "Backend", "Testing"]);
  });
  it("flags blank, repeated and missing stage names", () => {
    expect(stageListOk(["Design", "Build"])).toBe(true);
    expect(stageListOk([])).toBe(false);
    expect(stageListOk(["Design", " design "])).toBe(false);
    expect(stageListOk(["Design", "  "])).toBe(false);
    const draft = stageDraft({ ...view.projects[0]!, stageDetails: newProjectStages(["Kickoff", "Work"], "active"), stage: "Kickoff" });
    expect(draftProblems(draft)).toEqual([]);
    expect(draftProblems({ ...draft, rows: [] })).toContain("Add at least one stage");
  });
  it("starts a new project on its first stage", () => {
    const stages = newProjectStages(stagesForType("Branding"), "active");
    expect(Object.keys(stages)).toEqual(["Discovery", "Moodboard", "Concepts", "Refinement", "Handover"]);
    expect(stages["Discovery"]).toMatchObject({ status: "active", position: 0 });
    expect(stages["Handover"]).toMatchObject({ status: "planning", position: 4 });
  });
  it("shows an empty portal when nothing is shared yet", () => {
    const w = toClientWorkspace({ ...view, projects: [] });
    expect(w.client.project).toBeNull();
    expect(w.clientProjects.phases).toEqual([]);
  });
  it("runs as a client session with no account behind it", () => {
    expect(deviceSession(view)).toMatchObject({ kind: "client", clientId: "c-1", userId: null, accountId: "portal-c-1" });
  });
});

describe("link and device secrets", () => {
  it("makes 256-bit url-safe secrets", () => {
    const a = newSecret(), b = newSecret();
    expect(TOKEN_RE.test(a)).toBe(true);
    expect(a).not.toBe(b);
  });
  it("stores only a hash", async () => {
    expect(await sha256("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
  it("makes four-digit codes", () => {
    for (let i = 0; i < 50; i++) expect(pairCode()).toMatch(/^\d{4}$/);
  });
});

describe("approval prompt details", () => {
  it("names the browser and device", () => {
    expect(deviceLabel("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36")).toBe("Chrome on Android");
    expect(deviceLabel("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1")).toBe("Safari on iPhone");
    expect(deviceLabel("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36 Edg/131.0")).toBe("Edge on Windows");
    expect(deviceLabel("")).toBe("A browser");
  });
  it("reads the place from Vercel's headers", () => {
    expect(placeFrom("New%20Delhi", "IN")).toBe("New Delhi, IN");
    expect(placeFrom(null, null)).toBe("");
    expect(placeFrom("%E0%A4", "IN")).toBe("IN");
  });
});

describe("client portal branding and meetings", () => {
  it("shows the studio's brand name and logo when set", () => {
    const logo = "data:image/png;base64,AAAA";
    const w = toClientWorkspace({ ...view, brand: { name: "Arjun Design Co", logo } });
    expect(w.client.user.freelancer).toBe("Arjun Design Co");
    expect(w.client.user.logo).toBe(logo);
    expect(w.clientPayments.project?.freelancer).toBe("Arjun Design Co");
  });
  it("falls back to the studio name without a brand", () => {
    expect(toClientWorkspace({ ...view, brand: null }).client.user.freelancer).toBe(view.studio);
  });
  it("passes meetings through and names the next call", () => {
    const now = new Date("2026-12-12T09:00:00Z");
    const meetings = [
      { id: "a", title: "Old", start: "2026-12-01T09:00:00Z", minutes: 30, mode: "call" as const, status: "done" as const },
      { id: "b", title: "Review", start: "2026-12-14T09:00:00Z", minutes: 30, mode: "meet" as const, status: "scheduled" as const, link: "https://meet.google.com/x" },
    ];
    const w = toClientWorkspace({ ...view, meetings }, now);
    expect(w.client.meetings).toHaveLength(2);
    expect(w.clientProjects.project?.nextCall).not.toBe("");
    expect(toClientWorkspace({ ...view, meetings: [meetings[0]!] }, now).clientProjects.project?.nextCall).toBe("");
  });
});
