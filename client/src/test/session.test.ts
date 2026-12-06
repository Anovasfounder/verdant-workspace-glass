import { describe, expect, it } from "bun:test";
import type { User } from "@supabase/supabase-js";
import { actorOf } from "@/lib/session";
import { afterLogin, googleWorkspaceSetupPath, needsGoogleWorkspaceSetup, portalDestination, sessionFromUser } from "@/lib/identity";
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
