import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Lockup } from "@/components/brand/Brand";
import { logoSeason, nextLogoChange } from "@/data/season-logo";

const at = (s: string) => Date.parse(s);

test("the Christmas logo shows on 25 and 26 December, India time", () => {
  expect(logoSeason(at("2026-12-24T23:59:59+05:30"))).toBeNull();
  expect(logoSeason(at("2026-12-25T00:00:00+05:30"))).toBe("christmas");
  expect(logoSeason(at("2026-12-26T23:59:59+05:30"))).toBe("christmas");
  expect(logoSeason(at("2027-12-25T12:00:00+05:30"))).toBe("christmas");
});

test("the New Year logo follows it, crosses midnight, and goes away after 2 January", () => {
  expect(logoSeason(at("2026-12-27T00:00:00+05:30"))).toBe("newyear");
  expect(logoSeason(at("2026-12-31T23:59:59+05:30"))).toBe("newyear");
  expect(logoSeason(at("2027-01-01T00:00:00+05:30"))).toBe("newyear");
  expect(logoSeason(at("2027-01-02T23:59:59+05:30"))).toBe("newyear");
  expect(logoSeason(at("2027-01-03T00:00:00+05:30"))).toBeNull();
  expect(logoSeason(at("2027-06-01T00:00:00+05:30"))).toBeNull();
});

test("an open tab knows when the logo next changes", () => {
  expect(nextLogoChange(at("2026-12-24T23:00:00+05:30"))).toBe(3_600_000);
  expect(nextLogoChange(at("2026-12-26T23:00:00+05:30"))).toBe(3_600_000);
  expect(nextLogoChange(at("2027-01-02T23:00:00+05:30"))).toBe(3_600_000);
  expect(nextLogoChange(at("2027-01-03T00:00:00+05:30"))).toBeGreaterThan(
    300 * 86_400_000,
  );
});

test("the server always sends the normal logo", () => {
  expect(renderToStaticMarkup(<Lockup />)).not.toContain("data-season");
});
