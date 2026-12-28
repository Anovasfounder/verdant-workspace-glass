import "server-only";
import { sql } from "drizzle-orm";
import { createHmac, timingSafeEqual } from "node:crypto";
import { asDevice, asUser } from "@/db/client";

// Google (Calendar + Meet) and Zoom connections, each user's own. The browser never sees a
// token: the callback route stores them encrypted (AES-GCM, QUICKLEE_TOKEN_KEY) through
// app.oauth_put, and meeting actions read them back through app.oauth_get (drizzle/0016).

export type Provider = "google" | "zoom";
export const providers: Provider[] = ["google", "zoom"];
export const isProvider = (p: unknown): p is Provider => p === "google" || p === "zoom";

interface ProviderConfig {
  authorize: string;
  token: string;
  revoke: string;
  scope: string;
  clientId: string | undefined;
  clientSecret: string | undefined;
  /** Extra query parameters on the sign-in page. */
  extra: Record<string, string>;
}

function config(p: Provider): ProviderConfig {
  return p === "google"
    ? {
        authorize: "https://accounts.google.com/o/oauth2/v2/auth",
        token: "https://oauth2.googleapis.com/token",
        revoke: "https://oauth2.googleapis.com/revoke",
        scope: "openid email https://www.googleapis.com/auth/calendar.events",
        clientId: process.env["GOOGLE_OAUTH_CLIENT_ID"],
        clientSecret: process.env["GOOGLE_OAUTH_CLIENT_SECRET"],
        // offline + consent: Google returns a refresh token every time, so meetings work for months.
        extra: { access_type: "offline", prompt: "consent", include_granted_scopes: "true" },
      }
    : {
        authorize: "https://zoom.us/oauth/authorize",
        token: "https://zoom.us/oauth/token",
        revoke: "https://zoom.us/oauth/revoke",
        scope: "",
        clientId: process.env["ZOOM_CLIENT_ID"],
        clientSecret: process.env["ZOOM_CLIENT_SECRET"],
        extra: {},
      };
}

/** Which providers this deployment can connect (their keys are set). */
export function configured(): Record<Provider, boolean> {
  const ready = (p: Provider) => !!(config(p).clientId && config(p).clientSecret && tokenKeyRaw());
  return { google: ready("google"), zoom: ready("zoom") };
}

export function siteOrigin(fallback: string) {
  return (process.env["QUICKLEE_SITE_URL"] || fallback).replace(/\/+$/, "");
}
export const redirectUri = (p: Provider, origin: string) => `${origin}/api/connect/${p}/callback`;

/* ---------------- PKCE + state ---------------- */

const b64url = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64url");
export const randomToken = (n = 32) => b64url(crypto.getRandomValues(new Uint8Array(n)));
export async function challenge(verifier: string) {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
}

export function authorizeUrl(p: Provider, origin: string, state: string, codeChallenge: string) {
  const c = config(p);
  const u = new URL(c.authorize);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("client_id", c.clientId ?? "");
  u.searchParams.set("redirect_uri", redirectUri(p, origin));
  u.searchParams.set("state", state);
  u.searchParams.set("code_challenge", codeChallenge);
  u.searchParams.set("code_challenge_method", "S256");
  if (c.scope) u.searchParams.set("scope", c.scope);
  for (const [k, v] of Object.entries(c.extra)) u.searchParams.set(k, v);
  return u.toString();
}

/* ---------------- encryption at rest ---------------- */

function tokenKeyRaw() {
  const raw = process.env["QUICKLEE_TOKEN_KEY"];
  if (!raw) return null;
  const bytes = Buffer.from(raw, "base64");
  return bytes.length === 32 ? bytes : null;
}
let keyPromise: Promise<CryptoKey> | null = null;
function tokenKey() {
  const raw = tokenKeyRaw();
  if (!raw) throw new Error("QUICKLEE_TOKEN_KEY must be 32 bytes, base64");
  keyPromise ??= crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
  return keyPromise;
}
async function seal(value: unknown) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await tokenKey(), new TextEncoder().encode(JSON.stringify(value)));
  return `v1.${b64url(iv)}.${b64url(new Uint8Array(ct))}`;
}
async function open<T>(sealed: string): Promise<T> {
  const [v, iv, ct] = sealed.split(".");
  if (v !== "v1" || !iv || !ct) throw new Error("bad token box");
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: Buffer.from(iv, "base64url") }, await tokenKey(), Buffer.from(ct, "base64url"));
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}

