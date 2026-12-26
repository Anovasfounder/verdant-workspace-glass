import { describe, expect, test } from "bun:test";
import { alertText, errorSig, ignorable, pagePattern } from "@/data/error-alerts";

describe("error alerts", () => {
  test("normal Next.js signals and old tabs never send an alert", () => {
    expect(ignorable({ digest: "NEXT_REDIRECT;replace;/login;307;" })).toBe(true);
    expect(ignorable({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" })).toBe(true);
    expect(ignorable({ message: 'Failed to find Server Action "abc". This request might be from an older or newer deployment.' })).toBe(true);
    expect(ignorable({ name: "AbortError", message: "The operation was aborted" })).toBe(true);
    expect(ignorable({ name: "TypeError", message: "Cannot read properties of undefined (reading 'id')" })).toBe(false);
  });

  test("ids and tokens in a path count as one page, and the query string is dropped", () => {
    expect(pagePattern("/c/9f2c4b1e8a7d6c5b4a39?x=1")).toBe("/c/:id");
    expect(pagePattern("/gift/Zk2_veryLongTokenWithNoDigitsAtAll")).toBe("/gift/:id");
    expect(pagePattern("/api/lee")).toBe("/api/lee");
  });

  test("the same error on two records is one kind; a different page is another", () => {
    const a = errorSig({ name: "TypeError", message: "No client 1234 in a1b2c3d4e5f6" }, "server", "/c/aaaaaaaaaaaaaaaaaaaa");
    const b = errorSig({ name: "TypeError", message: "No client 98 in ffffeeee0000" }, "server", "/c/bbbbbbbbbbbbbbbbbbbb");
    expect(a).toBe(b);
    expect(errorSig({ name: "TypeError", message: "No client 1" }, "server", "/api/lee")).not.toBe(a);
    expect(a.length).toBeLessThanOrEqual(200);
  });

  test("the email says the page, the error, the code and how many times", () => {
    const { subject, text } = alertText({ where: "server", name: "TypeError", message: "boom\nstack line", digest: "123", path: "/api/lee?q=secret", method: "POST", seen: 4, when: new Date("2026-12-26T10:00:00Z") });
    expect(subject).toContain("/api/lee");
    expect(text).toContain("POST /api/lee");
    expect(text).toContain("TypeError: boom");
    expect(text).not.toContain("stack line");
    expect(text).not.toContain("secret");
    expect(text).toContain("Seen 4 times");
    expect(text).toContain("15:30");
  });
});
