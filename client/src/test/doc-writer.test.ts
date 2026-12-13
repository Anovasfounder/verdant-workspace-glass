import { describe, expect, test } from "bun:test";
import { accentFrom } from "@/data/accent";
import { docFacts, newFigures, tidyWords, type Words } from "@/data/doc-writer";

const words = (x: Partial<Words> = {}): Words => ({ title: "", intro: "", sections: [], terms: [], ...x });

describe("document writer", () => {
  test("facts leave out contact details the paper prints itself", () => {
    const f = docFacts({ studio: "Kite", party: { company: "Asha Foods", contact: "Asha", email: "a@x.in", address: "12 MG Road", gstin: "29ABC" }, project: null, lead: null, lines: [{ label: "Design", amount: 15000 }], gst: true, due: "", needsSignature: true });
    expect(f).toContain("Design: ₹15,000");
    expect(f).not.toContain("a@x.in");
    expect(f).not.toContain("MG Road");
    expect(f).not.toContain("29ABC");
  });

  test("flags figures the model made up, not ones it was given", () => {
    const req = { facts: "Fee ₹40,000", draft: words({ terms: ["Valid 14 days"] }), instruction: "add a 2 week warranty" };
    expect(newFigures(words({ intro: "₹40000 over 14 days with 2 weeks of support" }), req)).toEqual([]);
    expect(newFigures(words({ terms: ["50% advance"] }), req)).toEqual(["50"]);
  });

  test("tidies bullets and drops empty sections", () => {
    const t = tidyWords({ title: " A ", intro: "", note: "", terms: ["- one", " "], sections: [{ heading: "Scope", items: ["• Pages"] }, { heading: "Empty", items: [""] }] });
    expect(t).toEqual({ title: "A", intro: "", terms: ["one"], sections: [{ heading: "Scope", items: ["Pages"] }] });
  });
});

describe("accent from logo", () => {
  const fill = (rgb: number[]) => Array.from({ length: 16 }, () => [...rgb, 255]).flat();
  test("grey logos keep the style's colour", () => {
    expect(accentFrom(fill([20, 20, 20]))).toBeNull();
    expect(accentFrom(fill([250, 250, 250]))).toBeNull();
  });
  test("a bright colour is darkened so white text reads on it", () => {
    const c = accentFrom(fill([255, 220, 0]))!;
    expect(c).toMatch(/^#[0-9a-f]{6}$/);
    expect(parseInt(c.slice(1, 3), 16)).toBeLessThan(160);
  });
});
