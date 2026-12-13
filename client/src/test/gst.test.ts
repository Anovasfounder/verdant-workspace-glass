import { describe, expect, test } from "bun:test";
import { cleanAmount, gstCalc, gstLines } from "@/data/gst";

describe("GST calculator", () => {
  test("adds GST to a price", () => {
    expect(gstCalc(1000, 0.18, "add")).toEqual({ base: 1000, gst: 180, total: 1180 });
  });
  test("takes GST out of a price that includes it", () => {
    expect(gstCalc(1180, 0.18, "remove")).toEqual({ base: 1000, gst: 180, total: 1180 });
    expect(gstCalc(999, 0.18, "remove")).toEqual({ base: 846.61, gst: 152.39, total: 999 });
  });
  test("empty, negative or broken amounts are zero", () => {
    for (const a of [0, -5, NaN]) expect(gstCalc(a, 0.18, "add")).toEqual({ base: 0, gst: 0, total: 0 });
  });
  test("splits into CGST + SGST inside a state and IGST across states", () => {
    expect(gstLines(180, 0.18, "intra")).toEqual([{ label: "CGST 9%", amount: 90 }, { label: "SGST 9%", amount: 90 }]);
    expect(gstLines(0.05, 0.05, "intra").reduce((s, l) => s + l.amount, 0)).toBeCloseTo(0.05);
    expect(gstLines(180, 0.18, "inter")).toEqual([{ label: "IGST 18%", amount: 180 }]);
    expect(gstLines(25, 0.05, "intra")[0]!.label).toBe("CGST 2.5%");
  });
  test("the amount field keeps digits and two decimals", () => {
    expect(cleanAmount("₹1,20,000.555")).toBe("120000.55");
    expect(cleanAmount("12.3.4")).toBe("12.34");
    expect(cleanAmount("abc")).toBe("");
  });
});
