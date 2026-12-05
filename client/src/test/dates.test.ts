import { describe, expect, it } from "bun:test";
import { daysUntil } from "@/lib/dates";

const from = new Date(2026, 11, 4); // 4 Dec 2026

describe("daysUntil", () => {
  it("counts days ahead in the same month", () => expect(daysUntil("12 Dec", from)).toBe(8));
  it("is 0 on the day", () => expect(daysUntil("4 Dec", from)).toBe(0));
  it("is negative for a recent past date", () => expect(daysUntil("2 Dec", from)).toBe(-2));
  it("rolls into next year", () => expect(daysUntil("20 Jan", from)).toBe(47));
  it("rejects text that isn't a date", () => expect(daysUntil("soon", from)).toBeNull());
});
