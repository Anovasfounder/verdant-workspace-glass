"use server";

import type { User } from "@supabase/supabase-js";
import { serverAuth } from "@/lib/auth-server";
import { sessionFromUser } from "@/lib/identity";
import { waitingForCode } from "@/lib/two-factor";
import { claimGift, type ClaimError } from "@/server/gifts";
import { limitAll } from "@/server/rate-limit-shared";

const messages: Record<ClaimError | "signin" | "client" | "busy", string> = {
  busy: "Too many tries. Wait a few minutes and try again.",
  signin: "Sign in to unwrap your gift.",
  client: "Client portal accounts can't take a plan. Sign in with your studio account.",
  missing: "This gift link isn't valid.",
  off: "This gift was turned off.",
  expired: "This gift has expired.",
  used: "Every gift on this link has been unwrapped.",
  claimed: "You've already unwrapped this gift.",
  owner: "Only the owner of a workspace can unwrap a gift. Ask your studio's owner to open this link.",
  subscription: "Your workspace has a plan that renews by itself. Turn renewal off in Plan & billing first.",
  better: "Your workspace already has a bigger plan running, so this gift would be a step down. Keep it for later, or pass it to a friend.",
  failed: "Couldn't unwrap the gift. Try again.",
};

/** Unwraps /gift/<token> for the signed-in account's own workspace (app.claim_gift checks everything again). */
export async function claimGiftAction(token: string): Promise<{ ok: true; plan: string; days: number; ends: string } | { ok: false; error: string }> {
  const auth = await serverAuth(true);
  const c = (await auth?.auth.getClaims())?.data?.claims;
  if (!c?.sub || c.is_anonymous || waitingForCode(c)) return { ok: false, error: messages.signin };
  if (c.app_metadata?.["quicklee_client_id"]) return { ok: false, error: messages.client };
  // Tokens are 256-bit, so this isn't about guessing: it keeps one account from hammering the database.
  const gate = await limitAll([{ key: `gift:${c.sub}`, rule: { limit: 10, windowMs: 10 * 60_000 } }]);
  if (!gate.ok) return { ok: false, error: messages.busy };
  const s = sessionFromUser({ id: c.sub, email: c.email, user_metadata: c.user_metadata ?? {}, app_metadata: c.app_metadata ?? {} } as User);
  const r = await claimGift(c.sub, { name: s.name, email: s.email, studio: s.workspace }, typeof token === "string" ? token : "");
  return r.ok ? r : { ok: false, error: messages[r.error] };
}
