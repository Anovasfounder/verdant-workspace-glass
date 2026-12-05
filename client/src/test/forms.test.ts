import { describe, expect, it } from "bun:test";
import { daysToTerms, termsToDays } from "@/components/portal/Forms";

describe("payment terms slider", () => {
  it("reads stored terms as days", () => {
    expect(termsToDays("Due on receipt")).toBe(0);
    expect(termsToDays("Net 7")).toBe(7);
    expect(termsToDays("Net 45")).toBe(45);
    expect(termsToDays("whatever")).toBe(0);
  });
  it("writes days back as terms and round-trips", () => {
    expect(daysToTerms(0)).toBe("Due on receipt");
    expect(daysToTerms(30)).toBe("Net 30");
    for (const t of ["Due on receipt", "Net 7", "Net 15", "Net 30"]) expect(daysToTerms(termsToDays(t))).toBe(t);
  });
});
