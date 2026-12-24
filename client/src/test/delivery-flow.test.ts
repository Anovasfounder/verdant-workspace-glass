import { describe, expect, test } from "bun:test";
import { webAddress } from "@/components/portal/LinkText";
import { clientHappenings } from "@/data/client-activity";
import { clientFromLead } from "@/data/clients";
import { demoPipeline } from "@/data/demo/pipeline";
import { mergeStory, storyClient, storyFiles, storyPipeline, storyProject, withStory } from "@/data/demo/story";
import { createDoc, emptyPipeline, handoverFor, linkInvoice, needsProject, nextActions, type DocDraft, type PDoc, type Pipeline } from "@/data/pipeline";
import { newProjectStages, projectProgress, stageDraft, stagesForWork, withStatus } from "@/data/project-stages";
import { withoutOldVersions } from "@/lib/project-files";
import { milestoneBill, paymentReady, settleMilestone, type ProjectFull } from "@/data/projects";
import { writes } from "@/server/records";

/** The path from a signed deal to the handover note: each step has to lead to the next. */

const now = "2026-12-10T10:00:00.000Z";
const deal: DocDraft = { kind: "proposal", title: "Landing page", client: "Nomad Coffee", contact: "Rhea Kapoor", clientId: "c1", lines: [{ label: "Design", amount: 56000 }] };
const signed = (): [Pipeline, PDoc] => {
  const [p, d] = createDoc(emptyPipeline, deal, "2026-12-09T10:00:00.000Z");
  const done: PDoc = { ...d, stage: "signed", signedAt: "2026-12-09T12:00:00.000Z" };
  return [{ ...p, docs: [done] }, done];
};
const half: ProjectFull["milestones"] = [
  { id: "a", label: "Advance", share: 50, due: "", status: "paid" },
  { id: "b", label: "On launch", share: 50, due: "", status: "upcoming" },
];

describe("a signed deal asks for its project", () => {
  test("until one is set up", () => {
    const [p, d] = signed();
    expect(needsProject(p, d, [], now)).toBe(true);
    expect(nextActions(p, now, []).map((a) => a.run)).toContainEqual({ type: "startProject", proposalId: d.id });
    expect(needsProject(p, d, [{ clientId: "c1", name: "Landing page" }], now)).toBe(false);
    expect(needsProject(p, d, [{ clientId: "c1", name: "Renamed", startDate: "2026-12-09" }], now)).toBe(false);
  });
  test("not for an unsigned proposal, an old deal, or a contract still waiting", () => {
    const [p, d] = signed();
    expect(needsProject(p, { ...d, stage: "sent" }, [], now)).toBe(false);
    expect(needsProject(p, d, [], "2027-06-01T10:00:00.000Z")).toBe(false);
    const [q] = createDoc(p, { ...deal, kind: "contract", parentId: d.id }, now);
    expect(needsProject(q, d, [], now)).toBe(false);
  });
});

describe("stages", () => {
  test("come from what the work is called", () => {
    expect(stagesForWork("Landing page for cold brew", "Online stores")).toContain("Launch");
    expect(stagesForWork("Something else", "Our own service")).toEqual(["Kickoff", "Work", "Review", "Delivery"]);
  });
  test("finishing the current stage moves the project on; finishing another one doesn't", () => {
    const staged = { status: "active" as const, stage: "Discovery", progress: 0, stageDetails: newProjectStages(["Discovery", "Design", "Launch"], "active") };
    const draft = stageDraft(staged as unknown as ProjectFull);
    const next = withStatus(draft, "Discovery", "completed");
    expect(next.rows.find((r) => r.key === next.current)).toMatchObject({ name: "Design", status: "active" });
    expect(withStatus(draft, "Launch", "completed").current).toBe(draft.current);
  });
});

describe("project payments", () => {
  test("the last one is asked for near the end, not on day one", () => {
    expect(paymentReady({ milestones: half }, 0)).toBe(-1);
    expect(paymentReady({ milestones: half }, 83)).toBe(1);
    expect(paymentReady({ milestones: half.map((m) => ({ ...m, status: "paid" as const })) }, 100)).toBe(-1);
  });
  test("marked due or past its date, it is asked for whatever the progress", () => {
    expect(paymentReady({ milestones: [half[0]!, { ...half[1]!, status: "due" }] }, 0)).toBe(1);
  });
  test("paying one marks only that one", () => {
    const list = settleMilestone([{ ...half[0]!, status: "due" }, half[1]!], "a");
    expect(list.map((m) => m.status)).toEqual(["paid", "upcoming"]);
    expect(settleMilestone(half, "a")).toBe(half);
  });
  test("the request is the share before GST", () => {
    expect(milestoneBill({ milestones: half, quote: { items: [{ id: "i", label: "Design", qty: 1, rate: 56000 }], gst: true, discount: 0 } }, "b")).toBe(28000);
  });
  test("an invoice can be tied to a payment later", () => {
    const [p, d] = createDoc(emptyPipeline, { ...deal, kind: "invoice" }, now);
    expect(linkInvoice(p, d.id, "p1", "b").docs[0]).toMatchObject({ projectId: "p1", milestoneId: "b" });
  });
});

