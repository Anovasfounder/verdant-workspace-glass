import { beforeEach, describe, expect, it } from "bun:test";
import { clear, hit, hitAll, resetRateLimits, retryMessage } from "@/lib/rate-limit";

const rule = { limit: 3, windowMs: 1000 };

describe("rate limit", () => {
  beforeEach(() => resetRateLimits());

  it("allows up to the limit inside the window, then reports the wait", () => {
    expect(hit("a", rule, 0).ok).toBe(true);
    expect(hit("a", rule, 100).ok).toBe(true);
    expect(hit("a", rule, 200).ok).toBe(true);
    expect(hit("a", rule, 300)).toEqual({ ok: false, retryAfterMs: 700 });
    expect(hit("a", rule, 1000).ok).toBe(true);
  });

  it("keeps keys separate and can clear one", () => {
    for (const t of [0, 1, 2]) hit("a", rule, t);
    expect(hit("b", rule, 3).ok).toBe(true);
    clear("a");
    expect(hit("a", rule, 4).ok).toBe(true);
  });

  it("records nothing when any rule in a group fails", () => {
    const tight = { limit: 1, windowMs: 1000 };
    expect(hitAll([{ key: "x", rule: tight }, { key: "y", rule }], 0).ok).toBe(true);
    expect(hitAll([{ key: "x", rule: tight }, { key: "y", rule }], 10).ok).toBe(false);
    expect(hit("y", rule, 20).ok).toBe(true);
    expect(hit("y", rule, 30).ok).toBe(true);
    expect(hit("y", rule, 40).ok).toBe(false);
  });

  it("words the wait in seconds or minutes", () => {
    expect(retryMessage(1000)).toBe("Too many attempts. Try again in 1 second.");
    expect(retryMessage(90_000)).toBe("Too many attempts. Try again in 2 minutes.");
  });
});
