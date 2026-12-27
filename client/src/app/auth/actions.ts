"use server";

import { MAX_SERVICES, SERVICE_LENGTH } from "@/data/business";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import { adminDestination, afterLogin, isGiftPath, isJoinPath, needsGoogleWorkspaceSetup, sessionFromUser } from "@/lib/identity";
import { authCallbackUrl, endSession, googleReturnUrl, serverAuth } from "@/lib/auth-server";
import { GOOGLE_COOKIE, GOOGLE_PATH, googleAuthUrl, newTicket, ownGoogleSignIn } from "@/server/google-signin";
import { isFounder } from "@/server/founder";
import { accountExists } from "@/server/account-lookup";
import { readyFactors } from "@/lib/two-factor";
import { emailClient, type AuthArea } from "@/lib/supabase";
import { authLimits, retryMessage, type Rule } from "@/lib/rate-limit";
import { forget, limitAll } from "@/server/rate-limit-shared";

const configurationError = { error: "Sign-in is unavailable until Supabase is configured." };
const emailSchema = z.email().max(254);
const newPassword = z.string().min(8).max(256);
const codeSchema = z.string().regex(/^\d{6}$/);

async function clientIp() {
  const list = await headers();
  return list.get("x-forwarded-for")?.split(",")[0]?.trim() || list.get("x-real-ip")?.trim() || "unknown";
}

/** Returns an error result when any limit is exceeded; otherwise records the attempt. */
async function limited(checks: [key: string, rule: Rule][]) {
  const verdict = await limitAll(checks.map(([key, rule]) => ({ key, rule })));
  return verdict.ok ? null : { error: retryMessage(verdict.retryAfterMs) };
}

/** Checks the password and signs this browser in to one area. */
async function passwordSignIn(area: AuthArea, email: string, password: string) {
  if (typeof email !== "string" || typeof password !== "string") return { error: "Enter your email address and password." };
  email = email.trim();
  if (!emailSchema.safeParse(email).success || !password || password.length > 256) {
    return { error: "Enter your email address and password." };
  }
  const ip = await clientIp();
  const account = email.toLowerCase();
  const blocked = await limited([
    [`signin:ip:${ip}`, authLimits.signInPerIp],
    [`signin:account:${ip}:${account}`, authLimits.signInPerAccount],
    [`signin:email:${account}`, authLimits.signInPerEmail],
  ]);
  if (blocked) return blocked;
  const client = await serverAuth(true, area);
  if (!client) return configurationError;
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    if (error?.code === "email_not_confirmed") {
      return { error: "Confirm your email address before signing in. Enter the code we emailed you, or send a new one.", unconfirmed: true };
    }
    return {
      error: error?.code === "invalid_credentials"
        ? "That email and password don’t match."
        : error?.status === 429
          ? "Too many attempts. Please wait a few minutes and try again."
          : "We couldn’t sign you in. Please try again.",
    };
  }
  await forget(`signin:account:${ip}:${account}`);
  return { error: null, user: data.user };
}

export async function signIn(email: string, password: string, next: string) {
  const result = await passwordSignIn("workspace", email, password);
  if (result.error !== null) return result;
  // 2FA on: the screen asks for the authenticator code next (verifySignInCode in ./two-factor.ts).
  if (readyFactors(result.user.factors).length) return { error: null, code: true as const };
  redirect(afterLogin(sessionFromUser(result.user).kind, next));
}

/** Sign-in for /admin. Only accounts in app.founders keep the session; the workspace sign-in isn't touched. */
export async function signInAdmin(email: string, password: string, next: string) {
  const result = await passwordSignIn("admin", email, password);
  if (result.error !== null) {
    return { error: "unconfirmed" in result ? "Confirm this email first: sign in at /login and enter the code we send." : result.error };
  }
  if (!(await isFounder(result.user.id))) {
    await endSession("admin");
    return { error: "This account doesn’t have admin access." };
  }
  redirect(adminDestination(next));
}

const workspaceProfileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  agree: z.literal(true),
  kind: z.enum(["freelancer", "agency"]),
  workspace: z.string().trim().min(2).max(120),
  size: z.string().max(24),
  services: z.array(z.string().trim().min(1).max(SERVICE_LENGTH)).max(MAX_SERVICES),
});

const signupSchema = workspaceProfileSchema.extend({
  email: z.string().trim().pipe(emailSchema),
  password: newPassword,
  /** A gift link to come back to after confirming the email: /gift/<token>. */
  next: z.string().refine(isGiftPath).optional(),
});