/* ---------------- tokens ---------------- */

interface Tokens { access: string; refresh: string | null; expires: number }

async function tokenRequest(p: Provider, body: Record<string, string>): Promise<Tokens & { raw: Record<string, unknown> }> {
  const c = config(p);
  if (!c.clientId || !c.clientSecret) throw new OAuthError("not_configured");
  const form = new URLSearchParams(body);
  const headers: Record<string, string> = { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" };
  if (p === "zoom") headers["Authorization"] = `Basic ${Buffer.from(`${c.clientId}:${c.clientSecret}`).toString("base64")}`;
  else { form.set("client_id", c.clientId); form.set("client_secret", c.clientSecret); }
  const res = await fetch(c.token, { method: "POST", headers, body: form, cache: "no-store" });
  const raw = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || typeof raw["access_token"] !== "string") {
    throw new OAuthError(raw["error"] === "invalid_grant" ? "expired" : "token_failed");
  }
  return {
    access: raw["access_token"] as string,
    refresh: typeof raw["refresh_token"] === "string" ? (raw["refresh_token"] as string) : null,
    expires: Date.now() + (Number(raw["expires_in"]) || 3600) * 1000,
    raw,
  };
}

export class OAuthError extends Error {
  constructor(readonly kind: "not_configured" | "not_connected" | "expired" | "token_failed" | "api_failed") { super(kind); }
}

/** Finishes a sign-in: swaps the code for tokens, finds the account's email, stores both. */
export async function completeConnection(userId: string, p: Provider, code: string, verifier: string, origin: string) {
  const t = await tokenRequest(p, { grant_type: "authorization_code", code, redirect_uri: redirectUri(p, origin), code_verifier: verifier });
  if (!t.refresh) throw new OAuthError("token_failed");
  const { account, ext } = await accountOf(p, t);
  const sealed = await seal({ access: t.access, refresh: t.refresh, expires: t.expires });
  await asUser(userId, (d) => ext
    ? [d.execute(sql`select app.oauth_put(${p}, ${account}, ${sealed}, true)`), d.execute(sql`select app.oauth_set_ext(${p}, ${ext})`)] as const
    : [d.execute(sql`select app.oauth_put(${p}, ${account}, ${sealed}, true)`)] as const)
    .catch(() => { throw new OAuthError("token_failed"); });
  return account;
}

async function accountOf(p: Provider, t: Tokens & { raw: Record<string, unknown> }): Promise<{ account: string; ext?: string }> {
  if (p === "google") {
    // The id_token came straight from Google's token endpoint over TLS, so its payload can be read as is.
    const idToken = t.raw["id_token"];
    if (typeof idToken === "string") {
      const payload = JSON.parse(Buffer.from(idToken.split(".")[1] ?? "", "base64url").toString() || "{}") as { email?: string };
      if (payload.email) return { account: payload.email.slice(0, 320) };
    }
    return { account: "Google account" };
  }
  const res = await fetch("https://api.zoom.us/v2/users/me", { headers: { Authorization: `Bearer ${t.access}` }, cache: "no-store" });
  const me = (await res.json().catch(() => ({}))) as { email?: string; id?: unknown };
  // The Zoom user id lets Zoom's "app removed" call find this connection (/api/zoom/webhook).
  return { account: (me.email ?? "Zoom account").slice(0, 320), ...(typeof me.id === "string" && me.id ? { ext: me.id } : {}) };
}

