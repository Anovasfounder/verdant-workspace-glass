import { describe, expect, test } from "bun:test";
import { createDoc, docLabel, duplicateDoc, editDoc, emptyPipeline, sendDoc, totals } from "@/data/pipeline";
import { docTools, invoiceFor, invoiceLines, milestoneItems, openPayments, paymentDraft, projectLines, retainerParts, seedDraft, suggestedPayment, toolById, type Party } from "@/data/tools";
import type { ProjectFull } from "@/data/projects";
import type { Lead } from "@/data/leads";
import { writes } from "@/server/records";

const now = "2026-12-01T10:00:00.000Z";
const project: ProjectFull = {
  id: "p1", name: "Online store", clientId: "c1", client: "Asha Foods", type: "E-commerce", status: "active", stage: "Build", progress: 40, priority: "high",
  start: "1 Dec", due: "31 Jan", brief: "A store for packaged snacks with UPI checkout.", deliverables: ["Home and product pages", "Cart and UPI checkout"],
  requirements: [{ id: "r1", text: "Product photos", done: false }], links: [{ label: "Staging", url: "https://staging.example.com" }], tags: [],
  commitments: { revisions: 3, revisionsUsed: 0, extraRevisionRate: 2500, responseHours: 24, supportDays: 30, channel: "WhatsApp", meetings: "Weekly" },
  quote: { items: [{ id: "i1", label: "Design", qty: 1, rate: 40000 }, { id: "i2", label: "Product page", qty: 4, rate: 5000 }], gst: true, discount: 6000 },
  milestones: [{ id: "m1", label: "Advance", share: 50, due: "1 Dec", status: "paid" }, { id: "m2", label: "Design sign-off", share: 30, due: "20 Dec", status: "due" }, { id: "m3", label: "Launch", share: 20, due: "31 Jan", status: "upcoming" }],
  paymentTerms: "Net 7", files: [], team: [], lead: null, createdAt: now,
};
const party: Party = { company: "Asha Foods", contact: "Asha Rao", clientId: "c1", email: "asha@ashafoods.in", gstin: "29ABCDE1234F1Z5" };
const tool = (id: string) => toolById(id)!;

describe("starting content comes from the project", () => {
  test("quote lines keep quantity and spread the discount", () => {
    const lines = projectLines(project);
    expect(lines.map((l) => l.label)).toEqual(["Design", "Product page × 4"]);
    expect(lines.reduce((s, l) => s + l.amount, 0)).toBe(54000);
  });
  test("invoice bills only the milestone that is due", () => {
    expect(invoiceLines(project)).toEqual([{ label: "Design sign-off (30% of Online store)", amount: 16200 }]);
  });
  test("milestones show their share of the quote", () => {
    expect(milestoneItems(project)[0]).toBe("Advance · 50% · ₹27,000 · due 1 Dec");
  });
  test("proposal uses brief, deliverables and the revisions promised", () => {
    const d = seedDraft(tool("proposal"), { party, project, lead: null, studio: "Arjun Studio" });
    expect(d.intro).toBe(project.brief);
    expect(d.sections.find((s) => s.heading === "What you get")?.items).toEqual(project.deliverables);
    expect(d.terms).toContain("Includes 3 rounds of revisions per phase.");
    expect(d.sign).toBe(true);
    expect(d.dueDays).toBe(14);
  });
  test("handover lists links and support days", () => {
    const d = seedDraft(tool("handover"), { party, project, lead: null, studio: "" });
    expect(d.sections.find((s) => s.heading === "Where it lives")?.items).toEqual(["Staging: https://staging.example.com"]);
    expect(d.sections.find((s) => s.heading === "Support")?.items[0]).toBe("30 days of support from sign-off");
    expect(d.lines).toEqual([]);
  });
  test("a lead with a value is priced into phases", () => {
    const lead: Lead = { id: "l1", name: "Ravi", company: "Menon Realty", need: "Website", value: 50000, source: "LinkedIn", quality: "hot", stage: "contacted", next: "", added: "" };
    const d = seedDraft(tool("quote"), { party: { company: "Menon Realty", contact: "Ravi", leadId: "l1" }, project: null, lead, studio: "" });
    expect(d.lines.reduce((s, l) => s + l.amount, 0)).toBe(50000);
  });
  test("retainer lines follow the plan", () => {
    const parts = retainerParts({ hours: 10, fee: 30000, rate: 3500, rollover: true });
    expect(parts.lines).toEqual([{ label: "Monthly retainer · 10 hours", amount: 30000 }]);
    expect(parts.sections[1]!.items).toContain("Unused hours roll over to the next month, once");
  });
  test("every document tool seeds without a client or project", () => {
    for (const t of docTools.filter((x) => x.flow === "doc")) expect(seedDraft(t, { party: null, project: null, lead: null, studio: "" }).terms).toBeArray();
  });
});

