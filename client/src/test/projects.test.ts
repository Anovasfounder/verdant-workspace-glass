import { describe, expect, it } from "bun:test";
import { milestoneAmounts, quoteTotals } from "@/data/projects";

describe("quoteTotals", () => {
  it("adds lines, takes the discount, then 18% GST", () => {
    const t = quoteTotals({ items: [{ id: "a", label: "A", qty: 2, rate: 10000 }, { id: "b", label: "B", qty: 1, rate: 5000 }], gst: true, discount: 5000 });
    expect(t).toEqual({ subtotal: 25000, discount: 5000, taxable: 20000, gst: 3600, total: 23600 });
  });
  it("never discounts below zero or counts negative lines", () => {
    const t = quoteTotals({ items: [{ id: "a", label: "A", qty: -1, rate: 1000 }, { id: "b", label: "B", qty: 1, rate: 1000 }], gst: false, discount: 9999 });
    expect(t.total).toBe(0);
  });
});

describe("milestoneAmounts", () => {
  it("splits by share and keeps the sum exact", () => {
    const a = milestoneAmounts(10001, [30, 30, 40]);
    expect(a.reduce((s, x) => s + x, 0)).toBe(10001);
    expect(a[0]).toBe(3000);
  });
});
