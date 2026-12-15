import { describe, expect, test } from "bun:test";
import {
  availableModules,
  fitBands,
  runDeep,
  type DeepInput,
} from "@/data/lee-deep";
import { emptyPipeline, type PDoc } from "@/data/pipeline";
import { demoPipeline } from "@/data/demo/pipeline";
import { demoSeeds, demoWorkspace } from "@/data/demo";
import { seedMeetings } from "@/data/meetings";

const now = new Date("2026-12-15T10:00:00Z");
const sample: DeepInput = {
  pipeline: demoPipeline,
  projects: demoSeeds.projects,
  meetings: seedMeetings(now),
  clients: demoSeeds.clients,
  posts: demoWorkspace.marketing.board.posts,
};
const all = availableModules(() => true);
describe("Lee Deep", () => {
  test("fits two bands on the current sample, leaving sparse or constant inputs alone", () => {
    expect(fitBands([1, 2, 3, 4])).toBeNull();
    expect(fitBands([3, 3, 3, 3, 3])).toBeNull();
    expect(fitBands([0, 1, 22, 2, 20, 2, NaN])).toEqual({
      min: 20,
      size: 2,
      share: 89,
      samples: 5,
    });
    expect(fitBands([1, 2, 2, 3, 22])?.min).toBe(22);
  });
  test("both summaries and explicit commands respect module access", () => {
    const onlyProjects = availableModules((key) => key === "projects");
    for (const cmd of ["business", "attention"] as const) {
      const { findings } = runDeep(cmd, onlyProjects, sample, now);
      expect(findings.map((f) => f.module)).toEqual(["projects"]);
      expect(JSON.stringify(findings)).not.toContain("₹");
    }
    expect(runDeep("money", onlyProjects, sample, now).findings).toEqual([]);
    expect(runDeep("leads", all, sample, now).findings).toHaveLength(1);
  });
  test("no fabricated data or insights in a new workspace", () => {
    const { findings } = runDeep(
      "business",
      all,
      {
        pipeline: emptyPipeline,
        projects: [],
        meetings: [],
        posts: [],
        clients: [],
      },
      now,
    );
    expect(findings).toHaveLength(7);
    expect(findings.every((f) => !f.records && !f.action && !f.pattern)).toBe(
      true,
    );
    expect(findings.flatMap((f) => f.breakdown).every(([, n]) => n === 0)).toBe(
      true,
    );
  });
  test("money uses GST-inclusive open balances and separates payment claims from overdue sums", () => {
    const base = demoPipeline.docs.find((d) => d.kind === "invoice")!;
    const invoice = (stage: PDoc["stage"], id: string): PDoc => ({
      ...base,
      id,
      stage,
      number: id,
      lines: [{ id, label: "Design", amount: 100 }],
      gstRate: 0.18,
      due: "2026-12-01T00:00:00Z",
    });
    const docs = [
      invoice("draft", "1"),
      invoice("paid", "2"),
      invoice("void", "3"),
      invoice("viewed", "4"),
      {
        ...invoice("sent", "5"),
        claim: { at: now.toISOString(), via: "upi" as const },
      },
    ];
    const input = {
      ...sample,
      pipeline: {
        ...emptyPipeline,
        docs,
        payments: [{ ...demoPipeline.payments[0]!, amount: 50 }],
      },
    };
    const f = runDeep("money", all, input, now).findings[0]!;
    expect(f.value).toBe("₹50");
    expect(f.collections).toEqual({
      received: 50,
      outstanding: 236,
      overdue: 118,
      claims: 118,
    });
    expect(f.breakdown).toEqual([
      ["Received", 50],
      ["Open", 0],
      ["Overdue", 118],
      ["To verify", 118],
    ]);
    expect(f.action).toContain("claim on 5");
    input.pipeline.payments[0]!.amount = 500;
    expect(f.value).toBe("₹50");
    expect(runDeep("money", all, input, now).findings[0]?.value).toBe("₹500");
  });
  test("open lead totals exclude won and lost leads, even outside the chart's top six", () => {
    const leads = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((value, i) => ({
      ...demoPipeline.leads[0]!,
      value,
      stage: (i === 8 ? "lost" : i === 7 ? "won" : "new") as
        "won" | "lost" | "new",
    }));
    const input = { ...sample, pipeline: { ...emptyPipeline, leads } };
    const f = runDeep("leads", all, input, now).findings[0]!;
    expect(f.value).toBe("₹28");
    expect(f.chart?.rows.map(([, value]) => value)).toEqual([7, 6, 5, 4, 3, 2]);
    expect(f.pattern).toBeTruthy();
    expect(leads[0]!.value).toBe(1);
  });
  test("archived projects are excluded and deadlines use the snapshot date", () => {
    const project = {
      ...sample.projects[0]!,
      status: "active" as const,
      dueDate: "2026-12-14",
      archived: false,
    };
    const f = runDeep(
      "projects",
      all,
      { ...sample, projects: [project, { ...project, archived: true }] },
      now,
    ).findings[0]!;
    expect(f.records).toBe(1);
    expect(f.action).toContain(project.dueDate);
  });
});
