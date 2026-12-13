import { describe, expect, it } from "bun:test";
import { writes } from "@/server/records";
import { costPer, monthActual, stageOf, type PlannedPost } from "@/data/marketing";
import { marketingBoard } from "@/data/demo/records";
import { blanksIn, fillBlanks, starterTemplates } from "@/data/templates";

const record = (payload: unknown) => [{ bucket: "marketing", id: "single", previous: null, revision: crypto.randomUUID(), payload }];
const base = { asked: [], available: true, referral: { on: false, reward: 1000 } };

describe("marketing workspace", () => {
  it("saves content, ads, goals and the playbook without dropping fields", () => {
    const parsed = writes.parse(record({ ...base, ...marketingBoard }));
    expect(parsed[0]!.payload).toEqual({ ...base, ...marketingBoard });
  });
  it("still accepts posts saved before stages existed", () => {
    const old = { id: "post-1", platform: "LinkedIn", title: "An older plan", day: "2026-11-30", time: "10:00" } as PlannedPost;
    expect(writes.safeParse(record({ ...base, posts: [old] })).success).toBe(true);
    expect(stageOf(old)).toBe("scheduled");
  });
  it("refuses a quick link that isn't a web address", () => {
    const bad = { ...base, posts: [], playbook: { links: [{ id: "l", label: "x", url: "javascript:alert(1)" }] } };
    expect(writes.safeParse(record(bad)).success).toBe(false);
  });
  it("saves the studio's own message templates", () => {
    const templates = [{ ...starterTemplates[0]!, id: "tpl-1" }];
    expect(writes.parse(record({ ...base, posts: [], templates }))[0]!.payload).toEqual({ ...base, posts: [], templates });
  });
  it("fills a template's blanks and leaves the unknown ones visible", () => {
    const text = "Hi [First Name], [first_name] at [my_company]: [XX]%";
    expect(blanksIn(text).map((b) => b.key)).toEqual(["firstname", "mycompany", "xx"]);
    expect(fillBlanks(text, { firstname: "Asha", mycompany: " " })).toBe("Hi Asha, Asha at [my_company]: [XX]%");
  });
  it("counts what really happened in a month", () => {
    const posts = [{ ...marketingBoard.posts[0]!, status: "published" as const, day: "2026-11-02" }];
    const a = monthActual("2026-11", [], [{ amount: 500, at: "2026-11-10T12:00:00Z" }, { amount: 900, at: "2026-10-10T12:00:00Z" }], posts);
    expect(a).toEqual({ revenue: 500, leads: 0, posts: 1 });
    expect(costPer(7200, 14)).toBe(514);
    expect(costPer(100, 0)).toBeNull();
  });
});
