import { describe, expect, it } from "bun:test";
import { leadsSeed, nextStage, pipelineValue, prevStage } from "@/data/leads";

describe("lead progress", () => {
  it("moves one stage forward and stops at won", () => {
    expect(nextStage("new")).toBe("contacted");
    expect(nextStage("proposal")).toBe("won");
    expect(nextStage("won")).toBe("won");
    expect(nextStage("lost")).toBe("lost");
  });
  it("moves back but not before new", () => {
    expect(prevStage("contacted")).toBe("new");
    expect(prevStage("new")).toBe("new");
  });
  it("pipeline excludes won and lost leads", () => {
    const total = leadsSeed.filter((l) => l.stage !== "won").reduce((s, l) => s + l.value, 0);
    expect(pipelineValue(leadsSeed)).toBe(total);
    expect(pipelineValue([{ ...leadsSeed[0]!, stage: "lost" }])).toBe(0);
  });
});