/** A working access token for this user's connection, refreshed (and saved) when it is about to expire. */
export async function accessToken(userId: string, p: Provider): Promise<{ token: string; account: string }> {
  const [r] = await asUser(userId, (d) => [d.execute(sql`select account, secret from app.oauth_get(${p})`)] as const);
  const row = r.rows[0] as { account: string | null; secret: string | null } | undefined;
  if (!row?.secret || !row.account) throw new OAuthError("not_connected");
  const saved = await open<Tokens>(row.secret);
  if (saved.expires - Date.now() > 90_000) return { token: saved.access, account: row.account };
  if (!saved.refresh) throw new OAuthError("expired");
  const fresh = await tokenRequest(p, { grant_type: "refresh_token", refresh_token: saved.refresh });
  // Zoom hands out a new refresh token every time; Google keeps the old one.
  const next: Tokens = { access: fresh.access, refresh: fresh.refresh ?? saved.refresh, expires: fresh.expires };
  const sealed = await seal(next);
  const account = row.account;
  await asUser(userId, (d) => [d.execute(sql`select app.oauth_put(${p}, ${account}, ${sealed}, false)`)] as const).catch(() => {});
  return { token: next.access, account };
}

/** The user's connections: which provider, as which account, since when. */
export async function listConnections(userId: string): Promise<Partial<Record<Provider, { account: string; at: string }>>> {
  const [r] = await asUser(userId, (d) => [d.execute(sql`select app.oauth_list() as list`)] as const);
  return ((r.rows[0] as { list: Partial<Record<Provider, { account: string; at: string }>> } | undefined)?.list) ?? {};
}

/** Disconnects: revokes the grant at the provider (best effort) and forgets the tokens. */
export async function dropConnection(userId: string, p: Provider) {
  try {
    const [r] = await asUser(userId, (d) => [d.execute(sql`select secret from app.oauth_get(${p})`)] as const);
    const secret = (r.rows[0] as { secret: string | null } | undefined)?.secret;
    if (secret) {
      const t = await open<Tokens>(secret);
      const c = config(p);
      const token = t.refresh ?? t.access;
      if (p === "google") await fetch(`${c.revoke}?token=${encodeURIComponent(token)}`, { method: "POST" });
      else if (c.clientId && c.clientSecret) {
        await fetch(`${c.revoke}?token=${encodeURIComponent(token)}`, { method: "POST", headers: { Authorization: `Basic ${Buffer.from(`${c.clientId}:${c.clientSecret}`).toString("base64")}` } });
      }
    }
  } catch { /* revoking is best effort; the tokens are deleted below either way */ }
  await asUser(userId, (d) => [d.execute(sql`select app.oauth_drop(${p})`)] as const);
}

/**
 * Zoom's signed calls (/api/zoom/webhook): header x-zm-signature = "v0=" + HMAC-SHA256 of
 * "v0:<x-zm-request-timestamp>:<body>" with the app's Secret Token; 5 minutes either way.
 */
export function verifyZoom(body: string, timestamp: string | null, signature: string | null, secret: string, now = Date.now()) {
  if (!timestamp || !signature || !/^\d{9,13}$/.test(timestamp)) return false;
  const ms = Number(timestamp) * (timestamp.length > 10 ? 1 : 1000);
  if (Math.abs(now - ms) > 5 * 60_000) return false;
  const want = Buffer.from(`v0=${createHmac("sha256", secret).update(`v0:${timestamp}:${body}`).digest("hex")}`);
  const got = Buffer.from(signature);
  return want.length === got.length && timingSafeEqual(want, got);
}

/** Zoom's check that the address is ours: the plain token, signed with the Secret Token. */
export const zoomChallenge = (plainToken: string, secret: string) =>
  ({ plainToken, encryptedToken: createHmac("sha256", secret).update(plainToken).digest("hex") });

/** Zoom says a user removed Quicklee: delete every connection made with that Zoom user. */
export async function forgetZoomUser(zoomUserId: string) {
  // No user here: the function deletes by Zoom user id only, and only after verifyZoom.
  const [r] = await asDevice((d) => [d.execute(sql`select app.oauth_forget('zoom', ${zoomUserId}) as n`)] as const);
  return Number((r.rows[0] as { n?: number } | undefined)?.n ?? 0);
}
