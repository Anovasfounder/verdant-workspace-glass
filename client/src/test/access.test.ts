import { describe, expect, it } from "bun:test";
import { canManageTeam, canSee, defaultSections, visibleProjects } from "@/lib/access";
import { seedMembers } from "@/data/demo/records";

const owner = seedMembers[0]!;
const dev = seedMembers.find((m) => m.role === "developer")!;
const finance = seedMembers.find((m) => m.role === "finance")!;
const projects = [{ id: "p1" }, { id: "p2" }, { id: "p3" }];

describe("access", () => {
  it("lets a solo freelancer see every section except Team", () => {
    expect(canSee(null, "money")).toBe(true);
    expect(canSee(null, "team")).toBe(false);
  });
  it("gives owners everything, including Team", () => {
    expect(canSee(owner, "team")).toBe(true);
    expect(canManageTeam(owner)).toBe(true);
  });
  it("limits a developer to their role's sections", () => {
    expect(canSee(dev, "projects")).toBe(true);
    expect(canSee(dev, "money")).toBe(false);
    expect(canSee(dev, "team")).toBe(false);
    expect(canSee(dev, "home")).toBe(true);
  });
  it("shows only assigned projects unless the role sees all", () => {
    expect(visibleProjects(dev, projects).map((p) => p.id)).toEqual(dev.projects);
    expect(visibleProjects(finance, projects)).toHaveLength(3);
    expect(visibleProjects(null, projects)).toHaveLength(3);
  });
  it("returns a copy of the role defaults", () => {
    const a = defaultSections("sales");
    a.push("money");
    expect(defaultSections("sales")).not.toContain("money");
  });
});