function workspaceMetadata(profile: z.infer<typeof workspaceProfileSchema>) {
  return {
    full_name: profile.name,
    workspace_kind: profile.kind,
    workspace_name: profile.workspace,
    services: profile.services,
    ...(profile.kind === "agency" ? { team_size: profile.size } : {}),
  };
}

export async function signUp(input: unknown) {
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) return { error: "Check your account and workspace details. Use at least 8 characters for your password." };
  const ip = await clientIp();
  const blocked = await limited([
    [`signup:ip:${ip}`, authLimits.signUpPerIp],
    [`signup:email:${parsed.data.email.toLowerCase()}`, authLimits.signUpPerEmail],
  ]);
  if (blocked) return blocked;
  const client = await serverAuth(true);
  if (!client) return configurationError;
  const callback = await authCallbackUrl("confirm");
  if (!callback) return configurationError;
  const profile = parsed.data;
  // The confirmation link lands on /auth/callback, which sends them back to the gift.
  if (profile.next) (await cookies()).set("quicklee-auth-next", profile.next, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/auth/callback", maxAge: 60 * 60 * 24,
  });
  const { data, error } = await client.auth.signUp({
    email: profile.email,
    password: profile.password,
    options: {
      emailRedirectTo: callback.href,
      data: workspaceMetadata(profile),
    },
  });
  // Supabase reports an existing confirmed account either as an error or, with email
  // confirmation on, as a fake user with no identities. Treat both as "already exists".
  if (error?.code === "user_already_exists" || error?.code === "email_exists" || (!error && data.user?.identities?.length === 0)) {
    return { error: "An account with this email already exists. Sign in instead, or reset your password.", exists: true };
  }
  if (error) {
    if (error.code === "over_email_send_rate_limit" || error.status === 429) return { error: "Too many sign-up emails were sent. Please wait a few minutes and try again." };
    return { error: error.code === "weak_password" ? error.message : "We couldn’t create your account. If you already have one, sign in or reset your password." };
  }
  if (data.session) redirect(afterLogin(sessionFromUser(data.session.user).kind, profile.next ?? ""));
  return { error: null };
}

const teammateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().pipe(emailSchema),
  password: newPassword,
  agree: z.literal(true),
  /** The invite page to come back to: /join/<token>. */
  join: z.string().refine(isJoinPath),
});

/**
 * A teammate creates an account from an invite. No workspace of their own: after confirming
 * their email they come back to the invite page and join the studio's workspace there.
 */
export async function signUpTeammate(input: unknown) {
  const parsed = teammateSchema.safeParse(input);
  if (!parsed.success) return { error: "Check your name and email, and use at least 8 characters for your password." };
  const ip = await clientIp();
  const blocked = await limited([
    [`signup:ip:${ip}`, authLimits.signUpPerIp],
    [`signup:email:${parsed.data.email.toLowerCase()}`, authLimits.signUpPerEmail],
  ]);
  if (blocked) return blocked;
  const client = await serverAuth(true);
  if (!client) return configurationError;
  const callback = await authCallbackUrl("confirm");
  if (!callback) return configurationError;
  // The confirmation link lands on /auth/callback, which sends them back to the invite.
  (await cookies()).set("quicklee-auth-next", parsed.data.join, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/auth/callback", maxAge: 60 * 60 * 24,
  });
  const { data, error } = await client.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { emailRedirectTo: callback.href, data: { full_name: parsed.data.name } },
  });
  if (error?.code === "user_already_exists" || error?.code === "email_exists" || (!error && data.user?.identities?.length === 0)) {
    return { error: "An account with this email already exists. Sign in instead to join.", exists: true };
  }
  if (error) {
    if (error.code === "over_email_send_rate_limit" || error.status === 429) return { error: "Too many sign-up emails were sent. Please wait a few minutes and try again." };
    return { error: error.code === "weak_password" ? error.message : "We couldn’t create your account. If you already have one, sign in instead." };
  }
  if (data.session) redirect(parsed.data.join);
  return { error: null };
}

