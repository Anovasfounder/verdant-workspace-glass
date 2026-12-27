"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { endSession, serverAuth } from "@/lib/auth-server";
import { adminDestination, afterLogin, sessionFromUser } from "@/lib/identity";
import { retryMessage } from "@/lib/rate-limit";
import { limit } from "@/server/rate-limit-shared";
import type { AuthArea } from "@/lib/supabase";
import { authenticatorName, cleanCode, isAal2, MAX_AUTHENTICATORS, readyFactors, TWO_FACTOR_FLAG } from "@/lib/two-factor";
import { markTwoFactor } from "@/server/two-factor";

/**
 * Two-step sign-in (src/lib/two-factor.ts). Everything runs on the server with the session cookie
 * of one area (workspace or /admin); the browser only ever sends a 6-digit code. Supabase keeps the
 * authenticator secrets and checks the codes; Quicklee never stores them.
 */
const areaSchema = z.enum(["workspace", "admin"]);
const idSchema = z.uuid();
const wrongCode = "That code didn’t work. Check the time on your phone is set automatically, then try the newest code.";

export type Authenticator = { id: string; name: string; added: string };
export type TwoFactorStatus = { on: boolean; authenticators: Authenticator[]; level: "aal1" | "aal2" };

/** 10 codes per 10 minutes per account, on top of Supabase's own limits. */
async function tooMany(userId: string) {
  const v = await limit(`2fa:${userId}`, { limit: 10, windowMs: 10 * 60_000 });
  return v.ok ? null : retryMessage(v.retryAfterMs);
}

async function session(area: unknown) {
  const a = areaSchema.safeParse(area);
  if (!a.success) return null;
  const auth = await serverAuth(true, a.data as AuthArea);
  if (!auth) return null;
  const { data } = await auth.auth.getUser();
  if (!data.user || data.user.is_anonymous) return null;
  const aal = (await auth.auth.getClaims())?.data?.claims?.aal;
  return { auth, user: data.user, area: a.data as AuthArea, aal2: isAal2(aal) };
}

/** Tries the code against each of the account's authenticators (each app has its own secret). */
async function check(auth: NonNullable<Awaited<ReturnType<typeof session>>>["auth"], factors: { id: string }[], code: string) {
  for (const f of factors) {
    const { error } = await auth.auth.mfa.challengeAndVerify({ factorId: f.id, code });
    if (!error) return true;
  }
  return false;
}

/**
 * Sign-in, second step: the code from the authenticator app. On success the session is aal2 and
 * the browser goes on to where it was heading (`stay`: the page reloads itself, e.g. a password reset).
 */
export async function verifySignInCode(area: unknown, code: unknown, next: unknown, stay = false): Promise<{ error: string } | { error: null }> {
  const s = await session(area);
  if (!s) return { error: "Your sign-in expired. Sign in again." };
  const digits = cleanCode(code);
  if (!digits) return { error: "Enter the 6-digit code from your authenticator app." };
  const busy = await tooMany(s.user.id);
  if (busy) return { error: busy };
  const factors = readyFactors(s.user.factors);
  if (!s.aal2 && !(await check(s.auth, factors, digits))) return { error: wrongCode };
  // Keep the flag in step: on whenever an authenticator is set up (also one added outside Quicklee).
  if (factors.length && s.user.app_metadata?.[TWO_FACTOR_FLAG] !== true && (await markTwoFactor(s.user.id, true))) await s.auth.auth.refreshSession();
  if (stay) return { error: null };
  redirect(s.area === "admin" ? adminDestination(next) : afterLogin(sessionFromUser(s.user).kind, typeof next === "string" ? next : ""));
}

/** Leaves a sign-in that is waiting for its code. */
export async function cancelSignInCode(area: unknown) {
  const a = areaSchema.safeParse(area);
  if (a.success) await endSession(a.data);
  return { error: null };
}