describe("documents keep what the tool wrote", () => {
  test("sections, layout, bill-to and the tool's name are saved; blanks are dropped", () => {
    const [p, d] = createDoc(emptyPipeline, {
      kind: "contract", tool: "sow", title: "Scope", client: "Asha Foods", contact: "Asha Rao", lines: [{ label: "Build", amount: 1000 }],
      intro: "  Hello  ", template: "bold", billTo: { gstin: "29ABC", address: " " },
      sections: [{ heading: "Deliverables", items: ["Pages", " "] }, { heading: "Empty", items: [""] }],
    }, now);
    expect(d.sections).toEqual([{ heading: "Deliverables", items: ["Pages"] }]);
    expect(d.intro).toBe("Hello");
    expect(d.billTo).toEqual({ gstin: "29ABC" });
    expect(docLabel(d)).toBe("Scope of work");
    expect(docLabel({ kind: "invoice", tool: "invoice" })).toBe("Invoice");
    const edited = editDoc(p, d.id, { template: "classic" });
    const [, copy] = duplicateDoc(edited, d.id, now);
    expect(copy?.template).toBe("classic");
    expect(copy?.tool).toBe("sow");
    expect(totals(d).total).toBe(1180);
  });
  test("the server accepts the new fields and keeps them", () => {
    const [, d] = createDoc(emptyPipeline, { kind: "contract", tool: "brief", title: "Kickoff", client: "A", contact: "B", lines: [], template: "classic", sections: [{ heading: "Need", items: ["Logo"] }], billTo: { email: "a@b.co" } }, now);
    const out = writes.parse([{ bucket: "docs", id: d.id, previous: null, revision: crypto.randomUUID(), payload: JSON.parse(JSON.stringify(d)) }]);
    expect(out[0]!.payload).toMatchObject({ tool: "brief", template: "classic", sections: [{ heading: "Need", items: ["Logo"] }], billTo: { email: "a@b.co" } });
  });
  test("autosave edits keep a draft in step, but never move it to another client's portal", () => {
    const [p, d] = createDoc(emptyPipeline, { kind: "invoice", tool: "invoice", title: "A", client: "Asha Foods", contact: "Asha", clientId: "c1", lines: [{ label: "x", amount: 1 }], billTo: { gstin: "29A" } }, now);
    const moved = editDoc(p, d.id, { clientId: "c2", client: "Other" });
    expect(moved.docs[0]!.client).toBe("Asha Foods");
    const next = editDoc(p, d.id, { title: "B", intro: "", billTo: {}, sections: [], payTo: ["m1"] }).docs[0]!;
    expect(next.title).toBe("B");
    expect(next.payTo).toEqual(["m1"]);
    expect("intro" in next || "billTo" in next || "sections" in next).toBe(false);
  });
});

test("invoice generator never rebills a project when no milestone is due", () => {
  for (const status of ["paid", "upcoming"] as const) {
    const scheduled = { ...project, milestones: project.milestones.map((m) => ({ ...m, status })) };
    expect(invoiceLines(scheduled)).toEqual([]);
    expect(seedDraft(tool("invoice"), { party, project: scheduled, lead: null, studio: "Studio" }).lines).toEqual([]);
  }
  expect(invoiceLines({ ...project, milestones: [] })).toEqual(projectLines(project));
});

describe("an invoice from Tools asks for a project payment", () => {
  const draft = { kind: "invoice" as const, tool: "invoice", title: "Design sign-off", client: "Asha Foods", contact: "Asha Rao", clientId: "c1", lines: [{ label: "Design sign-off", amount: 16200 }], projectId: "p1", milestoneId: "m2" };
  test("starts on the one that is due, with its amount", () => {
    expect(suggestedPayment(project, [])).toBe("m2");
    expect(seedDraft(tool("invoice"), { party, project, lead: null, studio: "", paymentId: "m2" })).toMatchObject({ title: "Design sign-off · Online store", lines: [{ amount: 16200 }] });
    expect(paymentDraft(project, "gone")).toBeNull();
  });
  test("never offers one that is paid or already sent; a draft only points to itself", () => {
    const [q, d] = createDoc(emptyPipeline, draft, now);
    expect(openPayments(project, q.docs)).toHaveLength(2);
    expect(invoiceFor(q.docs, "p1", "m2")?.id).toBe(d.id);
    const p = sendDoc(q, d.id, now);
    expect(openPayments(project, []).map((m) => m.id)).toEqual(["m2", "m3"]);
    expect(openPayments(project, p.docs).map((m) => m.id)).toEqual(["m3"]);
    expect(openPayments(project, p.docs, d.id).map((m) => m.id)).toEqual(["m2", "m3"]);
    expect(suggestedPayment(project, p.docs)).toBeNull();
    expect(seedDraft(tool("invoice"), { party, project, lead: null, studio: "", paymentId: null }).lines).toEqual([]);
  });
  test("switching a draft to extra work unties it from the payment", () => {
    const [p, d] = createDoc(emptyPipeline, draft, now);
    const after = editDoc(p, d.id, { projectId: "p1", milestoneId: "" }).docs[0]!;
    expect(after.projectId).toBe("p1");
    expect("milestoneId" in after).toBe(false);
  });
});
