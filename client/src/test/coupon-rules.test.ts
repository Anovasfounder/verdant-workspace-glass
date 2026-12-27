import { expect, test } from "bun:test";
import { cleanCoupon, cleanRef, couponError, discounted, methodLabel, payoutError, payoutMethod } from "@/data/coupons";

test("coupons: price after the code, never below ₹1", () => {
  expect(discounted(79_900, { kind: "percent", value: 20 })).toBe(63_920);
  expect(discounted(79_900, { kind: "amount", value: 20_000 })).toBe(59_900);
  expect(discounted(79_900, { kind: "amount", value: 999_999 })).toBe(100);
  expect(discounted(79_900, { kind: "percent", value: 500 })).toBe(7_990); // capped at 90%
  expect(cleanCoupon(" launch-20 ")).toBe("LAUNCH20");
  expect(couponError("ERROR: coupon:expired")).toMatch(/expired/);
  expect(couponError("boom")).toMatch(/Try again/);
});

test("affiliates: link names and payout details are cleaned and checked", () => {
  expect(cleanRef("Riya Kapoor!")).toBe("riya-kapoor");
  expect(payoutMethod({ method: "upi", upi: " riya@okaxis " })).toEqual({ method: "upi", upi: "riya@okaxis" });
  expect(payoutMethod({ method: "upi", upi: "riya" })).toBeNull();
  expect(payoutMethod({ method: "bank", name: " Riya  K ", account: "1234 5678 90", ifsc: "hdfc0001234" }))
    .toEqual({ method: "bank", name: "Riya K", account: "1234567890", ifsc: "HDFC0001234" });
  expect(payoutMethod({ method: "bank", name: "Riya", account: "12", ifsc: "HDFC0001234" })).toBeNull();
  expect(payoutMethod({ method: "cash" })).toBeNull();
  expect(methodLabel({ method: "bank", name: "Riya", account: "1234567890", ifsc: "HDFC0001234" })).toBe("Bank ••••7890 · HDFC0001234 · Riya");
  expect(payoutError("partner_request_payout: payout:balance")).toMatch(/more than/);
});
