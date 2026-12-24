import { describe, expect, test } from "bun:test";
import { createDoc, emptyPipeline, totalOf, type Pipeline } from "@/data/pipeline";
import { projectDocs, starterDocs } from "@/data/project-docs";
import { newProjectStages, projectProgress } from "@/data/project-stages";
import type { ProjectFull } from "@/data/projects";

const now = "2026-12-24T10:00:00.000Z";
const project = {
  id: "p1", name: "Landing page revamp", clientId: "c1", client: "Updraft", type: "Website", status: "planning", stage: "Discovery", progress: 0, priority: "medium",
  stageDetails: newProjectStages(["Discovery", "Design", "Build", "Launch"], "planning"),
  start: "24 Dec", due: "24 Jan", dueDate: "2027-01-24", brief: "A faster landing page.", deliverables: ["Landing page", "Mobile layout"], requirements: [], links: [], tags: [],
  commitments: { revisions: 2, revisionsUsed: 0, extraRevisionRate: 2500, responseHours: 24, supportDays: 14, channel: "WhatsApp", meetings: "Weekly call" },
  quote: { items: [{ id: "i", label: "Design and build", qty: 1, rate: 65000 }], gst: false, discount: 0 },
  milestones: [{ id: "a", label: "Advance", share: 50, due: "", status: "upcoming" }, { id: "b", label: "On delivery", share: 50, due: "", status: "upcoming" }],
  paymentTerms: "Net 7", files: [], team: [], lead: null, createdAt: "24 Dec",
} as unknown as ProjectFull;

describe("a new project's documents", () => {
  test("drafts a proposal, a contract and the first payment's invoice, all filed under the project", () => {
    const drafts = starterDocs(project, "Prateek", now);
    expect(drafts.map((d) => d.kind)).toEqual(["proposal", "contract", "invoice"]);
    let p: Pipeline = emptyPipeline;
    for (const d of drafts) [p] = createDoc(p, d, now, "lee");
    const docs = projectDocs(p.docs, project);
    expect(docs).toHaveLength(3);
    expect(docs.every((d) => d.stage === "draft" && d.projectId === "p1")).toBe(true);
    const invoice = docs.find((d) => d.kind === "invoice")!;
    expect(invoice).toMatchObject({ milestoneId: "a" });
    expect(totalOf(invoice)).toBe(32500);
    expect(totalOf(docs.find((d) => d.kind === "proposal")!)).toBe(65000);
  });
  test("nothing to price means no proposal or contract", () => {
    expect(starterDocs({ ...project, quote: { ...project.quote, items: [] } }, "Prateek", now)).toEqual([]);
  });
});

describe("overall progress", () => {
  test("untouched stages before the current one count as done", () => {
    expect(projectProgress({ ...project, stage: "Build" })).toBe(50);
    expect(projectProgress(project)).toBe(0);
  });
});
