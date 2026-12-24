import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Lockup } from "@/components/brand/Brand";
import { christmasLogo, nextLogoChange } from "@/data/christmas-logo";

const at = (s: string) => Date.parse(s);

test("the Christmas logo shows on 25 and 26 December, India time, then goes away", () => {
  expect(christmasLogo(at("2026-12-24T23:59:59+05:30"))).toBe(false);
  expect(christmasLogo(at("2026-12-25T00:00:00+05:30"))).toBe(true);
  expect(christmasLogo(at("2026-12-26T23:59:59+05:30"))).toBe(true);
  expect(christmasLogo(at("2026-12-27T00:00:00+05:30"))).toBe(false);
  expect(christmasLogo(at("2027-01-01T00:00:00+05:30"))).toBe(false);
  expect(christmasLogo(at("2027-12-25T12:00:00+05:30"))).toBe(true);
});

test("an open tab knows when the logo next changes", () => {
  expect(nextLogoChange(at("2026-12-24T23:00:00+05:30"))).toBe(3_600_000);
  expect(nextLogoChange(at("2026-12-26T23:00:00+05:30"))).toBe(3_600_000);
  expect(nextLogoChange(at("2026-12-27T00:00:00+05:30"))).toBeNull();
});

test("the server always sends the normal logo", () => {
  expect(renderToStaticMarkup(<Lockup />)).not.toContain("data-christmas");
});
