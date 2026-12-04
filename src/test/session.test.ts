import { beforeEach, describe, expect, it } from "vitest";
import { actorOf, clientsStore, createWorkspace, demo, membersStore, sessionStore, signInClient, signInWorkspace, signOut, viewAs } from "@/lib/session";
import { GSTIN_RE, PAN_RE, tempPassword } from "@/components/portal/ClientForm";
import { clientProfiles } from "@/data/clients";
import { seedMembers } from "@/data/team";

beforeEach(() => { localStorage.clear(); sessionStore.reset(); membersStore.reset(); clientsStore.reset(); });

describe("session", () => {
  it("signs a member's email into the agency as that member", () => {
    const s = signInWorkspace("rohan@arjunstudio.in");
    expect(s.kind).toBe("agency");
    expect(actorOf(s, seedMembers)?.role).toBe("developer");
  });
  it("signs any other email in as a freelancer", () => {
    expect(signInWorkspace("jane.doe@mail.com")).toMatchObject({ kind: "freelancer", name: "Jane" });
  });
  it("checks client portal credentials", () => {
    expect(signInClient("asha@ashafoods.in", "wrong")).toBeNull();
    expect(signInClient("ASHA@ashafoods.in", "asha2026")?.kind).toBe("client");
  });
  it("lets a newly set-up client sign in", () => {
    clientsStore.set((l) => [{ ...clientProfiles[3]!, id: "x", portal: { enabled: true, email: "ravi@iyerco.com", password: "Cedar-Lotus42!", mustChange: true, twoFactor: false, permissions: ["projects"], status: "invited" } }, ...l]);
    expect(signInClient("ravi@iyerco.com", "Cedar-Lotus42!")?.workspace).toBe("Iyer & Co");
  });
  it("lets the owner view as a member and come back", () => {
    demo.agency();
    viewAs("m-sana");
    expect(actorOf(sessionStore.get(), membersStore.get())?.role).toBe("designer");
    viewAs(null);
    expect(actorOf(sessionStore.get(), membersStore.get())?.role).toBe("owner");
    signOut();
    expect(sessionStore.get()).toBeNull();
  });
  it("creates an agency with invited members on their role's defaults", () => {
    createWorkspace({ name: "Zoya Khan", email: "zoya@studio.in", kind: "agency", workspace: "Zoya Studio", services: [], invites: [{ email: "dev@studio.in", role: "developer" }] });
    const ms = membersStore.get();
    expect(ms[0]).toMatchObject({ id: "owner", name: "Zoya Khan" });
    expect(ms.at(-1)).toMatchObject({ role: "developer", status: "invited" });
    expect(ms.at(-1)!.sections).toContain("projects");
  });
});

describe("client form checks", () => {
  it("validates GSTIN and PAN", () => {
    expect(GSTIN_RE.test("27ABCDE1234F1Z5")).toBe(true);
    expect(GSTIN_RE.test("27ABCDE1234F1X5")).toBe(false);
    expect(PAN_RE.test("ABCDE1234F")).toBe(true);
    expect(PAN_RE.test("ABCD1234F")).toBe(false);
  });
  it("makes temporary passwords of at least 8 characters", () => {
    for (let i = 0; i < 20; i++) expect(tempPassword().length).toBeGreaterThanOrEqual(8);
  });
});
