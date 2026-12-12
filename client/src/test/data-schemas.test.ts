import { describe, expect, it } from "bun:test";
import { clientCreate, clientPatch, memberCreate, projectCreate, projectPatch, projectTeam } from "@/server/schemas";

const project = {
  id: "p-1f0c2a7e", clientId: "c-asha", name: "Online store", type: "E-commerce", status: "planning", priority: "high",
  startDate: "2026-12-01", dueDate: "2027-01-15", brief: "UPI checkout", deliverables: ["Store design"],
  requirements: [{ id: "r-1", text: "Razorpay checkout" }], links: [{ label: "Figma", url: "https://figma.com/file/x" }], tags: ["Retainer"],
  commitments: { revisions: 3, revisionsUsed: 0, extraRevisionRate: 2500, responseHours: 24, supportDays: 14, channel: "WhatsApp + email", meetings: "Weekly call" },
  quote: { items: [{ id: "q-1", label: "Design", qty: 1, rate: 25000 }], gst: true, discount: 0 },
  milestones: [{ id: "ms-1", label: "Advance", share: 50, due: "", status: "due" }, { id: "ms-2", label: "Launch", share: 50, due: "15 Jan", status: "upcoming" }],
  paymentTerms: "Net 7", files: [{ id: "f-1", name: "Proposal.pdf", kind: "proposal", size: "120 KB" }], team: ["m-1"], lead: "m-1",
};

describe("project input validation", () => {
  it("accepts a complete project from the wizard", () => {
    expect(projectCreate.safeParse(project).success).toBe(true);
  });
  it("rejects unknown fields, so a request can't set workspace_id or version", () => {
    expect(projectCreate.safeParse({ ...project, workspaceId: "00000000-0000-0000-0000-000000000000" }).success).toBe(false);
    expect(projectPatch.safeParse({ version: 9 }).success).toBe(false);
  });
  it("rejects ids that aren't plain tokens", () => {
    expect(projectCreate.safeParse({ ...project, id: "p1'; drop table projects;--" }).success).toBe(false);
    expect(projectCreate.safeParse({ ...project, clientId: "" }).success).toBe(false);
  });
  it("rejects script links", () => {
    expect(projectCreate.safeParse({ ...project, links: [{ label: "x", url: "javascript:alert(1)" }] }).success).toBe(false);
  });
  it("needs milestones to add up to 100% and the lead to be on the team", () => {
    expect(projectCreate.safeParse({ ...project, milestones: [{ ...project.milestones[0], share: 40 }] }).success).toBe(false);
    expect(projectCreate.safeParse({ ...project, lead: "m-2" }).success).toBe(false);
  });
  it("rejects a due date before the start", () => {
    expect(projectCreate.safeParse({ ...project, startDate: "2027-02-01" }).success).toBe(false);
  });
  it("caps list sizes", () => {
    expect(projectCreate.safeParse({ ...project, tags: Array.from({ length: 21 }, (_, i) => `t${i}`) }).success).toBe(false);
  });
  it("allows partial edits but not empty ones", () => {
    expect(projectPatch.safeParse({ progress: 40 }).success).toBe(true);
    expect(projectPatch.safeParse({ progress: 140 }).success).toBe(false);
    expect(projectPatch.safeParse({}).success).toBe(false);
    expect(projectPatch.safeParse({ startDate: null }).success).toBe(true);
  });
  it("validates per-stage task names, statuses, progress and stable IDs", () => {
    const task = { id: "task-1", name: "  Review homepage  ", done: false, progress: 40 };
    const stage = { status: "review", progress: 25, tasks: [task] };
    expect(projectPatch.parse({ stageDetails: { Design: stage } }).stageDetails?.["Design"]?.tasks[0]?.name).toBe("Review homepage");
    expect(projectPatch.safeParse({ stageDetails: { Design: { ...stage, status: "next" } } }).success).toBe(false);
    expect(projectPatch.safeParse({ stageDetails: { Design: { ...stage, tasks: [task, task] } } }).success).toBe(false);
    expect(projectPatch.safeParse({ stageDetails: { Design: { ...stage, tasks: [{ ...task, progress: 101 }] } } }).success).toBe(false);
  });
  it("accepts the studio's own stages, in order, and rejects repeats", () => {
    expect(projectPatch.safeParse({ stageDetails: { Kickoff: { status: "active", progress: 0, tasks: [], position: 0 } } }).success).toBe(true);
    expect(projectPatch.safeParse({ stageDetails: { Kickoff: { status: "active", progress: 0, tasks: [], position: 40 } } }).success).toBe(false);
    expect(projectPatch.safeParse({ stageDetails: { Design: { status: "active", progress: 0, tasks: [] }, design: { status: "planning", progress: 0, tasks: [] } } }).success).toBe(false);
    expect(projectCreate.safeParse({ ...project, stages: ["Kickoff", "Build", "Launch"] }).success).toBe(true);
    expect(projectCreate.safeParse({ ...project, stages: [] }).success).toBe(false);
    expect(projectCreate.safeParse({ ...project, stages: ["Build", "build"] }).success).toBe(false);
  });
  it("checks team assignments", () => {
    expect(projectTeam.safeParse({ team: ["m-1"], lead: "m-1" }).success).toBe(true);
    expect(projectTeam.safeParse({ team: [], lead: "m-1" }).success).toBe(false);
  });
});

describe("client and member validation", () => {
  const client = { id: "c-1", name: "Asha Rao", company: "Asha Foods", email: "asha@ashafoods.in", phone: "", city: "Pune", status: "active", tint: "mint", since: "Dec 2026", billed: 0, outstanding: 0, contacts: [], tags: [], notes: "", chat: [] };
  it("accepts a client and rejects extra fields", () => {
    expect(clientCreate.safeParse(client).success).toBe(true);
    expect(clientCreate.safeParse({ ...client, project: { name: "x" } }).success).toBe(false);
    expect(clientPatch.safeParse({ email: "not an email" }).success).toBe(false);
  });
  it("never lets a teammate be created as owner", () => {
    const m = { id: "m-1", name: "Priya", email: "priya@studio.in", role: "designer", title: "Designer", sections: ["home", "projects"], status: "invited", tint: "rose", projects: [] };
    expect(memberCreate.safeParse(m).success).toBe(true);
    expect(memberCreate.safeParse({ ...m, role: "owner" }).success).toBe(false);
    expect(memberCreate.safeParse({ ...m, userId: "00000000-0000-0000-0000-000000000000" }).success).toBe(false);
  });
});