/** Confirms a new email account with the 6-digit code from the confirmation email, then signs it in. */
export async function verifySignupCode(email: string, code: string, next: string) {
  if (typeof email !== "string" || typeof code !== "string" || typeof next !== "string") return { error: "Enter the 6-digit code from your email." };
  email = email.trim();
  code = code.trim();
  if (!emailSchema.safeParse(email).success || !codeSchema.safeParse(code).success) return { error: "Enter the 6-digit code from your email." };
  const ip = await clientIp();
  const blocked = await limited([
    [`verify:ip:${ip}`, authLimits.verifyPerIp],
    [`verify:email:${email.toLowerCase()}`, authLimits.verifyPerEmail],
  ]);
  if (blocked) return blocked;
  const client = await serverAuth(true);
  if (!client) return configurationError;
  const { data, error } = await client.auth.verifyOtp({ email, token: code, type: "email" });
  if (error || !data.user) {
    console.warn("[auth] verifyOtp failed", { code: error?.code, status: error?.status, message: error?.message });
    return {
      error: error?.code === "otp_expired"
        ? "That code is wrong or has expired. Check the latest email, or send a new code."
        : error?.status === 429
          ? "Too many attempts. Please wait a few minutes and try again."
          : "We couldn’t verify that code. Please try again.",
    };
  }
  await forget(`verify:email:${email.toLowerCase()}`);
  redirect(afterLogin(sessionFromUser(data.user).kind, next));
}

/** Sends a fresh confirmation code. Responds the same whether or not the account exists. */
export async function resendSignupCode(email: string) {
  if (typeof email !== "string") return { error: "Enter a valid email address." };
  email = email.trim();
  if (!emailSchema.safeParse(email).success) return { error: "Enter a valid email address." };
  const ip = await clientIp();
  const account = email.toLowerCase();
  const blocked = await limited([
    [`resend:cooldown:${account}`, authLimits.resendCooldown],
    [`resend:email:${account}`, authLimits.resendPerEmail],
    [`resend:ip:${ip}`, authLimits.resendPerIp],
  ]);
  if (blocked) return blocked;
  const client = await serverAuth(true);
  if (!client) return configurationError;
  const callback = await authCallbackUrl("confirm");
  if (!callback) return configurationError;
  const { error } = await client.auth.resend({ type: "signup", email, options: { emailRedirectTo: callback.href } });
  if (error?.code === "over_email_send_rate_limit" || error?.status === 429) {
    return { error: "Too many emails were sent. Please wait a few minutes and try again." };
  }
  return { error: null };
}

export async function completeGoogleSignup(input: unknown, accountId: string, next: string) {
  const parsed = workspaceProfileSchema.safeParse(input);
  if (!parsed.success) return { error: "Check your name and workspace details and accept the terms to continue." };
  const client = await serverAuth(true);
  if (!client) return configurationError;
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError || !user || user.is_anonymous || user.id !== accountId) {
    return { error: "Please sign in again with Google to finish setting up your workspace." };
  }
  if (!needsGoogleWorkspaceSetup(user)) redirect(afterLogin(sessionFromUser(user).kind, next));

  const { data, error } = await client.auth.updateUser({ data: workspaceMetadata(parsed.data) });
  if (error || !data.user) return { error: "We couldn’t save your workspace. Please try again." };
  redirect(afterLogin(sessionFromUser(data.user).kind, next));
}

/**
 * Emails a reset link and 6-digit code; either works, on any device. `known` is true when we checked that the account exists,
 * so the screen can say the email was sent rather than "if an account exists".
 */
export async function requestPasswordReset(email: string) {
  if (typeof email !== "string") return { error: "Enter a valid email address." };
  email = email.trim();
  if (!emailSchema.safeParse(email).success) return { error: "Enter a valid email address." };
  const blocked = await limited([
    [`reset:ip:${await clientIp()}`, authLimits.resetPerIp],
    [`reset:email:${email.toLowerCase()}`, authLimits.resetPerEmail],
  ]);
  if (blocked) return blocked;
  const client = emailClient();
  if (!client) return configurationError;
  const callback = await authCallbackUrl("recovery");
  if (!callback) return configurationError;
  const exists = await accountExists(email);
  if (exists === false) return { error: "No account uses this email. Check the spelling, or create an account." };
  const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: callback.href });
  if (error && error.code !== "user_not_found") {
    console.warn("[auth] resetPasswordForEmail failed", { code: error.code, status: error.status });
    return {
      error: error.code === "over_email_send_rate_limit" || error.status === 429
        ? "Too many emails were sent. Please wait a few minutes and try again."
        : "We couldn’t send the email. Please try again shortly.",
    };
  }
  return { error: null, known: exists === true };
}

