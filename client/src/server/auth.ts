import "server-only";
import { serverAuth } from "@/lib/auth-server";

export class ActionAuthError extends Error {
  constructor(readonly kind: "unauthorized" | "forbidden") { super(kind); }
}

/**
 * Who is calling a data server action. Server actions can be called with a plain POST, so
 * every action starts here. getClaims() verifies the Supabase JWT locally against the
 * project's signing keys (no network call once the keys are cached; with asymmetric
 * keys turned on in Supabase). The workspace is never taken from the browser: the
 * database works it out from this user id (see app.me() in drizzle/0001_security.sql).
 */
export async function requireDbActor(): Promise<{ userId: string }> {
  const auth = await serverAuth(true);
  if (!auth) throw new ActionAuthError("unauthorized");
  const { data, error } = await auth.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub || claims.is_anonymous) throw new ActionAuthError("unauthorized");
  // Client-portal logins don't own a workspace; their read-only access comes later.
  if (claims.app_metadata?.["quicklee_client_id"]) throw new ActionAuthError("forbidden");
  return { userId: claims.sub };
}
