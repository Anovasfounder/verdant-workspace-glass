import { describe, expect, test, beforeAll } from "bun:test";
import { createHash } from "node:crypto";
import { googleAuthUrl, newTicket, readTicket, sameState } from "@/server/google-signin";

describe("Quicklee's own Google sign-in", () => {
  beforeAll(() => { process.env["GOOGLE_OAUTH_CLIENT_ID"] = "cid.apps.googleusercontent.com"; });

  test("Google is asked to send people back to quicklee.pro, with a hashed nonce and PKCE", () => {
    const t = newTicket("workspace", "/");
    const u = new URL(googleAuthUrl(t, "https://www.quicklee.pro/auth/google"));
    expect(u.origin).toBe("https://accounts.google.com");
    const p = u.searchParams;
    expect(p.get("redirect_uri")).toBe("https://www.quicklee.pro/auth/google");
    expect(p.get("client_id")).toBe("cid.apps.googleusercontent.com");
    expect(p.get("scope")).toBe("openid email profile");
    expect(p.get("state")).toBe(t.state);
    // Supabase hashes the raw nonce (sha256 hex) and compares it with the token's nonce claim.
    expect(p.get("nonce")).toBe(createHash("sha256").update(t.nonce).digest("hex"));
    expect(p.get("code_challenge")).toBe(createHash("sha256").update(t.verifier).digest("base64url"));
    expect(p.get("code_challenge_method")).toBe("S256");
    expect(p.has("prompt")).toBe(false);
  });

  test("the admin sign-in always lets them pick the account", () => {
    const u = new URL(googleAuthUrl(newTicket("admin", "/admin"), "https://www.quicklee.pro/auth/google"));
    expect(u.searchParams.get("prompt")).toBe("select_account");
  });

  test("tickets are fresh each time and only well-formed ones are read back", () => {
    const a = newTicket("workspace", "/"), b = newTicket("workspace", "/");
    expect(a.state).not.toBe(b.state);
    expect(a.nonce).not.toBe(b.nonce);
    expect(readTicket(JSON.stringify(a))).toEqual(a);
    expect(readTicket(undefined)).toBeNull();
    expect(readTicket("not json")).toBeNull();
    expect(readTicket(JSON.stringify({ ...a, area: "root" }))).toBeNull();
    expect(readTicket(JSON.stringify({ ...a, nonce: 1 }))).toBeNull();
  });

  test("state must match exactly", () => {
    expect(sameState("abc", "abc")).toBe(true);
    expect(sameState("abc", "abd")).toBe(false);
    expect(sameState("abc", "abcd")).toBe(false);
  });
});
