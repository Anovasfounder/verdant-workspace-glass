import { describe, expect, it } from "bun:test";
import { gstSplit, markPaid, planSummary } from "@/data/clientPayments";
import { paymentProject as project, paymentRequest, plan } from "@/data/demo/records";

describe("client payments", () => {
  it("splits a GST-inclusive total into parts that add up", () => {
    expect(gstSplit(24000, 0.18)).toEqual({ base: 20339, gst: 3661 });
    const { base, gst } = gstSplit(18000, 0.18);
    expect(base + gst).toBe(18000);
  });

  it("request lines add up to the pre-GST amount", () => {
    const lines = paymentRequest.lines.reduce((a, l) => a + l.amount, 0);
    expect(lines).toBe(gstSplit(paymentRequest.amount, paymentRequest.gstRate).base);
  });

  it("plan matches the contract and shares sum to 100%", () => {
    expect(planSummary(plan)).toEqual({ total: project.contractTotal, paid: 36000, due: 24000, pct: 60 });
    expect(plan.reduce((a, i) => a + i.share, 0)).toBe(100);
  });

  it("marking the open invoice paid settles the plan", () => {
    const next = markPaid(plan, paymentRequest.invoice, "Today");
    expect(planSummary(next)).toMatchObject({ paid: 60000, due: 0, pct: 100 });
    expect(plan.find((i) => i.invoice === paymentRequest.invoice)?.status).toBe("due");
  });
});
