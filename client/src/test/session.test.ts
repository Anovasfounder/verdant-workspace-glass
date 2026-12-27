import { describe, expect, it } from "bun:test";
import type { User } from "@supabase/supabase-js";
import { actorOf } from "@/lib/session";
import { adminDestination, afterLogin, googleWorkspaceSetupPath, isGiftPath, isJoinPath, needsGoogleWorkspaceSetup, portalDestination, sessionFromUser, withMembership } from "@/lib/identity";
import { isSessionCookie } from "@/lib/supabase";
import { persisted, setAccountScope } from "@/lib/store";
import { GSTIN_RE, PAN_RE } from "@/components/portal/ClientForm";
import { seedMembers } from "@/data/demo/records";

const user: User = {
  id: "auth-id",
  aud: "authenticated",
  email: "rohan@arjunstudio.in",
  created_at: "2026-01-01",
  app_metadata: {},
  user_metadata: {},
};

describe("authenticated identity", () => {
  it("never grants workspace membership based on a sample member's email", () => {
    const session = sessionFromUser(user);
    expect(session).toMatchObject({ accountId: "auth-id", kind: "freelancer", userId: null });
    expect(actorOf(session, seedMembers)).toBeNull();
  });

  it("restores agency setup and keeps member preview within the agency", () => {
    const session = sessionFromUser({
      ...user,
      user_metadata: { full_name: "Zoya Khan", workspace_kind: "agency", workspace_name: "Zoya Studio", team_size: "2–5", services: ["Development"] },
    });
    expect(session).toMatchObject({ kind: "agency", name: "Zoya Khan", workspace: "Zoya Studio", services: ["Development"] });
    expect(actorOf(session, seedMembers)?.role).toBe("owner");
    expect(actorOf({ ...session, actingAs: "m-sana" }, seedMembers)?.role).toBe("designer");
  });

  it("accepts client assignment only from admin app metadata", () => {
    const profile = { ...user, user_metadata: { workspace_kind: "client", quicklee_client_id: "asha" } };
    expect(sessionFromUser(profile).kind).toBe("freelancer");
    expect(sessionFromUser({ ...profile, app_metadata: { quicklee_client_id: "asha", quicklee_company: "Asha Foods" } }))
      .toMatchObject({ kind: "client", clientId: "asha", workspace: "Asha Foods" });
  });

  it("requires workspace setup for new and previously defaulted Google accounts", () => {
    const googleUser = { ...user, app_metadata: { provider: "google" }, user_metadata: { full_name: "Zoya Khan" } };
    expect(needsGoogleWorkspaceSetup(googleUser)).toBe(true);
    expect(needsGoogleWorkspaceSetup({ ...googleUser, app_metadata: { provider: "email", providers: ["email", "google"] } })).toBe(true);
    expect(needsGoogleWorkspaceSetup({ ...googleUser, user_metadata: { workspace_kind: "agency", workspace_name: "Zoya Studio" } })).toBe(false);
    expect(needsGoogleWorkspaceSetup({ ...googleUser, app_metadata: { provider: "google", quicklee_client_id: "asha" } })).toBe(false);
    expect(needsGoogleWorkspaceSetup(user)).toBe(false);
  });

  it("lets invited Google teammates skip workspace setup", () => {
    const googleUser = { ...user, app_metadata: { provider: "google" }, user_metadata: { full_name: "Mo", joined_team: true } };
    expect(needsGoogleWorkspaceSetup(googleUser)).toBe(false);
    expect(needsGoogleWorkspaceSetup({ ...googleUser, user_metadata: { full_name: "Mo", joined_team: "true" } })).toBe(true);
  });

  it("returns to a teammate invite after sign-in, never for client logins", () => {
    const join = `/join/${"a".repeat(43)}`;
    expect(isJoinPath(join)).toBe(true);
    expect(afterLogin("freelancer", join)).toBe(join);
    expect(afterLogin("agency", join)).toBe(join);
    expect(afterLogin("client", join)).toBe("/client");
    for (const bad of [`/join/${"a".repeat(42)}`, `/join/${"a".repeat(43)}/x`, `//join/${"a".repeat(43)}`, `/join/${"a".repeat(40)}%2F..`]) {
      expect(isJoinPath(bad)).toBe(false);
      expect(afterLogin("freelancer", bad)).toBe("/");
    }
  });

  it("returns to a gift link after sign-in or workspace setup, never for client logins", () => {
    const gift = `/gift/${"b".repeat(43)}`;
    expect(isGiftPath(gift)).toBe(true);
    expect(afterLogin("freelancer", gift)).toBe(gift);
    expect(afterLogin("client", gift)).toBe("/client");
    expect(googleWorkspaceSetupPath(gift)).toBe(`/signup/workspace?next=${encodeURIComponent(gift)}`);
    for (const bad of [`/gift/${"b".repeat(42)}`, `/gift/${"b".repeat(43)}/x`, `https://evil.example/gift/${"b".repeat(43)}`]) {
      expect(isGiftPath(bad)).toBe(false);
      expect(afterLogin("freelancer", bad)).toBe("/");
    }
  });

  it("makes a joined teammate act as their own member in the studio", () => {
    const session = sessionFromUser({ ...user, user_metadata: { full_name: "Mo Ali", joined_team: true } });
    expect(withMembership(session, null)).toBe(session);
    expect(withMembership(session, { memberId: "owner", studio: "Mo Studio", owner: true })).toBe(session);
    const mate = withMembership(session, { memberId: "m-mo", studio: "Cara Studio", owner: false });
    expect(mate).toMatchObject({ kind: "agency", userId: "m-mo", workspace: "Cara Studio", name: "Mo Ali" });
    expect(actorOf(mate, [...seedMembers, { ...seedMembers[1]!, id: "m-mo", role: "designer" }])?.id).toBe("m-mo");
    const client = sessionFromUser({ ...user, app_metadata: { quicklee_client_id: "asha" } });
    expect(withMembership(client, { memberId: "m-mo", studio: "X", owner: false })).toBe(client);
  });

  it("resumes only valid portal destinations after Google workspace setup", () => {
    expect(googleWorkspaceSetupPath("/?sheet=leads")).toBe("/signup/workspace?next=%2F%3Fsheet%3Dleads");
    expect(googleWorkspaceSetupPath("//example.com")).toBe("/signup/workspace?next=%2F");
  });

  it("restores valid sheet links and blocks external or unauthorized destinations", () => {
    expect(afterLogin("agency", "/?sheet=leads")).toBe("/?sheet=leads");
    expect(afterLogin("client", "/client?sheet=payments")).toBe("/client?sheet=payments");
    expect(afterLogin("client", "/?sheet=leads")).toBe("/client");
    for (const next of ["//example.com", "/\\example.com", "https://example.com", "/client?sheet=x&next=//example.com", "/login"]) {
      expect(afterLogin("freelancer", next)).toBe("/");
    }
    expect(portalDestination("/client", { sheet: ["documents", "payments"] })).toBe("/client");
  });

  it("never lets a hostile next leave the site, on any sign-in path", () => {
    const hostile: unknown[] = [
      "//evil.example", "///evil.example", "/\\evil.example", "\\\\evil.example", "/%2F%2Fevil.example", "%2F%2Fevil.example",
      " //evil.example", "\t/evil.example", "/\n/evil.example", "/?sheet=leads\n", "/?sheet=leads#@evil.example", "/?sheet=LEADS",
      "/?sheet=leads@evil.example", "https:/evil.example", "javascript:alert(1)", "data:text/html,x", "/client/../admin",
      `/join/${"a".repeat(43)}?next=//evil.example`, `/gift/${"b".repeat(43)}#//evil.example`, "", null, undefined, 42, ["/"], { next: "/" },
    ];
    for (const next of hostile) {
      for (const kind of ["freelancer", "agency", "client"] as const) {
        expect(["/", "/client"]).toContain(afterLogin(kind, next as string));
      }
      expect(adminDestination(next)).toBe("/admin");
    }
    for (const next of ["https://evil.example/admin?sheet=leads", "//evil.example/admin?sheet=leads", "/admin?sheet=leads&x=//evil", "/admin?sheet=leads#//evil", "/admin?sheet=lea ds"]) {
      expect(adminDestination(next)).toBe("/admin");
    }
    expect(adminDestination("/admin?sheet=workspaces")).toBe("/admin?sheet=workspaces");
  });

  it("keeps the founder console and the workspace apart", () => {
    // Workspace sign-in never leads to /admin, and admin sign-in never leads anywhere else.
    expect(afterLogin("freelancer", "/admin")).toBe("/");
    expect(adminDestination("/admin?sheet=queries")).toBe("/admin?sheet=queries");
    for (const next of ["", "/", "/client", "//example.com", "/admin/x", "/admin?sheet=../x", null]) expect(adminDestination(next)).toBe("/admin");
    expect(isSessionCookie("admin", "ql-admin-auth.1")).toBe(true);
    expect(isSessionCookie("admin", "sb-abc-auth-token")).toBe(false);
    expect(isSessionCookie("workspace", "sb-abc-auth-token.0")).toBe(true);
    expect(isSessionCookie("workspace", "ql-admin-auth")).toBe(false);
  });

  it("keeps legacy demo state and each account's browser records independent", () => {
    const records = persisted("test-account-scope", ["seed"]);
    records.set(["legacy"]);
    try {
      setAccountScope("first");
      expect(records.get()).toEqual(["seed"]);
      records.set(["first account"]);
      setAccountScope("second");
      expect(records.get()).toEqual(["seed"]);
      records.set(["second account"]);
      setAccountScope("first");
      expect(records.get()).toEqual(["first account"]);
    } finally {
      setAccountScope("");
    }
    expect(records.get()).toEqual(["legacy"]);
  });
});

describe("client form checks", () => {
  it("validates GSTIN and PAN", () => {
    expect(GSTIN_RE.test("27ABCDE1234F1Z5")).toBe(true);
    expect(GSTIN_RE.test("27ABCDE1234F1X5")).toBe(false);
    expect(PAN_RE.test("ABCDE1234F")).toBe(true);
    expect(PAN_RE.test("ABCD1234F")).toBe(false);
  });
});
