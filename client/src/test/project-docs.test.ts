import { describe, expect, test } from "bun:test";
import { createDoc, emptyPipeline, totalOf, voidDoc, type Pipeline } from "@/data/pipeline";
import { missingStarterPapers, paymentInvoices, projectDocs, starterDocs } from "@/data/project-docs";
import { forgetSetup, noteSetup, setupNotes } from "@/lib/project-setup";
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
  test("drafts a proposal, a contract and an invoice per payment, all filed under the project", () => {
    const drafts = starterDocs(project, "Prateek", now);
    expect(drafts.map((d) => d.kind)).toEqual(["proposal", "contract", "invoice", "invoice"]);
    let p: Pipeline = emptyPipeline;
    for (const d of drafts) [p] = createDoc(p, d, now, "lee");
    const docs = projectDocs(p.docs, project);
    expect(docs).toHaveLength(4);
    expect(docs.every((d) => d.stage === "draft" && d.projectId === "p1")).toBe(true);
    const invoices = docs.filter((d) => d.kind === "invoice");
    expect(invoices.map((d) => [d.milestoneId, totalOf(d)]).sort()).toEqual([["a", 32500], ["b", 32500]]);
    expect(totalOf(docs.find((d) => d.kind === "proposal")!)).toBe(65000);
  });
  test("nothing to price means no proposal or contract", () => {
    expect(starterDocs({ ...project, quote: { ...project.quote, items: [] } }, "Prateek", now)).toEqual([]);
  });

  test("a setup whose drafts never saved gets only the papers still missing, and nothing cancelled comes back", () => {
    expect(missingStarterPapers(project, [], "Prateek", now).map((d) => d.kind)).toEqual(["proposal", "contract"]);
    const [p, proposal] = createDoc(emptyPipeline, starterDocs(project, "Prateek", now)[0]!, now, "lee");
    expect(missingStarterPapers(project, p.docs, "Prateek", now).map((d) => d.kind)).toEqual(["contract"]);
    const [withContract, contract] = createDoc(p, starterDocs(project, "Prateek", now)[1]!, now, "lee");
    expect(missingStarterPapers(project, withContract.docs, "Prateek", now)).toEqual([]);
    expect(missingStarterPapers(project, voidDoc(withContract, contract.id, now).docs, "Prateek", now)).toEqual([]);
    expect(proposal.projectId).toBe("p1");
    // Another project's papers don't count.
    expect(missingStarterPapers({ ...project, id: "p2" }, withContract.docs, "Prateek", now)).toHaveLength(2);
  });
  test("setup notes stay with the account and browser that made the project, for a week", () => {
    const t = 1_800_000_000_000;
    noteSetup({ project: "p1", account: "acc-a" }, t);
    noteSetup({ project: "p2", account: "acc-b", from: "doc-1" }, t);
    noteSetup({ project: "p1", account: "acc-a" }, t + 1);
    expect(setupNotes("acc-a", t + 2)).toEqual([{ project: "p1", account: "acc-a", at: t + 1 }]);
    expect(setupNotes("acc-b", t + 2)).toEqual([{ project: "p2", account: "acc-b", from: "doc-1", at: t }]);
    forgetSetup("p1");
    expect(setupNotes("acc-a", t + 2)).toEqual([]);
    expect(setupNotes("acc-b", t + 8 * 24 * 60 * 60 * 1000)).toEqual([]);
  });
});

describe("invoices from the payment split, for existing projects too", () => {
  const three = { ...project, milestones: [
    { id: "a", label: "Advance", share: 30, due: "", status: "paid" },
    { id: "b", label: "Design sign-off", share: 40, due: "", status: "upcoming" },
    { id: "c", label: "On delivery", share: 30, due: "", status: "upcoming" },
  ] } as ProjectFull;
  test("one draft per unpaid payment, sized by its share", () => {
    const { drafts } = paymentInvoices(three, [], "Prateek", now);
    expect(drafts.map((d) => [d.milestoneId, d.lines[0]!.amount])).toEqual([["b", 26000], ["c", 19500]]);
    expect(drafts[0]!.due).toBeDefined();
    expect(drafts[1]!.due).toBeUndefined();
  });
  test("running again makes nothing new, and a cancelled invoice isn't made again", () => {
    let p: Pipeline = emptyPipeline;
    for (const d of paymentInvoices(three, [], "Prateek", now).drafts) [p] = createDoc(p, d, now, "lee");
    p = voidDoc(p, p.docs[0]!.id, now);
    expect(paymentInvoices(three, p.docs, "Prateek", now).drafts).toEqual([]);
  });
  test("an older invoice for the same work and amount is tied to its payment instead", () => {
    const [p, old] = createDoc(emptyPipeline, { kind: "invoice", clientId: "c1", client: "Updraft", contact: "Prateek", title: "Advance · Landing page revamp", lines: [{ label: "Advance", amount: 32500 }] }, now);
    const r = paymentInvoices(project, p.docs, "Prateek", now);
    expect(r.links).toEqual([{ id: old.id, milestoneId: "a" }]);
    expect(r.drafts.map((d) => d.milestoneId)).toEqual(["b"]);
  });
});

describe("overall progress", () => {
  test("untouched stages before the current one count as done", () => {
    expect(projectProgress({ ...project, stage: "Build" })).toBe(50);
    expect(projectProgress(project)).toBe(0);
  });
});
