import { afterAll, beforeAll, describe, expect, test } from "bun:test";

// Supabase warns "Multiple GoTrueClient instances detected" when a second auth client appears on
// the same storage key. The chat and the activity feed each keep one realtime client for the page.
const warnings: string[] = [];
const realWarn = console.warn;
const saved = {
  url: process.env["NEXT_PUBLIC_SUPABASE_URL"],
  key: process.env["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"],
};
const restore = (name: string, value: string | undefined) => {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
};

beforeAll(() => {
  process.env["NEXT_PUBLIC_SUPABASE_URL"] = "https://abcdefghijklmnop.supabase.co";
  process.env["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"] = "sb_publishable_test";
  console.warn = (...args: unknown[]) => { warnings.push(args.map(String).join(" ")); };
});
afterAll(() => {
  console.warn = realWarn;
  restore("NEXT_PUBLIC_SUPABASE_URL", saved.url);
  restore("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", saved.key);
});

describe("realtime clients", () => {
  test("one client per role, reused, and no duplicate-auth warning", async () => {
    const { realtimeClient } = await import("@/lib/realtime");
    const chat = realtimeClient("chat");
    const feed = realtimeClient("feed");
    expect(chat).not.toBeNull();
    expect(feed).not.toBeNull();
    expect(chat).not.toBe(feed); // separate connections: the feed's cleanup can't close a chat's channels
    // Chat pings and the feed stopping/starting again reuse the same clients.
    for (let i = 0; i < 5; i++) {
      expect(realtimeClient("chat")).toBe(chat);
      expect(realtimeClient("feed")).toBe(feed);
    }
    expect(warnings.filter((w) => w.includes("Multiple GoTrueClient"))).toEqual([]);
  });
});
