"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { z } from "zod";
import { afterLogin, needsGoogleWorkspaceSetup, sessionFromUser } from "@/lib/identity";
import { authCallbackUrl, serverAuth } from "@/lib/auth-server";

const configurationError = { error: "Sign-in is unavailable until Supabase is configured." };
const emailSchema = z.email().max(254);
const newPassword = z.string().min(8).max(256);

export async function signIn(email: string, password: string, next: string) {
  if (typeof email !== "string" || typeof password !== "string") return { error: "Enter your email address and password." };
  email = email.trim();
  if (!emailSchema.safeParse(email).success || !password || password.length > 256) {
    return { error: "Enter your email address and password." };
  }
  const client = await serverAuth(true);
  if (!client) return configurationError;
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    return {
      error: error?.code === "email_not_confirmed"
        ? "Confirm your email address before signing in."
        : error?.code === "invalid_credentials"
          ? "That email and password don’t match."
          : "We couldn’t sign you in. Please try again.",
    };
  }
  redirect(afterLogin(sessionFromUser(data.user).kind, next));
}

const workspaceProfileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  agree: z.literal(true),
  kind: z.enum(["freelancer", "agency"]),
  workspace: z.string().trim().min(2).max(120),
  size: z.string().max(24),
  services: z.array(z.string().max(40)).max(12),
});

const signupSchema = workspaceProfileSchema.extend({
  email: z.string().trim().pipe(emailSchema),
  password: newPassword,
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
  const client = await serverAuth(true);
  if (!client) return configurationError;
  const callback = await authCallbackUrl("confirm");
  if (!callback) return configurationError;
  const profile = parsed.data;
  const { data, error } = await client.auth.signUp({
    email: profile.email,
    password: profile.password,
    options: {
      emailRedirectTo: callback.href,
      data: workspaceMetadata(profile),
    },
  });
  // Give explicit duplicate responses the same result as Supabase's obfuscated responses.
  if (error?.code === "user_already_exists" || error?.code === "email_exists") {
    return { error: null };
  }
  if (error) {
    return { error: error.code === "weak_password" ? error.message : "We couldn’t create your account. If you already have one, sign in or reset your password." };
  }
  if (data.session) redirect(afterLogin(sessionFromUser(data.session.user).kind, ""));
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

export async function requestPasswordReset(email: string) {
  if (typeof email !== "string") return { error: "Enter a valid email address." };
  email = email.trim();
  if (!emailSchema.safeParse(email).success) return { error: "Enter a valid email address." };
  const client = await serverAuth(true);
  if (!client) return configurationError;
  const callback = await authCallbackUrl("recovery");
  if (!callback) return configurationError;
  const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: callback.href });
  if (error && error.code !== "user_not_found") {
    return { error: "We couldn’t request a reset link. Please try again shortly." };
  }
  return { error: null };
}

export async function updatePassword(password: string) {
  if (!newPassword.safeParse(password).success) return { error: "Use at least 8 characters for your password." };
  const client = await serverAuth(true);
  if (!client) return configurationError;
  const { data } = await client.auth.getUser();
  if (!data.user) return { error: "Your reset link has expired. Request a new one from the sign-in screen." };
  const { error } = await client.auth.updateUser({ password });
  if (error) return { error: error.message };
  redirect(afterLogin(sessionFromUser(data.user).kind, ""));
}

export async function signInWithGoogle(next: string) {
  if (process.env["QUICKLEE_GOOGLE_AUTH"] !== "true") return { error: "Google sign-in is unavailable." };
  const client = await serverAuth(true);
  if (!client) return configurationError;
  const callback = await authCallbackUrl("oauth");
  if (!callback) return configurationError;
  // Keep the OAuth redirect URL static for the Supabase allowlist.
  const jar = await cookies();
  jar.set("quicklee-auth-next", afterLogin("freelancer", next), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/auth/callback", maxAge: 600,
  });
  const { data, error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callback.href },
  });
  if (error || !data.url) return { error: "We couldn’t start Google sign-in. Please try again." };
  redirect(data.url);
}

export async function signOut() {
  const client = await serverAuth(true);
  const { error } = (await client?.auth.signOut({ scope: "local" })) ?? { error: null };
  if (error) return { error: "We couldn’t sign you out. Please try again." };
  redirect("/login");
}