/** Checks the emailed reset code, signs the person in and opens the new password screen. */
export async function verifyResetCode(email: string, code: string) {
  if (typeof email !== "string" || typeof code !== "string") return { error: "Enter the 6-digit code from your email." };
  email = email.trim();
  code = code.trim();
  if (!emailSchema.safeParse(email).success || !codeSchema.safeParse(code).success) return { error: "Enter the 6-digit code from your email." };
  const ip = await clientIp();
  const blocked = await limited([
    [`verify:ip:${ip}`, authLimits.verifyPerIp],
    [`verify:email:${email.toLowerCase()}`, authLimits.verifyPerEmail],
  ]);
  if (blocked) return blocked;
  const client = await serverAuth(true);
  if (!client) return configurationError;
  const { data, error } = await client.auth.verifyOtp({ email, token: code, type: "recovery" });
  if (error || !data.user) {
    console.warn("[auth] recovery verifyOtp failed", { code: error?.code, status: error?.status });
    return {
      error: error?.code === "otp_expired"
        ? "That code is wrong, expired or already used (opening the link in the email uses it too). Use the latest email, or send a new one."
        : error?.status === 429
          ? "Too many attempts. Please wait a few minutes and try again."
          : "We couldn’t verify that code. Please try again.",
    };
  }
  await forget(`verify:email:${email.toLowerCase()}`);
  redirect("/reset-password");
}

/**
 * Opens the new password screen from an emailed reset link. Supabase puts the session after the # of
 * the address, which only the browser sees, so /reset-password/link hands it over. Supabase checks it.
 */
export async function openResetLink(accessToken: string, refreshToken: string) {
  const token = z.string().min(1).max(8000);
  const failed = { error: "expired" };
  if (!token.safeParse(accessToken).success || !token.safeParse(refreshToken).success) return failed;
  if (await limited([[`verify:ip:${await clientIp()}`, authLimits.verifyPerIp]])) return { error: "busy" };
  const client = await serverAuth(true);
  if (!client) return failed;
  const { data, error } = await client.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
  if (error || !data.user) {
    console.warn("[auth] reset link failed", { code: error?.code, status: error?.status });
    return error && (!error.status || error.status >= 500) ? { error: "busy" } : failed;
  }
  redirect("/reset-password");
}

export async function updatePassword(password: string) {
  if (!newPassword.safeParse(password).success) return { error: "Use at least 8 characters for your password." };
  const client = await serverAuth(true);
  if (!client) return configurationError;
  const { data } = await client.auth.getUser();
  if (!data.user) return { error: "Your reset has expired. Choose Forgot password on the sign-in screen to start again." };
  const { error } = await client.auth.updateUser({ password });
  if (error) return { error: error.message };
  return { error: null, next: afterLogin(sessionFromUser(data.user).kind, "") };
}

export async function signInWithGoogle(next: string) {
  return googleSignIn("workspace", afterLogin("freelancer", next));
}

export async function signInAdminWithGoogle(next: string) {
  return googleSignIn("admin", adminDestination(next));
}

/** `destination` is already checked. An /admin one tells /auth/callback which sign-in this is. */
async function googleSignIn(area: AuthArea, destination: string) {
  if (process.env["QUICKLEE_GOOGLE_AUTH"] !== "true") return { error: "Google sign-in is unavailable." };
  const blocked = await limited([[`google:ip:${await clientIp()}`, authLimits.googlePerIp]]);
  if (blocked) return blocked;
  const client = await serverAuth(true, area);
  if (!client) return configurationError;
  const jar = await cookies();
  // Quicklee's own Google redirect, so Google's screen names quicklee.pro, not Supabase's address.
  if (ownGoogleSignIn()) {
    const back = await googleReturnUrl();
    if (!back) return configurationError;
    const ticket = newTicket(area, destination);
    jar.set(GOOGLE_COOKIE, JSON.stringify(ticket), {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: GOOGLE_PATH, maxAge: 600,
    });
    redirect(googleAuthUrl(ticket, back));
  }
  const callback = await authCallbackUrl("oauth");
  if (!callback) return configurationError;
  // Keep the OAuth redirect URL static for the Supabase allowlist.
  jar.set("quicklee-auth-next", destination, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/auth/callback", maxAge: 600,
  });
  const { data, error } = await client.auth.signInWithOAuth({
    provider: "google",
    // The admin account is often not the Google account in use, so let them pick.
    options: { redirectTo: callback.href, ...(area === "admin" ? { queryParams: { prompt: "select_account" } } : {}) },
  });
  if (error || !data.url) return { error: "We couldn’t start Google sign-in. Please try again." };
  redirect(data.url);
}

/**
 * Signs out of the workspace. A client on a shared portal link has a device cookie, not an account:
 * they leave with leavePortalAction. `next`: an invite page to sign in to again (the only place allowed).
 */
export async function signOut(next?: string) {
  await endSession("workspace");
  redirect(typeof next === "string" && (isJoinPath(next) || isGiftPath(next)) ? `/login?next=${encodeURIComponent(next)}` : "/login");
}

/** Signs out of the founder console only. */
export async function signOutAdmin() {
  await endSession("admin");
  redirect("/admin");
}
