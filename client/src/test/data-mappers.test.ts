import { describe, expect, it } from "bun:test";
import { currentProjectOf, toClient, toMember, toProject, type ProjectRow } from "@/db/mappers";
import { canAssignProjectTeam, canCreateProject, canDeleteProject, canEditProject } from "@/lib/access";
import { dayMonth, monthYear, timeAgo } from "@/lib/dates";

const row: ProjectRow = {
  id: "p-1", clientId: "c-1", clientName: "Asha Foods", name: "Online store", type: "E-commerce", status: "active", stage: "Design",
  progress: 40, priority: "high", startDate: null, dueDate: "2026-12-12", brief: "", deliverables: ["Store"], links: [], tags: [],
  commitments: { revisions: 3, revisionsUsed: 1, extraRevisionRate: 2500, responseHours: 24, supportDays: 14, channel: "Email only", meetings: "Weekly call" },
  quote: { items: [], gst: true, discount: 0 }, milestones: [], paymentTerms: "Net 7", files: [], leadMemberId: null, version: 3,
  archivedAt: null, createdAt: new Date("2026-11-02T10:00:00Z"), team: null, requirements: null,
};

describe("database rows to portal shapes", () => {
  it("maps a project, filling display dates and empty lists", () => {
    const p = toProject(row);
    expect(p.client).toBe("Asha Foods");
    expect(p.due).toBe("12 Dec");
    expect(p.dueDate).toBe("2026-12-12");
    expect(p.start).toBe("2 Nov"); // no start date: falls back to when it was created
    expect(p.team).toEqual([]);
    expect(p.requirements).toEqual([]);
    expect(p.version).toBe(3);
    expect(p.archived).toBe(false);
    expect(toProject({ ...row, archivedAt: "2026-12-01T00:00:00Z" }).archived).toBe(true);
  });
  it("maps a client, turning numeric strings into numbers and times into words", () => {
    const now = new Date("2026-12-07T12:00:00Z");
    const c = toClient({
      id: "c-1", name: "Asha", company: "Asha Foods", email: "", phone: "", city: "", status: "active", tint: "mint", since: "Dec 2026",
      billed: "125000.00", outstanding: "0", contacts: [], tags: [], notes: "", chat: [], details: null, portal: null,
      updates: [{ id: "u1", text: "Project started", kind: "project", at: "2026-12-07T11:58:30Z" }],
    }, now);
    expect(c.billed).toBe(125000);
    expect(c.updates[0]?.time).toBe("1 min ago");
    expect("portal" in c).toBe(false);
  });
  it("maps a member with their project ids", () => {
    const m = toMember({ id: "m-1", name: "Priya", email: "p@x.in", role: "designer", title: "Designer", sections: ["home"], status: "active", tint: "rose", joinedAt: "2025-01-14", projects: ["p-1"] });
    expect(m.joined).toBe("Jan 2025");
    expect(m.projects).toEqual(["p-1"]);
  });
  it("works out a client's current project from the list", () => {
    const done = { ...toProject(row), id: "p-0", status: "completed" as const };
    const live = toProject(row);
    expect(currentProjectOf("c-1", [done, live])?.name).toBe("Online store");
    expect(currentProjectOf("c-1", [{ ...live, archived: true }])).toBeUndefined();
    expect(currentProjectOf("c-2", [live])).toBeUndefined();
  });
});

describe("project permissions (mirror the database policies)", () => {
  const as = (role: "owner" | "admin" | "manager" | "designer" | "finance", id = "m-1") => ({ id, role });
  it("lets freelancers, owners, admins and managers create and edit", () => {
    for (const v of [null, as("owner"), as("admin"), as("manager")]) {
      expect(canCreateProject(v)).toBe(true);
      expect(canEditProject(v, { lead: null })).toBe(true);
      expect(canAssignProjectTeam(v)).toBe(true);
    }
  });
  it("lets a designer edit only the projects they lead", () => {
    expect(canCreateProject(as("designer"))).toBe(false);
    expect(canEditProject(as("designer"), { lead: "m-1" })).toBe(true);
    expect(canEditProject(as("designer"), { lead: "m-2" })).toBe(false);
    expect(canAssignProjectTeam(as("designer"))).toBe(false);
  });
  it("keeps delete for freelancers, owners and admins", () => {
    expect(canDeleteProject(null)).toBe(true);
    expect(canDeleteProject(as("admin"))).toBe(true);
    expect(canDeleteProject(as("manager"))).toBe(false);
    expect(canDeleteProject(as("finance"))).toBe(false);
  });
});

describe("date display", () => {
  it("formats ISO dates", () => {
    expect(dayMonth("2026-12-05")).toBe("5 Dec");
    expect(dayMonth(null)).toBe("");
    expect(monthYear("2027-03-01")).toBe("Mar 2027");
  });
  it("says how long ago", () => {
    const now = new Date("2026-12-07T12:00:00Z");
    expect(timeAgo("2026-12-07T11:59:50Z", now)).toBe("Just now");
    expect(timeAgo("2026-12-07T09:00:00Z", now)).toBe("3 h ago");
    expect(timeAgo("2026-12-06T09:00:00Z", now)).toBe("Yesterday");
    expect(timeAgo("2026-11-20T09:00:00Z", now)).toBe("20 Nov");
  });
});
