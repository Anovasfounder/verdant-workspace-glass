import { describe, expect, it } from "bun:test";
import { NODE_H, clampPan, flowLayout } from "@/lib/flow";

describe("flow layout", () => {
  it("zig-zags nodes and joins each pair with one connector", () => {
    const L = flowLayout(4, 680);
    expect(L.nodes).toHaveLength(4);
    expect(L.paths).toHaveLength(3);
    expect(L.nodes[0]!.x).toBeLessThan(L.nodes[1]!.x);
    expect(L.nodes[2]!.x).toBe(L.nodes[0]!.x);
    for (let i = 1; i < 4; i++) expect(L.nodes[i]!.y).toBeGreaterThan(L.nodes[i - 1]!.y + NODE_H);
  });
  it("keeps cards and attached avatars inside a phone-width board", () => {
    const L = flowLayout(4, 420);
    for (const n of L.nodes) expect(n.x + L.nodeW + 20 + 48 + 11).toBeLessThanOrEqual(420); // card + gap + avatar + half the label overhang
  });
  it("goes compact on phone-width canvases and still fits", () => {
    for (const w of [240, 272, 320, 360]) {
      const L = flowLayout(4, w);
      expect(L.compact).toBe(true);
      for (const n of L.nodes) expect(n.x + L.nodeW).toBeLessThanOrEqual(w);
      expect(L.nodes[1]!.x).toBeGreaterThan(L.nodes[0]!.x);
    }
    expect(flowLayout(4, 680).compact).toBe(false);
  });
  it("connectors start under one card and end at the next", () => {
    const L = flowLayout(3, 680);
    expect(L.starts[0]!.y).toBe(L.nodes[0]!.y + NODE_H);
    expect(L.ends[0]!.y).toBeLessThanOrEqual(L.nodes[1]!.y);
  });
});

describe("clampPan", () => {
  it("can't drag the board far out of view", () => {
    expect(clampPan(500, 500, 1, { w: 300, h: 300 }, { w: 600, h: 600 })).toEqual({ x: 40, y: 40 });
    expect(clampPan(-5000, -5000, 1, { w: 300, h: 300 }, { w: 600, h: 600 })).toEqual({ x: -340, y: -340 });
  });
});
