"use server";

// Teammate invites. Owner/admin side: make, show and turn off a member's invite link (same
// pattern as ./client-access.ts). Joiner side: accept the invite as the signed-in account,
// which must have a confirmed email matching the one the owner entered.
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { dbConfigured } from "@/db/client";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { serverAuth } from "@/lib/auth-server";
import { hit } from "@/lib/rate-limit";
import { ActionAuthError, requireDbActor } from "@/server/auth";
import { Forbidden } from "@/server/data";
import { id } from "@/server/schemas";
import * as invites from "@/server/team-invites";

async function run<T>(work: (userId: string) => Promise<T>): Promise<ActionResult<T>> {
  if (!dbConfigured) return fail("offline", "Invite links need the database to be connected.");
  try {
    const { userId } = await requireDbActor();
    return ok(await work(userId));
  } catch (e) {
    if (e instanceof ActionAuthError) return e.kind === "unauthorized" ? fail("unauthorized", "Your session ended. Sign in again.") : fail("forbidden", "You can't change this.");
    if (e instanceof Forbidden) return fail("forbidden", "This teammate has already joined, or you can't invite them.");
    const code = (e as { code?: unknown } | null)?.code;
    if (code === "42501") return fail("forbidden", "Only owners and admins can invite teammates.");
    console.error("[team invite] failed", typeof code === "string" ? code : (e as Error)?.name);
    return fail("failed", "Couldn't save. Check your connection and try again.");
  }
}
const bad = fail("invalid", "Some details aren't valid.");
const valid = (v: unknown): v is string => id.safeParse(v).success && v !== "owner";

export async function getInviteAction(memberId: unknown) {
  if (!valid(memberId)) return bad;
  return run((u) => invites.getInvite(u, memberId));
}
export async function createInviteAction(memberId: unknown) {
  if (!valid(memberId)) return bad;
  return run((u) => invites.createInvite(u, memberId));
}
export async function revokeInviteAction(memberId: unknown) {
  if (!valid(memberId)) return bad;
  return run((u) => invites.revokeInvite(u, memberId));
}

const acceptMessages: Record<invites.AcceptError, string> = {
  invite_inactive: "This invite has been used, turned off or has expired. Ask for a new link.",
  wrong_email: "This invite is for a different email address. Sign in with the email it was sent to.",
  already_member: "You're already in this workspace.",
  has_workspace: "This account already has its own workspace with clients or projects in it. Sign in with a different email to join this team.",
};

/** The signed-in account joins the team. Redirects to the workspace on success. */
export async function acceptInviteAction(token: unknown): Promise<{ error: string }> {
  if (!dbConfigured || typeof token !== "string") return { error: acceptMessages.invite_inactive };
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  if (!hit(`invite-accept:${ip}`, { limit: 20, windowMs: 60 * 60 * 1000 }).ok) return { error: "Too many tries from this network. Try again in an hour." };

  const auth = await serverAuth(true);
  // getUser (not getClaims): checks the account with Supabase, so the email is current and confirmed.
  const { data } = (await auth?.auth.getUser()) ?? { data: { user: null } };
  const user = data.user;
  if (!auth || !user || user.is_anonymous) return { error: "Your session ended. Sign in again." };
  if (user.app_metadata?.["quicklee_client_id"]) return { error: "Client portal logins can't join a team. Sign in with your work account." };
  if (!user.email || !user.email_confirmed_at) return { error: "Confirm your email address first, then open the invite again." };

  let result: Awaited<ReturnType<typeof invites.acceptInvite>>;
  try {
    result = await invites.acceptInvite(user.id, token, user.email);
  } catch (e) {
    console.error("[team invite] accept failed", (e as { code?: string })?.code ?? (e as Error)?.name);
    return { error: "Couldn't join. Check your connection and try again." };
  }
  if (!result.ok) {
    if (result.error === "already_member") redirect("/");
    return { error: acceptMessages[result.error] };
  }
  // Lets a Google account skip "set up your workspace". Display only: access comes from the database.
  await auth.auth.updateUser({ data: { joined_team: true } });
  redirect("/");
}
