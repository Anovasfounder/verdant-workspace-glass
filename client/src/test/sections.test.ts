import { describe, expect, it } from "bun:test";
import { searchItems } from "@/data/activity";
import { fdocsSeed, freelancerSearch, leadsSeed, phases } from "@/data/demo/records";
import { sourceStats } from "@/data/marketing";
import { docSteps, stageIndex, waitingOnClient } from "@/data/freelancerDocs";
import { phaseProgress } from "@/data/clientProjects";
import { sheetSearch } from "@/components/portal/sheets";

describe("search", () => {
  it("needs every word to match and ignores case", () => {
    expect(searchItems(freelancerSearch, "ASHA invoice").map((s) => s.id)).toEqual(["s10"]);
    expect(searchItems(freelancerSearch, "zzz")).toEqual([]);
  });
  it("shows a few suggestions for an empty query", () => {
    expect(searchItems(freelancerSearch, "  ")).toHaveLength(5);
  });
});

describe("lead sources", () => {
  it("counts every lead once and sorts busiest first", () => {
    const stats = sourceStats(leadsSeed);
    expect(stats.reduce((a, s) => a + s.leads, 0)).toBe(leadsSeed.length);
    expect(stats.find((s) => s.source === "LinkedIn")).toMatchObject({ leads: 2, won: 1, value: 105000 });
    expect(stats.at(-1)?.source).toBe("Upwork");
  });
});

describe("documents", () => {
  it("invoices end in paid, the rest in signed", () => {
    expect(docSteps("invoice").at(-1)).toBe("paid");
    expect(docSteps("contract").at(-1)).toBe("signed");
  });
  it("every sample document has a valid stage", () => {
    for (const d of fdocsSeed) expect(stageIndex(d)).toBeGreaterThanOrEqual(0);
  });
  it("waiting on client means sent or viewed", () => {
    expect(waitingOnClient(fdocsSeed).map((d) => d.stage).every((s) => s === "sent" || s === "viewed")).toBe(true);
    expect(waitingOnClient(fdocsSeed)).toHaveLength(5);
  });
});

describe("project phases", () => {
  it("counts half-done tasks by their progress", () => {
    const backend = phases.find((p) => p.id === "p3")!;
    expect(phaseProgress(backend)).toBe(48); // (100 + 70 + 20 + 0) / 4
    expect(phaseProgress(phases[0]!)).toBe(100);
  });
});

describe("sheet search param", () => {
  it("keeps only a non-empty string sheet", () => {
    expect(sheetSearch({ sheet: "leads" })).toEqual({ sheet: "leads" });
    expect(sheetSearch({ sheet: "" })).toEqual({});
    expect(sheetSearch({ sheet: 3 })).toEqual({});
  });
});
