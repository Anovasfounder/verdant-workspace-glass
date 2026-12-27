import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { authenticatorName, cleanCode, groupedSecret, readyFactors, secondStep, TWO_FACTOR_FLAG, waitingForCode } from "@/lib/two-factor";

describe("two-step sign-in rules", () => {
  test("a token with 2FA on waits for the code until it is aal2", () => {
    expect(waitingForCode({ aal: "aal1", app_metadata: { [TWO_FACTOR_FLAG]: true } })).toBe(true);
    expect(waitingForCode({ aal: "aal2", app_metadata: { [TWO_FACTOR_FLAG]: true } })).toBe(false);
    expect(waitingForCode({ aal: "aal1", app_metadata: {} })).toBe(false);
    expect(waitingForCode({ aal: "aal1", app_metadata: { [TWO_FACTOR_FLAG]: "true" } })).toBe(false);
    expect(waitingForCode(null)).toBe(false);
  });

  test("only finished authenticator apps count", () => {
    const f = [
      { id: "a", status: "verified", factor_type: "totp" },
      { id: "b", status: "unverified", factor_type: "totp" },
      { id: "c", status: "verified", factor_type: "phone" },
    ];
    expect(readyFactors(f).map((x) => x.id)).toEqual(["a"]);
    expect(readyFactors(undefined)).toEqual([]);
  });

  test("what a session still needs", () => {
    expect(secondStep({ aal: "aal2", flagged: true, factors: 1 })).toBe("done");
    expect(secondStep({ aal: "aal1", flagged: false, factors: 1 })).toBe("code");
    expect(secondStep({ aal: "aal1", flagged: true, factors: 0 })).toBe("code");
    expect(secondStep({ aal: "aal1", flagged: false, factors: 0 })).toBe("done");
    expect(secondStep({ aal: "aal1", flagged: false, factors: 0, required: true })).toBe("setup");
    expect(secondStep({ aal: undefined, flagged: false, factors: 0, required: true })).toBe("setup");
    expect(secondStep({ aal: "aal2", flagged: false, factors: 0, required: true })).toBe("done");
  });

  test("codes", () => {
    expect(cleanCode("123456")).toBe("123456");
    expect(cleanCode("123 456")).toBe("123456");
    expect(cleanCode("123-456")).toBe("123456");
    expect(cleanCode("12345")).toBeNull();
    expect(cleanCode("12345a")).toBeNull();
    expect(cleanCode(123456)).toBeNull();
  });

  test("authenticator names never repeat", () => {
    const now = new Date("2026-12-27T05:00:00Z");
    const first = authenticatorName(now, []);
    expect(first).toBe("Authenticator added 27 Dec 2026");
    expect(authenticatorName(now, [first])).toBe(`${first} (2)`);
    expect(authenticatorName(now, [first, `${first} (2)`])).toBe(`${first} (3)`);
  });

  test("setup key in groups of four", () => {
    expect(groupedSecret("ABCDEFGHIJ")).toBe("ABCD EFGH IJ");
  });
});

describe("2FA is enforced on the server", () => {
  const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

  test("server actions refuse a session still waiting for its code", () => {
    const auth = read("server/auth.ts");
    expect(auth).toContain("waitingForCode(claims)");
    // The founder console always needs aal2.
    expect(auth).toMatch(/requireFounder[\s\S]*isAal2\(claims\.aal\)/);
    expect(read("server/portal.ts")).toContain("waitingForCode(c)");
    expect(read("app/actions/gifts.ts")).toContain("waitingForCode(c)");
  });

  test("pages only see an account that finished signing in", () => {
    const s = read("lib/auth-server.ts");
    expect(s).toMatch(/export async function verifiedUser[\s\S]*step === "done"/);
    expect(s).toMatch(/requirePortalSession[\s\S]*s\.step !== "done"/);
    expect(read("server/founder.ts")).toContain('signedIn("admin", true)');
    expect(read("app/actions/team-invites.ts")).toContain('s.step !== "done"');
  });

  test("the browser never sends an area or id that isn't checked", () => {
    const a = read("app/auth/two-factor.ts");
    expect(a).toContain('z.enum(["workspace", "admin"])');
    expect(a).toContain("z.uuid()");
    expect(a).toContain("cleanCode(code)");
  });
});
