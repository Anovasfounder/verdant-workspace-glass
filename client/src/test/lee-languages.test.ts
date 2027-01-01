import { describe, expect, test } from "bun:test";
import { LEE_LANG, LEE_LANGS, isLeeLang, langRule } from "@/data/lee-languages";
import { leeRequest } from "@/server/lee";
import { writes } from "@/server/records";

const profile = (payload: unknown) => writes.safeParse([{ bucket: "profile", id: "single", previous: null, revision: crypto.randomUUID(), payload }]);

describe("Lee's reply language", () => {
  test("auto keeps the old rule; a pick forces it", () => {
    expect(langRule(undefined)).toContain("language they write in");
    expect(langRule("auto")).toContain("language they write in");
    expect(langRule("hi")).toContain("Always reply in Hindi");
    expect(langRule("hinglish")).toContain("Hinglish");
  });
  test("every language has a name and the request and profile accept only known ones", () => {
    for (const id of LEE_LANGS) expect(LEE_LANG[id].name.length).toBeGreaterThan(0);
    expect(isLeeLang("ta")).toBe(true);
    expect(isLeeLang("fr")).toBe(false);
    const base = { question: "hi", who: "freelancer", model: "quick", snapshot: "", history: [] };
    expect(leeRequest.safeParse({ ...base, lang: "bn" }).success).toBe(true);
    expect(leeRequest.safeParse({ ...base, lang: "xx" }).success).toBe(false);
    expect(profile({ leeLang: "mr" }).success).toBe(true);
    expect(profile({ leeLang: "de" }).success).toBe(false);
  });
});
