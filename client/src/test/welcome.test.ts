import { beforeEach, describe, expect, it } from "bun:test";
import { clampPage, defaultKit, defaultNote, kitCode, kitPages, momentState, moments, openedCount } from "@/data/welcome";
import { phases } from "@/data/clientProjects";
import { welcome, welcomeOf, welcomeStore } from "@/lib/welcome";

beforeEach(() => { localStorage.clear(); welcomeStore.reset(); });

describe("welcome kit data", () => {
  it("writes a personal default note", () => {
    const n = defaultNote({ client: "Asha Rao", project: "Online store", studio: "Arjun Studio" });
    expect(n.startsWith("Dear Asha,")).toBe(true);
    expect(n).toContain("Arjun Studio");
    expect(n).toContain("your online store");
    expect(defaultKit({ client: "", studio: "S", signedBy: "Me" })).toMatchObject({ signedBy: "Me", wrap: "lilac" });
  });
  it("builds the folder code from the project name", () => {
    expect(kitCode("Online store", 2026, 11)).toBe("OS/2026/11");
    expect(kitCode("", 2026, 3)).toBe("PR/2026/03");
  });
  it("keeps page numbers inside the kit", () => {
    expect(clampPage(-2)).toBe(0);
    expect(clampPage(99)).toBe(kitPages.length - 1);
    expect(clampPage(Number.NaN)).toBe(0);
  });
  it("has one moment per project phase", () => {
    expect(moments.map((m) => m.phaseId)).toEqual(phases.map((p) => p.id));
  });
});

describe("moments", () => {
  it("unwraps only finished phases", () => {
    expect(momentState("done", false)).toBe("unwrap");
    expect(momentState("done", true)).toBe("open");
    expect(momentState("current", true)).toBe("progress");
    expect(momentState("next", false)).toBe("sealed");
  });
  it("counts opened and ready gifts", () => {
    const list = phases.map((p) => ({ phaseId: p.id, status: p.status }));
    expect(openedCount(list, [])).toEqual({ opened: 0, ready: 2, total: 4 });
    // Opening a sealed phase id doesn't count.
    expect(openedCount(list, ["p1", "p4"])).toEqual({ opened: 1, ready: 1, total: 4 });
  });
});

describe("welcome store", () => {
  it("remembers the page, then the finish, per client", () => {
    welcome.setPage("asha", 3);
    expect(welcomeOf(welcomeStore.get(), "asha")).toMatchObject({ opened: false, page: 3 });
    welcome.finish("asha", "2026-12-02T10:14:00.000Z");
    welcome.finish("asha", "2026-12-09T08:00:00.000Z");
    expect(welcomeOf(welcomeStore.get(), "asha")).toMatchObject({ opened: true, page: 0, openedAt: "2026-12-02T10:14:00.000Z" });
    expect(welcomeOf(welcomeStore.get(), "meera").opened).toBe(false);
  });
  it("unwraps a moment once", () => {
    welcome.unwrap("asha", "p1");
    welcome.unwrap("asha", "p1");
    expect(welcomeOf(welcomeStore.get(), "asha").moments).toEqual(["p1"]);
  });
});
