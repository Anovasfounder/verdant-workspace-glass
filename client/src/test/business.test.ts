import { describe, expect, test } from "bun:test";
import { MAX_SERVICES, addService, renameService, servicesOf, typeChoices } from "@/data/business";
import { projectTypes } from "@/data/projects";
import { docTools, seedDraft } from "@/data/tools";
import { writes } from "@/server/records";
import { pipe, pipelineStore } from "@/lib/pipeline-store";
import { setBusiness } from "@/lib/business";
import { businessStore } from "@/lib/session";
import { emptyPipeline } from "@/data/pipeline";

describe("services", () => {
  test("adds a studio's own, tidied, without repeats", () => {
    expect(addService(["SEO"], "  Video   editing ")).toEqual(["SEO", "Video editing"]);
    const list = ["SEO"];
    expect(addService(list, "seo")).toBe(list);
    expect(addService(list, "  ")).toBe(list);
    const full = Array.from({ length: MAX_SERVICES }, (_, i) => `S${i}`);
    expect(addService(full, "One more")).toBe(full);
  });
  test("renames in place, never onto another service", () => {
    const list = ["SEO", "Branding"];
    expect(renameService(list, "SEO", "Search")).toEqual(["Search", "Branding"]);
    expect(renameService(list, "SEO", "Seo")).toEqual(["Seo", "Branding"]);
    expect(renameService(list, "SEO", "branding")).toBe(list);
  });
  test("a saved list wins, even an empty one", () => {
    expect(servicesOf({ services: [] }, ["A"], ["B"])).toEqual([]);
    expect(servicesOf({ gst: true }, ["A"], ["B"])).toEqual(["A"]);
    expect(servicesOf({}, [], ["B"])).toEqual(["B"]);
  });
  test("become the project types, keeping a type already in use", () => {
    expect(typeChoices([])).toEqual(projectTypes);
    expect(typeChoices(["Video editing"], "Website")).toEqual(["Website", "Video editing", "Other"]);
  });
});

describe("GST", () => {
  const draft = { kind: "invoice" as const, title: "Site", client: "A", contact: "A", lines: [{ label: "x", amount: 1000 }] };
  test("new documents add it only when the studio charges it", () => {
    pipelineStore.set(emptyPipeline);
    businessStore.set({});
    expect(pipe.create(draft).gstRate).toBe(0);
    setBusiness({ gst: true });
    expect(pipe.create(draft).gstRate).toBe(0.18);
    expect(pipe.create({ ...draft, gstRate: 0 }).gstRate).toBe(0);
    setBusiness({ gst: false });
    expect(pipe.create(draft).gstRate).toBe(0);
    businessStore.set({});
  });
  test("a studio without GST gets papers that never mention it", () => {
    for (const t of docTools.filter((x) => x.flow === "doc")) {
      const d = seedDraft(t, { party: null, project: null, lead: null, studio: "", gst: false });
      expect(d.gst).toBe(false);
      expect(JSON.stringify(d)).not.toContain("GST");
    }
  });
});

test("the server accepts a business record and refuses oversized names", () => {
  const row = (payload: unknown) => writes.safeParse([{ bucket: "business", id: "single", previous: null, revision: crypto.randomUUID(), payload }]).success;
  expect(row({ gst: false })).toBe(true);
  expect(row({ services: ["Video editing"], gst: true })).toBe(true);
  expect(row({ services: ["x".repeat(41)] })).toBe(false);
});
