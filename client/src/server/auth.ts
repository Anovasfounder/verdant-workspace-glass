import "server-only";
import { serverAuth } from "@/lib/auth-server";
import { isFounder } from "./founder";
import { planEnded } from "./plan-access";
import { isAal2, waitingForCode } from "@/lib/two-factor";

export class ActionAuthError extends Error {
  constructor(readonly kind: "unauthorized" | "forbidden") { super(kind); }
}

/**
 * Who is calling a data server action. Server actions can be called with a plain POST, so
 * every action starts here. getClaims() verifies the Supabase JWT locally against the
 * project's signing keys (no network call once the keys are cached; with asymmetric
 * keys turned on in Supabase). The workspace is never taken from the browser: the
 * database works it out from this user id (see app.me() in drizzle/0001_security.sql).
 *
 * It also refuses a workspace whose paid time has run out. `evenIfEnded` is for the few things
 * that must still work then: paying, asking for help, joining another team.
 */
export async function requireDbActor({ evenIfEnded = false } = {}): Promise<{ userId: string }> {
  const auth = await serverAuth(true);
  if (!auth) throw new ActionAuthError("unauthorized");
  const { data, error } = await auth.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub || claims.is_anonymous) throw new ActionAuthError("unauthorized");
  // 2FA on and the code not given yet: signed in with the password only (src/lib/two-factor.ts).
  if (waitingForCode(claims)) throw new ActionAuthError("unauthorized");
  // Client-portal logins don't own a workspace; their read-only access comes later.
  if (claims.app_metadata?.["quicklee_client_id"]) throw new ActionAuthError("forbidden");
  if (!evenIfEnded && (await planEnded(claims.sub))) throw new ActionAuthError("forbidden");
  return { userId: claims.sub };
}

/** Who is calling a founder console action: the /admin session, never the workspace one, signed in with 2FA. */
export async function requireFounder(): Promise<{ userId: string }> {
  const auth = await serverAuth(true, "admin");
  const claims = (await auth?.auth.getClaims())?.data?.claims;
  if (!claims?.sub || claims.is_anonymous || !isAal2(claims.aal)) throw new ActionAuthError("unauthorized");
  if (!(await isFounder(claims.sub))) throw new ActionAuthError("forbidden");
  return { userId: claims.sub };
}