describe("handover note", () => {
  const project = { id: "p1", name: "Landing page", clientId: "c1" };
  test("belongs to its project, and passes the server's check", () => {
    const [p, d] = createDoc(emptyPipeline, { ...deal, kind: "contract", tool: "handover", projectId: "p1", lines: [] }, now);
    expect(handoverFor(p.docs, project)?.id).toBe(d.id);
    expect(handoverFor(p.docs, { ...project, id: "p2" })).toBeUndefined();
    expect(writes.safeParse([{ bucket: "docs", id: d.id, previous: null, revision: crypto.randomUUID(), payload: JSON.parse(JSON.stringify(d)) }]).success).toBe(true);
  });
  test("a project's papers are filed under it, receipts aren't, and none is taken for the handover", () => {
    const [p, d] = createDoc(emptyPipeline, { ...deal, projectId: "p1" }, now);
    expect(d.projectId).toBe("p1");
    expect(handoverFor(p.docs, project)).toBeUndefined();
    expect(createDoc(emptyPipeline, { ...deal, kind: "receipt", projectId: "p1" }, now)[1].projectId).toBeUndefined();
  });
});

test("a lead's contact details carry over to the client", () => {
  const c = clientFromLead({ name: "Rhea Kapoor", company: "—", email: "rhea@nomad.example", phone: "+91 90000 00000", need: "Landing page" }, "c1", "Dec 2026");
  expect(c).toMatchObject({ company: "Rhea Kapoor", email: "rhea@nomad.example", phone: "+91 90000 00000", portal: { enabled: true, email: "rhea@nomad.example" } });
});

test("links open only when they are web addresses", () => {
  expect(webAddress("figma.com/file/x")).toBe("https://figma.com/file/x");
  expect(webAddress("javascript:alert(1)")).toBeNull();
  expect(webAddress("the shared drive")).toBeNull();
});

test("a client's updates are what the studio did, newest first, never drafts", () => {
  const list = clientHappenings(storyPipeline.docs, []);
  expect(list.length).toBeGreaterThan(3);
  expect(list.map((x) => x.at)).toEqual([...list.map((x) => x.at)].sort((a, b) => Date.parse(b) - Date.parse(a)));
  expect(list.some((x) => /signed|opened/i.test(x.text))).toBe(false);
  expect(clientHappenings(storyPipeline.docs.map((d) => ({ ...d, stage: "draft" as const })), [])).toEqual([]);
});

describe("the finished story on /demo", () => {
  test("joins the samples once, without a number used twice", () => {
    const p = withStory(demoPipeline);
    expect(withStory(p)).toBe(p);
    expect(new Set(p.docs.map((d) => d.number)).size).toBe(p.docs.length);
    expect(p.leads.some((l) => l.id === storyPipeline.lead.id)).toBe(true);
  });
  test("is paid in full and handed over", () => {
    expect(projectProgress(storyProject)).toBe(100);
    expect(storyProject.milestones.every((m) => m.status === "paid")).toBe(true);
    expect(handoverFor(storyPipeline.docs, storyProject)?.stage).toBe("signed");
    expect(storyFiles[storyProject.id]?.files.length).toBeGreaterThan(0);
  });
  test("reaches a browser that already has demo data, once, and leaves other accounts alone", () => {
    const box = new Map<string, string>([["pl:account:demo", JSON.stringify(emptyPipeline)], ["pr:account:demo", "[]"], ["cl:account:demo", "[]"], ["cl:account:real", "[]"]]);
    const store = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) };
    const keys = { pipeline: "pl", projects: "pr", clients: "cl" };
    mergeStory(store, keys); mergeStory(store, keys);
    expect((JSON.parse(box.get("cl:account:demo")!) as { id: string }[]).map((c) => c.id)).toEqual([storyClient.id]);
    expect(box.get("cl:account:real")).toBe("[]");
  });
});

test("approving v2 ends the wait on v1, and nothing else", () => {
  const f = (name: string, status: "review" | "approved" | "shared", day: number, projectId = "p1") => ({ name, status, projectId, createdAt: `2026-12-0${day}T10:00:00.000Z` });
  const after = withoutOldVersions([f("Home page v1.jpg", "review", 1), f("home-page_v2.png", "approved", 2), f("Home page v3.jpg", "review", 3), f("About page v1.jpg", "review", 1), f("Home page v1.jpg", "review", 1, "p2")]);
  expect(after.map((x) => x.status)).toEqual(["shared", "approved", "review", "review", "review"]);
});
