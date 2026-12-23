import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

// Google sign-in that returns to quicklee.pro, not to Supabase's address (so Google's account
// picker says quicklee.pro). Quicklee sends the person to Google, swaps the code for Google's ID
// token here on the server, and Supabase checks that token (signInWithIdToken). Uses the same OAuth
// client as Calendar (GOOGLE_OAUTH_CLIENT_ID/SECRET); Supabase's Google provider must list that
// client ID. Without the two variables, sign-in falls back to Supabase's own Google redirect.

export const GOOGLE_COOKIE = "quicklee-google";
export const GOOGLE_PATH = "/auth/google";

export type GoogleTicket = { state: string; nonce: string; verifier: string; area: "workspace" | "admin"; next: string };

const b64url = (b: Buffer) => b.toString("base64url");
const sha256 = (s: string) => createHash("sha256").update(s).digest();

export const ownGoogleSignIn = () =>
  !!process.env["GOOGLE_OAUTH_CLIENT_ID"] && !!process.env["GOOGLE_OAUTH_CLIENT_SECRET"];

export function newTicket(area: GoogleTicket["area"], next: string): GoogleTicket {
  return { state: b64url(randomBytes(24)), nonce: b64url(randomBytes(24)), verifier: b64url(randomBytes(48)), area, next };
}

/** Google gets the nonce hashed (sha256, hex); Supabase gets it raw and compares the hash. */
export function googleAuthUrl(t: GoogleTicket, redirectUri: string) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env["GOOGLE_OAUTH_CLIENT_ID"] ?? "",
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: t.state,
    nonce: sha256(t.nonce).toString("hex"),
    code_challenge: b64url(sha256(t.verifier)),
    code_challenge_method: "S256",
    // The admin account is often not the Google account in use, so let them pick.
    ...(t.area === "admin" ? { prompt: "select_account" } : {}),
  }).toString();
  return url.href;
}

export function readTicket(raw: string | undefined): GoogleTicket | null {
  if (!raw) return null;
  try {
    const t = JSON.parse(raw) as Partial<GoogleTicket>;
    if (typeof t.state !== "string" || typeof t.nonce !== "string" || typeof t.verifier !== "string" || typeof t.next !== "string") return null;
    if (t.area !== "workspace" && t.area !== "admin") return null;
    return t as GoogleTicket;
  } catch {
    return null;
  }
}

export function sameState(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Swaps Google's one-time code for its ID token (server to server, with the client secret). */
export async function googleIdToken(code: string, t: GoogleTicket, redirectUri: string): Promise<string | null> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env["GOOGLE_OAUTH_CLIENT_ID"] ?? "",
      client_secret: process.env["GOOGLE_OAUTH_CLIENT_SECRET"] ?? "",
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
      code_verifier: t.verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    console.warn("[auth] google token exchange failed", res.status);
    return null;
  }
  const body = (await res.json()) as { id_token?: unknown };
  return typeof body.id_token === "string" ? body.id_token : null;
}
