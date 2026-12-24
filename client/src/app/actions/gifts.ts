"use server";

import type { User } from "@supabase/supabase-js";
import { serverAuth } from "@/lib/auth-server";
import { sessionFromUser } from "@/lib/identity";
import { claimGift, type ClaimError } from "@/server/gifts";

const messages: Record<ClaimError | "signin" | "client", string> = {
  signin: "Sign in to unwrap your gift.",
  client: "Client portal accounts can't take a plan. Sign in with your studio account.",
  missing: "This gift link isn't valid.",
  off: "This gift was turned off.",
  expired: "This gift has expired.",
  used: "Every gift on this link has been unwrapped.",
  claimed: "You've already unwrapped this gift.",
  owner: "Only the owner of a workspace can unwrap a gift. Ask your studio's owner to open this link.",
  subscription: "Your workspace has a plan that renews by itself. Turn renewal off in Plan & billing first.",
  failed: "Couldn't unwrap the gift. Try again.",
};

/** Unwraps /gift/<token> for the signed-in account's own workspace (app.claim_gift checks everything again). */
export async function claimGiftAction(token: string): Promise<{ ok: true; plan: string; days: number; ends: string } | { ok: false; error: string }> {
  const auth = await serverAuth(true);
  const c = (await auth?.auth.getClaims())?.data?.claims;
  if (!c?.sub || c.is_anonymous) return { ok: false, error: messages.signin };
  if (c.app_metadata?.["quicklee_client_id"]) return { ok: false, error: messages.client };
  const s = sessionFromUser({ id: c.sub, email: c.email, user_metadata: c.user_metadata ?? {}, app_metadata: c.app_metadata ?? {} } as User);
  const r = await claimGift(c.sub, { name: s.name, email: s.email, studio: s.workspace }, typeof token === "string" ? token : "");
  return r.ok ? r : { ok: false, error: messages[r.error] };
}