/** Settings → Security: is 2FA on, and which authenticator apps. Only for a fully signed-in session. */
export async function twoFactorStatus(area: unknown = "workspace"): Promise<TwoFactorStatus | null> {
  const s = await session(area);
  if (!s) return null;
  const factors = readyFactors(s.user.factors);
  if (factors.length && !s.aal2) return null;
  return {
    on: factors.length > 0,
    level: s.aal2 ? "aal2" : "aal1",
    authenticators: factors.map((f) => ({ id: f.id, name: f.friendly_name ?? "Authenticator", added: f.created_at })),
  };
}

/** Starts adding an authenticator: Supabase makes the secret and the QR code. */
export async function startTwoFactor(area: unknown = "workspace"): Promise<{ error: string } | { error: null; factorId: string; qr: string; secret: string }> {
  const s = await session(area);
  if (!s) return { error: "Your session ended. Sign in again." };
  const all = s.user.factors ?? [];
  const ready = readyFactors(all);
  if (ready.length && !s.aal2) return { error: "Enter your current code first." };
  if (ready.length >= MAX_AUTHENTICATORS) return { error: `You can add up to ${MAX_AUTHENTICATORS} authenticator apps. Remove one first.` };
  // A setup that was never finished blocks a new one with the same name, and is useless anyway.
  for (const f of all) if (f.status !== "verified") await s.auth.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await s.auth.auth.mfa.enroll({
    factorType: "totp",
    issuer: "Quicklee",
    friendlyName: authenticatorName(new Date(), ready.map((f) => f.friendly_name ?? "")),
  });
  if (error || !data) {
    console.warn("[2fa] enroll", error?.code, error?.status);
    return { error: "Couldn’t start setting up 2FA. Try again." };
  }
  return { error: null, factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

/**
 * Finishes adding an authenticator with its first code. Turns 2FA on (the flag the server checks)
 * and signs out every other browser, so a password someone else knows stops working there.
 */
export async function confirmTwoFactor(area: unknown, factorId: unknown, code: unknown): Promise<{ error: string } | { error: null }> {
  const s = await session(area);
  if (!s) return { error: "Your session ended. Sign in again." };
  const id = idSchema.safeParse(factorId), digits = cleanCode(code);
  if (!id.success) return { error: "Start again." };
  if (!digits) return { error: "Enter the 6-digit code your app shows." };
  const busy = await tooMany(s.user.id);
  if (busy) return { error: busy };
  const { error } = await s.auth.auth.mfa.challengeAndVerify({ factorId: id.data, code: digits });
  if (error) return { error: wrongCode };
  if (!(await markTwoFactor(s.user.id, true))) {
    // Without the flag the server can't enforce it, so don't leave a half-on 2FA behind.
    await s.auth.auth.mfa.unenroll({ factorId: id.data });
    return { error: "Couldn’t turn on 2FA on this server. Please contact support." };
  }
  await s.auth.auth.signOut({ scope: "others" });
  await s.auth.auth.refreshSession();
  return { error: null };
}

/** Removes one authenticator, after a current code. Removing the last one turns 2FA off. */
export async function removeTwoFactor(area: unknown, factorId: unknown, code: unknown): Promise<{ error: string } | { error: null; on: boolean }> {
  const s = await session(area);
  if (!s) return { error: "Your session ended. Sign in again." };
  const id = idSchema.safeParse(factorId), digits = cleanCode(code);
  if (!id.success) return { error: "Pick the authenticator to remove." };
  if (!digits) return { error: "Enter a current 6-digit code." };
  const busy = await tooMany(s.user.id);
  if (busy) return { error: busy };
  const factors = readyFactors(s.user.factors);
  if (s.area === "admin" && factors.length <= 1) return { error: "The founder console always needs 2FA. Add another app before removing this one." };
  if (!factors.some((f) => f.id === id.data)) return { error: "That authenticator isn’t on your account." };
  if (!(await check(s.auth, factors, digits))) return { error: wrongCode };
  const { error } = await s.auth.auth.mfa.unenroll({ factorId: id.data });
  if (error) return { error: "Couldn’t remove it. Try again." };
  const left = factors.length - 1;
  if (!left) await markTwoFactor(s.user.id, false);
  await s.auth.auth.refreshSession();
  return { error: null, on: left > 0 };
}
